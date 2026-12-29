import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import type { Sesion } from '../auth/usuario-actual.js';
import { esDuplicado } from '../base-de-datos.js';
import { ESTADOS_ABIERTOS } from '../pedidos/estados.js';
import { Pedido } from '../pedidos/pedido.entity.js';
import type { CobrarDto } from './caja.dto.js';
import { Bitacora, Caja, METODOS, Pago, type Metodo } from './caja.entity.js';

/**
 * Devuelve la caja abierta y la bloquea hasta que termine la transacción.
 * - "compartido": pedidos y cobros. Varios a la vez, pero nadie puede cerrar.
 * - "exclusivo": el cierre. Espera a que terminen los demás.
 */
export async function bloquearCaja(tx: EntityManager, modo: 'compartido' | 'exclusivo'): Promise<Caja> {
  const caja = await tx.findOne(Caja, {
    where: { abierta: true },
    lock: { mode: modo === 'exclusivo' ? 'pessimistic_write' : 'pessimistic_read' },
  });
  if (!caja) throw new ConflictException('La caja está cerrada. Un administrador debe abrirla.');
  return caja;
}

export function anotar(tx: EntityManager, sesion: Sesion, accion: string) {
  return tx.insert(Bitacora, { usuario: sesion.usuario, accion });
}

export function enDolares(centavos: number): string {
  return `$${(centavos / 100).toFixed(2)}`;
}

@Injectable()
export class CajaService {
  constructor(private readonly db: DataSource) {}

  async resumen() {
    const [caja, ultima, movimientos] = await Promise.all([
      this.db.manager.findOneBy(Caja, { abierta: true }),
      this.db.manager.findOne(Caja, { where: { abierta: false }, order: { id: 'DESC' } }),
      this.db.manager.find(Bitacora, { order: { id: 'DESC' }, take: 20 }),
    ]);
    const abierta = caja && { ...caja, ...(await this.totales(this.db.manager, caja)) };
    return { abierta, ultima, movimientos };
  }

  async abrir(inicial: number, sesion: Sesion) {
    try {
      return await this.db.transaction(async (tx) => {
        const caja = await tx.save(tx.create(Caja, { inicial, abiertaPor: sesion.usuario }));
        await anotar(tx, sesion, `Abrió la caja con ${enDolares(inicial)}`);
        return caja;
      });
    } catch (error) {
      if (esDuplicado(error)) throw new ConflictException('Ya hay una caja abierta');
      throw error;
    }
  }

  cerrar(contado: number, sesion: Sesion) {
    return this.db.transaction(async (tx) => {
      const caja = await bloquearCaja(tx, 'exclusivo');
      const sinCobrar = await tx.countBy(Pedido, { estado: In(ESTADOS_ABIERTOS) });
      if (sinCobrar) throw new ConflictException(`No se puede cerrar: pedidos sin cobrar: ${sinCobrar}`);

      const { esperado } = await this.totales(tx, caja);
      Object.assign(caja, { abierta: false, esperado, contado, cerradaEn: new Date() });
      await tx.save(caja);
      const diferencia = contado - esperado;
      await anotar(tx, sesion, `Cerró la caja. Esperado ${enDolares(esperado)}, contado ${enDolares(contado)}`);
      return { ...caja, diferencia };
    });
  }

  /** El pago y el cambio de estado se guardan juntos, o no se guarda ninguno. */
  cobrar(pedidoId: number, { metodo, recibido }: CobrarDto, sesion: Sesion) {
    return this.db.transaction(async (tx) => {
      const caja = await bloquearCaja(tx, 'compartido');
      const pedido = await tx.findOneBy(Pedido, { id: pedidoId });
      if (!pedido) throw new NotFoundException('El pedido no existe');

      const pagado = metodo === 'efectivo' ? (recibido ?? pedido.total) : pedido.total;
      if (pagado < pedido.total) throw new BadRequestException('El efectivo recibido no alcanza');

      const { affected } = await tx.update(Pedido, { id: pedidoId, estado: 'listo' }, { estado: 'pagado' });
      if (!affected) {
        const { estado } = await tx.findOneByOrFail(Pedido, { id: pedidoId });
        throw new ConflictException(
          estado === 'pagado' ? 'Este pedido ya fue cobrado' : `No se puede cobrar un pedido ${estado}`,
        );
      }
      await tx.insert(Pago, { pedido, caja, metodo, monto: pedido.total, cobradoPor: sesion.usuario });
      await anotar(tx, sesion, `Cobró el pedido ${pedidoId}: ${enDolares(pedido.total)} en ${metodo}`);
      return { total: pedido.total, vuelto: pagado - pedido.total };
    });
  }

  private async totales(tx: EntityManager, caja: Caja) {
    const filas = await tx
      .createQueryBuilder(Pago, 'p')
      .select('p.metodo', 'metodo')
      .addSelect('SUM(p.monto)', 'suma')
      .where('p.cajaId = :id', { id: caja.id })
      .groupBy('p.metodo')
      .getRawMany<{ metodo: Metodo; suma: string }>();
    const ventas = Object.fromEntries(
      METODOS.map((m) => [m, Number(filas.find((f) => f.metodo === m)?.suma ?? 0)]),
    ) as Record<Metodo, number>;
    return { ventas, esperado: caja.inicial + ventas.efectivo };
  }
}
