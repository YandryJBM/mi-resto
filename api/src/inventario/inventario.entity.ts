import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { Sucursal } from '../sucursales/sucursal.entity.js';

/** Unidad mínima en la que se guarda y se descuenta: siempre números enteros. */
export const UNIDADES = ['g', 'ml', 'u'] as const;
export type Unidad = (typeof UNIDADES)[number];

export type TipoMovimiento = 'compra' | 'venta' | 'anulacion' | 'merma' | 'traslado' | 'conteo';

/** PostgreSQL entrega NUMERIC como texto para no perder precisión. */
const numero = { to: (n: number) => n, from: (t: string) => Number(t) };

@Entity('insumos')
export class Insumo {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', unique: true })
  nombre: string;

  @Column({ type: 'varchar' })
  unidad: Unidad;
}

/** Cuánto hay de un insumo en una sucursal y cuánto costó en promedio. */
@Entity('existencias')
@Unique(['sucursalId', 'insumoId'])
export class Existencia {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Sucursal, { nullable: false })
  sucursal: Relation<Sucursal>;

  @Column({ type: 'integer' })
  sucursalId: number;

  @ManyToOne(() => Insumo, { nullable: false })
  insumo: Relation<Insumo>;

  @Column({ type: 'integer' })
  insumoId: number;

  /** Puede quedar en negativo si se vendió antes de registrar la compra. */
  @Column({ type: 'integer', default: 0 })
  cantidad: number;

  /** Centavos por unidad mínima, con decimales: un gramo cuesta menos de un centavo. */
  @Column({ type: 'numeric', precision: 14, scale: 6, default: 0, transformer: numero })
  costo: number;

  @Column({ type: 'integer', default: 0 })
  minimo: number;
}

/** Historial de existencias. Solo se agregan filas. */
@Entity('movimientos')
export class Movimiento {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  sucursalId: number;

  @ManyToOne(() => Insumo, { nullable: false })
  insumo: Relation<Insumo>;

  @Column({ type: 'integer' })
  insumoId: number;

  @Column({ type: 'varchar' })
  tipo: TipoMovimiento;

  @Column({ type: 'integer' })
  cantidad: number;

  @Column({ type: 'numeric', precision: 14, scale: 6, transformer: numero })
  costo: number;

  @Column({ type: 'varchar', default: '' })
  detalle: string;

  @Column({ type: 'varchar' })
  usuario: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;
}

@Entity('proveedores')
export class Proveedor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', unique: true })
  nombre: string;

  @Column({ type: 'varchar', default: '' })
  ruc: string;
}

/** La regla UNIQUE evita registrar dos veces la misma factura de un proveedor. */
@Entity('compras')
@Unique(['proveedorId', 'numero'])
export class Compra {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  sucursalId: number;

  @ManyToOne(() => Proveedor, { nullable: false })
  proveedor: Relation<Proveedor>;

  @Column({ type: 'integer' })
  proveedorId: number;

  @Column({ type: 'varchar' })
  numero: string;

  @Column({ type: 'integer' })
  total: number;

  @Column({ type: 'boolean' })
  pagada: boolean;

  @Column({ type: 'varchar' })
  usuario: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;

  @OneToMany(() => CompraItem, (i) => i.compra, { cascade: true })
  items: Relation<CompraItem[]>;
}

@Entity('compra_items')
export class CompraItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Compra, (c) => c.items, { nullable: false })
  compra: Relation<Compra>;

  @ManyToOne(() => Insumo, { nullable: false })
  insumo: Relation<Insumo>;

  @Column({ type: 'integer' })
  insumoId: number;

  /** Ya convertida a la unidad mínima del insumo. */
  @Column({ type: 'integer' })
  cantidad: number;

  @Column({ type: 'integer' })
  total: number;
}
