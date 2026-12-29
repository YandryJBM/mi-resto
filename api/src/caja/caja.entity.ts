import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Pedido } from '../pedidos/pedido.entity.js';

export const METODOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type Metodo = (typeof METODOS)[number];

/** Un turno de caja. El índice impide que existan dos abiertos a la vez. */
@Entity('cajas')
@Index('una_sola_caja_abierta', ['abierta'], { unique: true, where: 'abierta' })
export class Caja {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'boolean', default: true })
  abierta: boolean;

  @Column({ type: 'varchar' })
  abiertaPor: string;

  @CreateDateColumn({ type: 'timestamptz' })
  abiertaEn: Date;

  /** Efectivo con el que empieza el turno, en centavos. */
  @Column({ type: 'integer' })
  inicial: number;

  @Column({ type: 'integer', nullable: true })
  esperado: number | null;

  @Column({ type: 'integer', nullable: true })
  contado: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  cerradaEn: Date | null;
}

/** OneToOne crea una regla UNIQUE: un pedido no se puede cobrar dos veces. */
@Entity('pagos')
export class Pago {
  @PrimaryGeneratedColumn()
  id: number;

  @OneToOne(() => Pedido, { nullable: false })
  @JoinColumn()
  pedido: Relation<Pedido>;

  @ManyToOne(() => Caja, { nullable: false })
  caja: Relation<Caja>;

  @Column({ type: 'varchar' })
  metodo: Metodo;

  @Column({ type: 'integer' })
  monto: number;

  @Column({ type: 'varchar' })
  cobradoPor: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;
}

/** Quién hizo qué y cuándo. Solo se agregan filas; nunca se editan. */
@Entity('bitacora')
export class Bitacora {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  usuario: string;

  @Column({ type: 'varchar' })
  accion: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;
}
