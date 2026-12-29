import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('mesas')
export class Mesa {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', unique: true })
  numero: number;

  @Column({ type: 'integer' })
  puestos: number;
}
