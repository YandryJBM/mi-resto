import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Quién hizo qué y cuándo. Solo se agregan filas; nunca se editan. */
@Entity('bitacora')
export class Bitacora {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  sucursalId: number;

  @Column({ type: 'varchar' })
  usuario: string;

  @Column({ type: 'varchar' })
  accion: string;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;
}
