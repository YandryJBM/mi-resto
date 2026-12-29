import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('productos')
export class Producto {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  nombre: string;

  @Column({ type: 'varchar' })
  categoria: string;

  /** En centavos: los decimales de JavaScript no son exactos para dinero. */
  @Column({ type: 'integer' })
  precio: number;

  @Column({ type: 'boolean', default: true })
  disponible: boolean;
}
