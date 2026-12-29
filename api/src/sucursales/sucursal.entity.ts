import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, type Relation, Unique } from 'typeorm';

export type Modo = 'mesas' | 'mostrador' | 'mixto';

@Entity('sucursales')
export class Sucursal {
  @PrimaryGeneratedColumn()
  id: number;

  /** Código de establecimiento: 001, 002… */
  @Column({ type: 'varchar', length: 3, unique: true })
  codigo: string;

  @Column({ type: 'varchar' })
  nombre: string;

  @Column({ type: 'varchar', default: 'mixto' })
  modo: Modo;
}

@Entity('mesas')
@Unique(['sucursalId', 'numero'])
export class Mesa {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Sucursal, { nullable: false })
  sucursal: Relation<Sucursal>;

  @Column({ type: 'integer' })
  sucursalId: number;

  @Column({ type: 'integer' })
  numero: number;

  @Column({ type: 'integer' })
  puestos: number;
}
