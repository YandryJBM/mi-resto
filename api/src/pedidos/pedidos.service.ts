import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import type { Sesion } from '../auth/usuario-actual.js';
import { esDuplicado } from '../base-de-datos.js';
import { anotar, bloquearCaja } from '../caja/caja.service.js';
import { Mesa } from '../mesas/mesa.entity.js';
import { Producto } from '../productos/producto.entity.js';
import { ESTADOS_ABIERTOS, puedePasar, type Estado } from './estados.js';
import type { CrearPedidoDto } from './pedido.dto.js';
import { Pedido } from './pedido.entity.js';

const CON_DETALLE = { mesa: true, items: true };

@Injectable()
export class PedidosService {
  constructor(private readonly db: DataSource) {}

  abiertos() {
    return this.db.manager.find(Pedido, {
      where: { estado: In(ESTADOS_ABIERTOS) },
      relations: CON_DETALLE,
      order: { id: 'ASC' },
    });
  }

  /**
   * Si el mesero toca dos veces o la red reenvía la petición, llega la misma
   * clave. La base solo acepta la primera y las demás reciben ese pedido.
   */
  async crear(datos: CrearPedidoDto, sesion: Sesion): Promise<Pedido> {
    const existente = await this.porClave(datos.clave);
    if (existente) return existente;
    try {
      return await this.guardar(datos, sesion);
    } catch (error) {
      const ganador = esDuplicado(error) && (await this.porClave(datos.clave));
      if (ganador) return ganador;
      throw error;
    }
  }

  private porClave(clave: string) {
    return this.db.manager.findOne(Pedido, { where: { clave }, relations: CON_DETALLE });
  }

  private guardar(datos: CrearPedidoDto, sesion: Sesion) {
    return this.db.transaction(async (tx) => {
      await bloquearCaja(tx, 'compartido');
      const mesa = await tx.findOneBy(Mesa, { id: datos.mesaId });
      if (!mesa) throw new NotFoundException('La mesa no existe');

      const productos = await tx.findBy(Producto, { id: In(datos.items.map((i) => i.productoId)) });
      const porId = new Map(productos.map((p) => [p.id, p]));

      // El precio sale de la base de datos, nunca de lo que envía el navegador.
      const items = datos.items.map(({ productoId, cantidad, nota }) => {
        const producto = porId.get(productoId);
        if (!producto) throw new BadRequestException(`El producto ${productoId} no existe`);
        if (!producto.disponible) throw new ConflictException(`${producto.nombre} está agotado`);
        return { nombre: producto.nombre, precio: producto.precio, cantidad, nota: nota ?? '' };
      });
      const total = items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);

      const pedido = await tx.save(
        tx.create(Pedido, { clave: datos.clave, mesero: sesion.usuario, mesa, items, total, estado: 'pendiente' }),
      );
      await anotar(tx, sesion, `Creó el pedido ${pedido.id} en la mesa ${mesa.numero}`);
      return pedido;
    });
  }

  tomar(id: number, sesion: Sesion) {
    return this.mover(id, 'pendiente', 'preparando', sesion, { cocinero: sesion.usuario });
  }

  marcarListo(id: number, sesion: Sesion) {
    return this.mover(id, 'preparando', 'listo', sesion);
  }

  cancelar(id: number, sesion: Sesion) {
    return this.mover(id, 'pendiente', 'cancelado', sesion);
  }

  /**
   * El UPDATE incluye el estado anterior en su condición. Si dos personas
   * actúan a la vez, la base aplica el cambio de una sola; la otra recibe 409.
   */
  private mover(id: number, desde: Estado, hacia: Estado, sesion: Sesion, cambios: { cocinero?: string } = {}) {
    if (!puedePasar(desde, hacia)) throw new Error(`Transición no permitida: ${desde} → ${hacia}`);
    const soloSuyo = hacia === 'listo' && sesion.rol !== 'admin' ? { cocinero: sesion.usuario } : {};

    return this.db.transaction(async (tx) => {
      const { affected } = await tx.update(Pedido, { id, estado: desde, ...soloSuyo }, { estado: hacia, ...cambios });
      const pedido = await tx.findOne(Pedido, { where: { id }, relations: CON_DETALLE });
      if (!pedido) throw new NotFoundException('El pedido no existe');
      if (!affected) {
        throw new ConflictException(
          pedido.estado === 'preparando'
            ? `El pedido ${id} ya lo tomó ${pedido.cocinero}`
            : `No se pudo: el pedido ${id} está ${pedido.estado}`,
        );
      }
      await anotar(tx, sesion, `Pasó el pedido ${id} a ${hacia}`);
      return pedido;
    });
  }
}
