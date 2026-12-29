import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AutorizacionService } from '../auth/autorizacion.service.js';
import type { Sesion } from '../auth/usuario-actual.js';
import { esDuplicado } from '../base-de-datos.js';
import { Bitacora } from '../bitacora.entity.js';
import { anotar } from '../bitacora.js';
import { descontar, enDolares, totalDe } from '../dinero.js';
import { Comanda, Pedido } from '../pedidos/pedido.entity.js';
import type { CobrarDto, PagoDto } from './caja.dto.js';
import { Caja, METODOS, Pago, type Metodo } from './caja.entity.js';

/**
 * Devuelve la caja abierta y la bloquea hasta que termine la transacción.
 * - "compartido": pedidos y cobros. Varios a la vez, pero nadie puede cerrar.
 * - "exclusivo": el cierre. Espera a que terminen los demás.
 */
export async function bloquearCaja(tx: EntityManager, sucursalId: number, modo: 'compartido' | 'exclusivo') {
  const caja = await tx.findOne(Caja, {
    where: { sucursalId, abierta: true },
    lock: { mode: modo === 'exclusivo' ? 'pessimistic_write' : 'pessimistic_read' },
  });
  if (!caja) throw new ConflictException('La caja está cerrada. Un administrador debe abrirla.');
  return caja;
}

/** Reparte lo que entregó el cliente: cuánto queda en caja por método y cuánto se devuelve. */
export function repartirPagos(pagos: PagoDto[], aCobrar: number) {
  const suma = (m: Metodo) => pagos.filter((p) => p.metodo === m).reduce((t, p) => t + p.monto, 0);
  const entregado = Object.fromEntries(METODOS.map((m) => [m, suma(m)])) as Record<Metodo, number>;
  const vuelto = entregado.efectivo + entregado.tarjeta + entregado.transferencia - aCobrar;
  if (vuelto < 0) throw new BadRequestException(`Faltan ${enDolares(-vuelto)}`);
  if (vuelto > entregado.efectivo) throw new BadRequestException('La tarjeta y la transferencia no dan vuelto');
  entregado.efectivo -= vuelto;
  return { quedan: METODOS.filter((m) => entregado[m] > 0).map((metodo) => ({ metodo, monto: entregado[metodo] })), vuelto };
}

@Injectable()
export class CajaService {
  constructor(
    private readonly db: DataSource,
    private readonly autorizacion: AutorizacionService,
  ) {}

  async resumen(sucursalId: number) {
    const [caja, ultima, movimientos] = await Promise.all([
      this.db.manager.findOneBy(Caja, { sucursalId, abierta: true }),
      this.db.manager.findOne(Caja, { where: { sucursalId, abierta: false }, order: { id: 'DESC' } }),
      this.db.manager.find(Bitacora, { where: { sucursalId }, order: { id: 'DESC' }, take: 20 }),
    ]);
    const abierta = caja && { ...caja, ...(await this.totales(this.db.manager, caja)) };
    return { abierta, ultima, movimientos };
  }

  async abrir(inicial: number, sesion: Sesion) {
    const { sucursalId, usuario } = sesion;
    try {
      return await this.db.transaction(async (tx) => {
        const caja = await tx.save(tx.create(Caja, { sucursalId, inicial, abiertaPor: usuario }));
        await anotar(tx, sesion, `Abrió la caja con ${enDolares(inicial)}`);
        return caja;
      });
    } catch (error) {
      if (esDuplicado(error)) throw new ConflictException('Ya hay una caja abierta en esta sucursal');
      throw error;
    }
  }

  cerrar(contado: number, sesion: Sesion) {
    const { sucursalId } = sesion;
    return this.db.transaction(async (tx) => {
      const caja = await bloquearCaja(tx, sucursalId, 'exclusivo');
      const sinCobrar = await tx.countBy(Pedido, { sucursalId, estado: 'abierto' });
      if (sinCobrar) throw new ConflictException(`No se puede cerrar: pedidos sin cobrar: ${sinCobrar}`);

      const { esperado } = await this.totales(tx, caja);
      Object.assign(caja, { abierta: false, esperado, contado, cerradaEn: new Date() });
      await tx.save(caja);
      await anotar(tx, sesion, `Cerró la caja. Esperado ${enDolares(esperado)}, contado ${enDolares(contado)}`);
      return { ...caja, diferencia: contado - esperado };
    });
  }

  /** Los pagos y el cambio de estado se guardan juntos, o no se guarda ninguno. */
  async cobrar(pedidoId: number, { pagos, propina, descuento, pin }: CobrarDto, sesion: Sesion) {
    const autoriza = descuento ? await this.autorizacion.exigir(pin, sesion) : '';
    const { sucursalId, usuario } = sesion;
    return this.db.transaction(async (tx) => {
      const caja = await bloquearCaja(tx, sucursalId, 'compartido');
      const pedido = await tx.findOne(Pedido, {
        where: { id: pedidoId, sucursalId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!pedido) throw new NotFoundException('El pedido no existe');
      if (pedido.estado !== 'abierto') {
        throw new ConflictException(pedido.estado === 'pagado' ? 'Este pedido ya fue cobrado' : 'Este pedido fue anulado');
      }
      const comandas = await tx.findBy(Comanda, { pedidoId });
      if (comandas.some((c) => c.estado !== 'listo')) throw new ConflictException('Todavía falta preparar una parte');

      const montos = descontar(pedido, descuento);
      const total = totalDe(montos);
      const { quedan, vuelto } = repartirPagos(pagos, total + propina);

      await tx.update(
        Pedido,
        { id: pedidoId },
        { ...montos, total, propina, descuento: pedido.total - total, estado: 'pagado', cobradoEn: new Date() },
      );
      await tx.insert(Pago, quedan.map((p) => ({ ...p, pedido, caja, cobradoPor: usuario })));
      const conDescuento = autoriza ? `, ${descuento} % de descuento autorizado por ${autoriza}` : '';
      await anotar(tx, sesion, `Cobró el pedido ${pedidoId}: ${enDolares(total)}${conDescuento}`);
      return { total, propina, vuelto };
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
