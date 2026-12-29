import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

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
}
