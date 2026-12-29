import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import type { Sesion } from '../auth/usuario-actual.js';
import { esDuplicado } from '../base-de-datos.js';
import { anotar } from '../bitacora.js';
import { enDolares } from '../dinero.js';
import { Sucursal } from '../sucursales/sucursal.entity.js';
import type { ConteoDto, CrearCompraDto, CrearInsumoDto, MermaDto, TrasladoDto } from './inventario.dto.js';
import { Compra, Existencia, Insumo, Movimiento, Proveedor, type TipoMovimiento } from './inventario.entity.js';

interface Cambio {
  sucursalId: number;
  insumoId: number;
  /** Positiva entra, negativa sale. */
  cantidad: number;
  tipo: TipoMovimiento;
  detalle: string;
  /** Costo por unidad de lo que entra. Sin él se usa el promedio actual. */
  costo?: number;
}

/**
 * Único lugar que modifica existencias: cambia el saldo y deja el movimiento.
 * Bloquea las filas siempre en el mismo orden (sucursal, insumo) para que dos
 * pedidos con los mismos ingredientes esperen turno en vez de trabarse.
 */
export async function moverExistencias(tx: EntityManager, sesion: Sesion, cambios: Cambio[]) {
  const orden = [...cambios].sort((a, b) => a.sucursalId - b.sucursalId || a.insumoId - b.insumoId);
  for (const { sucursalId, insumoId, cantidad, tipo, detalle, costo } of orden) {
    if (cantidad === 0) continue;
    await tx.createQueryBuilder().insert().into(Existencia).values({ sucursalId, insumoId }).orIgnore().execute();
    const actual = await tx.findOneOrFail(Existencia, {
      where: { sucursalId, insumoId },
      lock: { mode: 'pessimistic_write' },
    });
    const costoMovido = costo ?? actual.costo;
    if (cantidad > 0 && costo !== undefined) actual.costo = costoPromedio(actual, cantidad, costo);
    actual.cantidad += cantidad;
    await tx.save(actual);
    await tx.insert(Movimiento, {
      sucursalId, insumoId, tipo, cantidad, detalle, costo: costoMovido, usuario: sesion.usuario,
    });
  }
}

/** Promedio ponderado. Lo que está en negativo no tiene costo que promediar. */
export function costoPromedio(actual: { cantidad: number; costo: number }, entra: number, costo: number): number {
  const habia = Math.max(actual.cantidad, 0);
  return (habia * actual.costo + entra * costo) / (habia + entra);
}

@Injectable()
export class InventarioService {
  constructor(private readonly db: DataSource) {}

  async existencias(sucursalId: number) {
    const filas = await this.db.manager.find(Existencia, {
      where: { sucursalId },
      relations: { insumo: true },
      order: { insumo: { nombre: 'ASC' } },
    });
    return filas.map((e) => ({
      ...e,
      valor: Math.round(Math.max(e.cantidad, 0) * e.costo),
      alerta: e.cantidad <= e.minimo,
    }));
  }

  movimientos(sucursalId: number) {
    return this.db.manager.find(Movimiento, {
      where: { sucursalId },
      relations: { insumo: true },
      order: { id: 'DESC' },
      take: 50,
    });
  }

  async crearInsumo({ nombre, unidad, minimo }: CrearInsumoDto) {
    return this.sinRepetir('Ya existe un insumo con ese nombre', () =>
      this.db.transaction(async (tx) => {
        const insumo = await tx.save(tx.create(Insumo, { nombre, unidad }));
        const sucursales = await tx.find(Sucursal);
        await tx.insert(Existencia, sucursales.map((s) => ({ sucursalId: s.id, insumoId: insumo.id, minimo })));
        return insumo;
      }),
    );
  }

  crearProveedor(datos: { nombre: string; ruc: string }) {
    return this.sinRepetir('Ya existe un proveedor con ese nombre', () =>
      this.db.manager.save(this.db.manager.create(Proveedor, datos)),
    );
  }

  compras(sucursalId: number) {
    return this.db.manager.find(Compra, {
      where: { sucursalId },
      relations: { proveedor: true, items: { insumo: true } },
      order: { id: 'DESC' },
      take: 50,
    });
  }

  registrarCompra(datos: CrearCompraDto, sesion: Sesion) {
    const { sucursalId, usuario } = sesion;
    return this.sinRepetir('Esa factura del proveedor ya está registrada', () =>
      this.db.transaction(async (tx) => {
        const items = datos.items.map((i) => ({
          insumoId: i.insumoId,
          cantidad: i.cantidad * i.contenido,
          total: i.total,
        }));
        await this.exigirInsumos(tx, items.map((i) => i.insumoId));
        const proveedor = await tx.findOneBy(Proveedor, { id: datos.proveedorId });
        if (!proveedor) throw new NotFoundException('El proveedor no existe');

        const total = items.reduce((t, i) => t + i.total, 0);
        const { proveedorId, numero, pagada } = datos;
        const compra = await tx.save(tx.create(Compra, { sucursalId, usuario, proveedorId, numero, pagada, total, items }));
        await moverExistencias(
          tx,
          sesion,
          items.map((i) => ({
            sucursalId,
            insumoId: i.insumoId,
            cantidad: i.cantidad,
            costo: i.total / i.cantidad,
            tipo: 'compra' as const,
            detalle: `${proveedor.nombre} ${numero}`,
          })),
        );
        await anotar(tx, sesion, `Registró la compra ${numero} de ${proveedor.nombre} por ${enDolares(total)}`);
        return compra;
      }),
    );
  }

  pagarCompra(id: number, sesion: Sesion) {
    return this.db.transaction(async (tx) => {
      const { affected } = await tx.update(
        Compra,
        { id, sucursalId: sesion.sucursalId, pagada: false },
        { pagada: true },
      );
      if (!affected) throw new ConflictException('Esa compra no existe o ya estaba pagada');
      await anotar(tx, sesion, `Marcó como pagada la compra ${id}`);
      return { id, pagada: true };
    });
  }

  registrarMerma({ insumoId, cantidad, motivo }: MermaDto, sesion: Sesion) {
    const { sucursalId } = sesion;
    return this.db.transaction(async (tx) => {
      const [insumo] = await this.exigirInsumos(tx, [insumoId]);
      await moverExistencias(tx, sesion, [{ sucursalId, insumoId, cantidad: -cantidad, tipo: 'merma', detalle: motivo }]);
      await anotar(tx, sesion, `Registró merma: ${cantidad} ${insumo.unidad} de ${insumo.nombre} (${motivo})`);
    });
  }

  trasladar({ insumoId, cantidad, destinoId }: TrasladoDto, sesion: Sesion) {
    const { sucursalId } = sesion;
    if (destinoId === sucursalId) throw new BadRequestException('Elige una sucursal distinta');
    return this.db.transaction(async (tx) => {
      const [insumo] = await this.exigirInsumos(tx, [insumoId]);
      const destino = await tx.findOneBy(Sucursal, { id: destinoId });
      if (!destino) throw new NotFoundException('La sucursal no existe');

      // Bloquea las dos filas en orden antes de leer, para no cruzarse con el traslado contrario.
      const filas = await tx.find(Existencia, {
        where: { insumoId, sucursalId: In([sucursalId, destinoId]) },
        order: { sucursalId: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const origen = filas.find((e) => e.sucursalId === sucursalId);
      if (!origen || origen.cantidad < cantidad) throw new ConflictException(`No hay suficiente ${insumo.nombre}`);

      const comun = { insumoId, tipo: 'traslado' as const };
      await moverExistencias(tx, sesion, [
        { ...comun, sucursalId, cantidad: -cantidad, detalle: `Hacia ${destino.nombre}` },
        { ...comun, sucursalId: destinoId, cantidad, costo: origen.costo, detalle: 'Desde otra sucursal' },
      ]);
      await anotar(tx, sesion, `Envió ${cantidad} ${insumo.unidad} de ${insumo.nombre} a ${destino.nombre}`);
    });
  }

  /** Compara lo físico con lo calculado y corrige la diferencia. */
  contar({ insumoId, contado }: ConteoDto, sesion: Sesion) {
    const { sucursalId } = sesion;
    return this.db.transaction(async (tx) => {
      const [insumo] = await this.exigirInsumos(tx, [insumoId]);
      const actual = await tx.findOne(Existencia, {
        where: { sucursalId, insumoId },
        lock: { mode: 'pessimistic_write' },
      });
      const teorico = actual?.cantidad ?? 0;
      const diferencia = contado - teorico;
      await moverExistencias(tx, sesion, [
        { sucursalId, insumoId, cantidad: diferencia, tipo: 'conteo', detalle: `Había ${teorico}, se contó ${contado}` },
      ]);
      await anotar(tx, sesion, `Contó ${insumo.nombre}: diferencia de ${diferencia} ${insumo.unidad}`);
      return { teorico, contado, diferencia };
    });
  }

  private async exigirInsumos(tx: EntityManager, ids: number[]) {
    const insumos = await tx.findBy(Insumo, { id: In(ids) });
    if (insumos.length !== new Set(ids).size) throw new BadRequestException('Hay un insumo que no existe');
    return insumos;
  }

  private async sinRepetir<T>(mensaje: string, accion: () => Promise<T>): Promise<T> {
    try {
      return await accion();
    } catch (error) {
      if (esDuplicado(error)) throw new ConflictException(mensaje);
      throw error;
    }
  }
}
