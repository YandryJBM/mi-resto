import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import type { Estacion } from '../carta/carta.entity.js';
import { Mesa, Sucursal } from '../sucursales/sucursal.entity.js';

export const TIPOS = ['mesa', 'llevar', 'domicilio'] as const;
export type Tipo = (typeof TIPOS)[number];
export type EstadoPedido = 'abierto' | 'pagado' | 'anulado';
export type EstadoComanda = 'pendiente' | 'preparando' | 'listo';

/** La cuenta de un cliente. */
@Entity('pedidos')
@Index(['sucursalId', 'estado'])
export class Pedido {
  @PrimaryGeneratedColumn()
  id: number;

  /** La genera el dispositivo del mesero. Un reenvío trae la misma clave. */
  @Column({ type: 'uuid', unique: true })
  clave: string;

  @ManyToOne(() => Sucursal, { nullable: false })
  sucursal: Relation<Sucursal>;

  @Column({ type: 'integer' })
  sucursalId: number;

  @Column({ type: 'varchar' })
  tipo: Tipo;

  @ManyToOne(() => Mesa, { nullable: true })
  mesa: Relation<Mesa> | null;

  /** Nombre, teléfono o dirección, para llevar y domicilio. */
  @Column({ type: 'varchar', default: '' })
  cliente: string;

  @Column({ type: 'varchar', default: 'abierto' })
  estado: EstadoPedido;

  @Column({ type: 'varchar' })
  mesero: string;

  @Column({ type: 'integer' })
  base0: number;

  @Column({ type: 'integer' })
  baseIva: number;

  @Column({ type: 'integer' })
  iva: number;

  /** base0 + baseIva + iva, ya con el descuento. No incluye la propina. */
  @Column({ type: 'integer' })
  total: number;

  @Column({ type: 'integer', default: 0 })
  descuento: number;

  @Column({ type: 'integer', default: 0 })
  propina: number;

  @Column({ type: 'varchar', default: '' })
  motivoAnulacion: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;

  @Column({ type: 'timestamptz', nullable: true })
  cobradoEn: Date | null;

  @OneToMany(() => Comanda, (c) => c.pedido, { cascade: true })
  comandas: Relation<Comanda[]>;
}

/** La parte de un pedido que prepara una estación. Cada una avanza por su cuenta. */
@Entity('comandas')
@Unique(['pedidoId', 'estacion'])
export class Comanda {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Pedido, (p) => p.comandas, { nullable: false })
  pedido: Relation<Pedido>;

  @Column({ type: 'integer' })
  pedidoId: number;

  @Column({ type: 'varchar' })
  estacion: Estacion;

  @Column({ type: 'varchar', default: 'pendiente' })
  estado: EstadoComanda;

  /** Quién la tomó. Solo esa persona puede marcarla lista. */
  @Column({ type: 'varchar', nullable: true })
  cocinero: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  listaEn: Date | null;

  @OneToMany(() => PedidoItem, (i) => i.comanda, { cascade: true })
  items: Relation<PedidoItem[]>;
}

/** Se copian los datos del producto: si la carta cambia, el pedido viejo no. */
@Entity('pedido_items')
export class PedidoItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Comanda, (c) => c.items, { nullable: false })
  comanda: Relation<Comanda>;

  @Column({ type: 'integer' })
  productoId: number;

  @Column({ type: 'varchar' })
  nombre: string;

  /** Modificadores elegidos, como texto: "Porción grande, Sin cebolla". */
  @Column({ type: 'varchar', default: '' })
  extras: string;

  @Column({ type: 'varchar', default: '' })
  nota: string;

  @Column({ type: 'integer' })
  cantidad: number;

  /** Por unidad, sin IVA y con modificadores. */
  @Column({ type: 'integer' })
  precio: number;

  /** Por unidad, con IVA: la suma de los precios que muestra la carta. */
  @Column({ type: 'integer' })
  pvp: number;

  @Column({ type: 'integer' })
  iva: number;

  /** Costo de los ingredientes por unidad el día de la venta. */
  @Column({ type: 'integer' })
  costo: number;
}
