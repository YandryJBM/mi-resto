import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Pedido } from '../pedidos/pedido.entity.js';

export const METODOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type Metodo = (typeof METODOS)[number];

/** Un turno de caja. El índice impide que una sucursal tenga dos abiertos. */
@Entity('cajas')
@Index('una_caja_abierta_por_sucursal', ['sucursalId'], { unique: true, where: 'abierta' })
export class Caja {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  sucursalId: number;

  @Column({ type: 'boolean', default: true })
  abierta: boolean;

  @Column({ type: 'varchar' })
  abiertaPor: string;

  @CreateDateColumn({ type: 'timestamptz' })
  abiertaEn: Date;

  /** Efectivo con el que empieza el turno. */
  @Column({ type: 'integer' })
  inicial: number;

  @Column({ type: 'integer', nullable: true })
  esperado: number | null;

  @Column({ type: 'integer', nullable: true })
  contado: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  cerradaEn: Date | null;
}

/** Una cuenta puede pagarse con varios métodos: una fila por cada uno. */
@Entity('pagos')
export class Pago {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Pedido, { nullable: false })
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
