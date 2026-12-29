import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { AutorizacionService } from '../auth/autorizacion.service.js';
import type { Sesion } from '../auth/usuario-actual.js';
import { esDuplicado } from '../base-de-datos.js';
import { anotar } from '../bitacora.js';
import { bloquearCaja } from '../caja/caja.service.js';
import { type Estacion, Producto } from '../carta/carta.entity.js';
import { analizarCosto, cantidadBruta } from '../carta/costos.js';
import { conIva, sumarMontos, totalDe } from '../dinero.js';
import { Existencia } from '../inventario/inventario.entity.js';
import { moverExistencias } from '../inventario/inventario.service.js';
import { Mesa } from '../sucursales/sucursal.entity.js';
import type { AnularDto, CrearPedidoDto } from './pedido.dto.js';
import { Comanda, Pedido, PedidoItem } from './pedido.entity.js';

const DETALLE = { mesa: true, comandas: { items: true } } as const;

@Injectable()
export class PedidosService {
  constructor(
    private readonly db: DataSource,
    private readonly autorizacion: AutorizacionService,
  ) {}

  abiertos(sucursalId: number) {
    return this.db.manager.find(Pedido, {
      where: { sucursalId, estado: 'abierto' },
      relations: DETALLE,
      order: { id: 'ASC' },
    });
  }

  /**
   * Si el mesero toca dos veces o la red reenvía la petición, llega la misma
   * clave. La base solo acepta la primera y las demás reciben ese pedido.
   */
  async crear(datos: CrearPedidoDto, sesion: Sesion): Promise<Pedido> {
    const existente = await this.porClave(datos.clave, sesion);
    if (existente) return existente;
    try {
      return await this.guardar(datos, sesion);
    } catch (error) {
      const ganador = esDuplicado(error) && (await this.porClave(datos.clave, sesion));
      if (ganador) return ganador;
      throw error;
    }
  }

  private porClave(clave: string, { sucursalId }: Sesion) {
    return this.db.manager.findOne(Pedido, { where: { clave, sucursalId }, relations: DETALLE });
  }

  private guardar(datos: CrearPedidoDto, sesion: Sesion) {
    const { sucursalId, usuario } = sesion;
    return this.db.transaction(async (tx) => {
      await bloquearCaja(tx, sucursalId, 'compartido');
      const mesa = await this.validarDestino(tx, datos, sucursalId);
      const productos = await this.leerProductos(tx, datos);
      const costos = new Map(
        (await tx.findBy(Existencia, { sucursalId })).map((e) => [e.insumoId, e.costo]),
      );

      // Precio, IVA y costo salen de la base de datos, nunca del navegador.
      const lineas = datos.items.map((pedido) => {
        const producto = productos.get(pedido.productoId)!;
        const elegidos = [...new Set(pedido.modificadores ?? [])].map((id) => {
          const m = producto.modificadores.find((x) => x.id === id);
          if (!m) throw new BadRequestException(`Esa opción no es de ${producto.nombre}`);
          return m;
        });
        const receta = producto.receta.map((r) => ({ ...r, costo: costos.get(r.insumoId) ?? 0 }));
        const sumar = (f: (precio: number) => number) =>
          [producto, ...elegidos].reduce((t, x) => t + f(x.precio), 0);
        const item = {
          productoId: producto.id,
          nombre: producto.nombre,
          extras: elegidos.map((m) => m.nombre).join(', '),
          nota: pedido.nota ?? '',
          cantidad: pedido.cantidad,
          precio: sumar((precio) => precio),
          pvp: sumar((precio) => conIva(precio, producto.iva)),
          iva: producto.iva,
          costo: analizarCosto(producto.precio, receta).costo,
        };
        return { estacion: producto.estacion, item };
      });

      const montos = sumarMontos(lineas.map((l) => l.item));
      const estaciones = [...new Set(lineas.map((l) => l.estacion))];
      const pedido = await tx.save(
        tx.create(Pedido, {
          clave: datos.clave,
          sucursalId,
          tipo: datos.tipo,
          mesa,
          cliente: datos.cliente?.trim() ?? '',
          mesero: usuario,
          ...montos,
          total: totalDe(montos),
          comandas: estaciones.map((estacion) => ({
            estacion,
            items: lineas.filter((l) => l.estacion === estacion).map((l) => l.item),
          })),
        }),
      );
      await this.moverIngredientes(tx, sesion, pedido.id, datos.items, productos, -1);
      await anotar(tx, sesion, `Creó el pedido ${pedido.id} (${mesa ? `mesa ${mesa.numero}` : datos.tipo})`);
      return pedido;
    });
  }

  private async validarDestino(tx: EntityManager, datos: CrearPedidoDto, sucursalId: number) {
    if (datos.tipo !== 'mesa') {
      if (!datos.cliente?.trim()) throw new BadRequestException('Escribe el nombre del cliente');
      return null;
    }
    const mesa = datos.mesaId ? await tx.findOneBy(Mesa, { id: datos.mesaId, sucursalId }) : null;
    if (!mesa) throw new NotFoundException('La mesa no existe en esta sucursal');
    return mesa;
  }

  private async leerProductos(tx: EntityManager, { items }: CrearPedidoDto) {
    const productos = await tx.find(Producto, {
      where: { id: In(items.map((i) => i.productoId)) },
      relations: { modificadores: true, receta: true },
    });
    const porId = new Map(productos.map((p) => [p.id, p]));
    for (const { productoId } of items) {
      const producto = porId.get(productoId);
      if (!producto) throw new BadRequestException(`El producto ${productoId} no existe`);
      if (!producto.disponible) throw new ConflictException(`${producto.nombre} está agotado`);
    }
    return porId;
  }

  /** signo -1 descuenta los ingredientes de la receta; +1 los devuelve. */
  private moverIngredientes(
    tx: EntityManager,
    sesion: Sesion,
    pedidoId: number,
    items: { productoId: number; cantidad: number }[],
    productos: Map<number, Producto>,
    signo: 1 | -1,
  ) {
    const porInsumo = new Map<number, number>();
    for (const { productoId, cantidad } of items) {
      for (const r of productos.get(productoId)?.receta ?? []) {
        const usado = cantidadBruta(r.cantidad, r.merma) * cantidad;
        porInsumo.set(r.insumoId, (porInsumo.get(r.insumoId) ?? 0) + usado);
      }
    }
    return moverExistencias(
      tx,
      sesion,
      [...porInsumo].map(([insumoId, cantidad]) => ({
        sucursalId: sesion.sucursalId,
        insumoId,
        cantidad: signo * cantidad,
        tipo: signo < 0 ? ('venta' as const) : ('anulacion' as const),
        detalle: `Pedido ${pedidoId}`,
      })),
    );
  }

  tomar(comandaId: number, sesion: Sesion) {
    return this.moverComanda(comandaId, sesion, 'tomar');
  }

  marcarLista(comandaId: number, sesion: Sesion) {
    return this.moverComanda(comandaId, sesion, 'terminar');
  }

  /**
   * El UPDATE incluye el estado anterior en su condición. Si dos personas
   * actúan a la vez, la base aplica el cambio de una sola; la otra recibe 409.
   */
  private moverComanda(id: number, sesion: Sesion, accion: 'tomar' | 'terminar') {
    const { usuario, rol, estacion, sucursalId } = sesion;
    return this.db.transaction(async (tx) => {
      const comanda = await tx.findOne(Comanda, { where: { id }, relations: { pedido: true } });
      if (!comanda || comanda.pedido.sucursalId !== sucursalId) throw new NotFoundException('La comanda no existe');
      if (rol !== 'admin' && comanda.estacion !== estacion) {
        throw new ForbiddenException(`Esta comanda es de ${comanda.estacion}`);
      }
      // Comparte el bloqueo del pedido: no se puede anular mientras cocina lo mueve.
      const pedido = await tx.findOne(Pedido, {
        where: { id: comanda.pedidoId, estado: 'abierto' },
        lock: { mode: 'pessimistic_read' },
      });
      if (!pedido) throw new ConflictException(`El pedido ${comanda.pedidoId} ya no está abierto`);

      const { affected } =
        accion === 'tomar'
          ? await tx.update(Comanda, { id, estado: 'pendiente' }, { estado: 'preparando', cocinero: usuario })
          : await tx.update(
              Comanda,
              { id, estado: 'preparando', ...(rol === 'admin' ? {} : { cocinero: usuario }) },
              { estado: 'listo', listaEn: new Date() },
            );
      const actual = await tx.findOneByOrFail(Comanda, { id });
      if (!affected) {
        throw new ConflictException(
          actual.cocinero ? `Esta comanda ya la tomó ${actual.cocinero}` : 'Primero hay que tomar la comanda',
        );
      }
      await anotar(tx, sesion, `${accion === 'tomar' ? 'Tomó' : 'Terminó'} ${actual.estacion} del pedido ${pedido.id}`);
      return actual;
    });
  }

  /**
   * Si nadie empezó a preparar, los ingredientes vuelven al inventario.
   * Si ya se empezó, se perdieron, y hace falta el PIN de un administrador.
   */
  anular(id: number, { motivo, pin }: AnularDto, sesion: Sesion) {
    return this.db.transaction(async (tx) => {
      const pedido = await tx.findOne(Pedido, {
        where: { id, sucursalId: sesion.sucursalId, estado: 'abierto' },
        lock: { mode: 'pessimistic_write' },
      });
      if (!pedido) throw new ConflictException('Ese pedido no existe o ya no está abierto');

      const comandas = await tx.find(Comanda, { where: { pedidoId: id }, relations: { items: true } });
      const empezado = comandas.some((c) => c.estado !== 'pendiente');
      let autoriza = '';
      if (empezado) {
        autoriza = `, autorizó ${await this.autorizacion.exigir(pin, sesion)}`;
      } else {
        const items: PedidoItem[] = comandas.flatMap((c) => c.items);
        const productos = await tx.find(Producto, {
          where: { id: In(items.map((i) => i.productoId)) },
          relations: { receta: true },
        });
        await this.moverIngredientes(tx, sesion, id, items, new Map(productos.map((p) => [p.id, p])), 1);
      }
      await tx.update(Pedido, { id }, { estado: 'anulado', motivoAnulacion: motivo });
      await anotar(tx, sesion, `Anuló el pedido ${id}: ${motivo}${autoriza}`);
      return { id, estado: 'anulado' };
    });
  }
}
