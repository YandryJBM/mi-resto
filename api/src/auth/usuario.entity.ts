import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import type { Estacion } from '../carta/carta.entity.js';
import { Sucursal } from '../sucursales/sucursal.entity.js';

export type Rol = 'admin' | 'mesero' | 'cocina';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', unique: true })
  usuario: string;

  @Column({ type: 'varchar' })
  claveHash: string;

  @Column({ type: 'varchar' })
  rol: Rol;

  /** Vacía en los administradores, que pueden trabajar en todas. */
  @ManyToOne(() => Sucursal, { nullable: true })
  sucursal: Relation<Sucursal> | null;

  @Column({ type: 'integer', nullable: true })
  sucursalId: number | null;

  /** Solo para el rol cocina: qué comandas ve. */
  @Column({ type: 'varchar', nullable: true })
  estacion: Estacion | null;

  /** PIN con el que un administrador autoriza descuentos y anulaciones. */
  @Column({ type: 'varchar', nullable: true })
  pinHash: string | null;
}
