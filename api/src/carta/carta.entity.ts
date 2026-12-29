import { Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn, type Relation, Unique } from 'typeorm';
import { Insumo } from '../inventario/inventario.entity.js';

export const ESTACIONES = ['cocina', 'bar'] as const;
export type Estacion = (typeof ESTACIONES)[number];

@Entity('productos')
export class Producto {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  nombre: string;

  @Column({ type: 'varchar' })
  categoria: string;

  /** En centavos y sin IVA. */
  @Column({ type: 'integer' })
  precio: number;

  @Column({ type: 'integer', default: 15 })
  iva: number;

  /** Dónde se prepara. Decide a qué pantalla llega. */
  @Column({ type: 'varchar', default: 'cocina' })
  estacion: Estacion;

  @Column({ type: 'boolean', default: true })
  disponible: boolean;

  @OneToMany(() => Modificador, (m) => m.producto)
  modificadores: Relation<Modificador[]>;

  @OneToMany(() => RecetaItem, (r) => r.producto)
  receta: Relation<RecetaItem[]>;
}

/** Tamaños, extras y cambios: "Porción grande +$2,00", "Sin cebolla". */
@Entity('modificadores')
export class Modificador {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Producto, (p) => p.modificadores, { nullable: false, onDelete: 'CASCADE' })
  producto: Relation<Producto>;

  @Column({ type: 'integer' })
  productoId: number;

  @Column({ type: 'varchar' })
  nombre: string;

  /** Se suma al precio del producto, sin IVA. */
  @Column({ type: 'integer', default: 0 })
  precio: number;
}

@Entity('recetas')
@Unique(['productoId', 'insumoId'])
export class RecetaItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Producto, (p) => p.receta, { nullable: false, onDelete: 'CASCADE' })
  producto: Relation<Producto>;

  @Column({ type: 'integer' })
  productoId: number;

  @ManyToOne(() => Insumo, { nullable: false })
  insumo: Relation<Insumo>;

  @Column({ type: 'integer' })
  insumoId: number;

  /** Lo que llega al plato, en la unidad mínima. */
  @Column({ type: 'integer' })
  cantidad: number;

  /** Porcentaje que se pierde al limpiar o cocinar. */
  @Column({ type: 'integer', default: 0 })
  merma: number;
}
