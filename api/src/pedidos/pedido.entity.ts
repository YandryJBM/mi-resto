import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Mesa } from '../mesas/mesa.entity.js';
import type { Estado } from './estados.js';

@Entity('pedidos')
export class Pedido {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Mesa, { nullable: false })
  mesa: Relation<Mesa>;

  @Column({ type: 'varchar', default: 'pendiente' })
  estado: Estado;

  @Column({ type: 'integer' })
  total: number;

  /** La genera el dispositivo del mesero. Un reenvío trae la misma clave. */
  @Column({ type: 'uuid', unique: true })
  clave: string;

  @Column({ type: 'varchar' })
  mesero: string;

  /** Quién lo tomó en cocina. Solo esa persona puede marcarlo listo. */
  @Column({ type: 'varchar', nullable: true })
  cocinero: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;

  @OneToMany(() => ItemPedido, (item) => item.pedido, { cascade: true })
  items: Relation<ItemPedido[]>;
}

@Entity('items_pedido')
export class ItemPedido {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Pedido, (pedido) => pedido.items, { onDelete: 'CASCADE' })
  pedido: Relation<Pedido>;

  /** Nombre y precio se copian: si la carta cambia, el pedido viejo no. */
  @Column({ type: 'varchar' })
  nombre: string;

  @Column({ type: 'integer' })
  precio: number;

  @Column({ type: 'integer' })
  cantidad: number;

  @Column({ type: 'varchar', default: '' })
  nota: string;
}
