import { Module, type OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { cifrarClave } from './auth/claves.js';
import { Usuario, type Rol } from './auth/usuario.entity.js';
import { Caja } from './caja/caja.entity.js';
import { Mesa } from './mesas/mesa.entity.js';
import { Producto } from './productos/producto.entity.js';

const CARTA: [string, string, number][] = [
  ['Encebollado', 'Platos', 450],
  ['Ceviche de camarón', 'Platos', 850],
  ['Arroz marinero', 'Platos', 950],
  ['Corviche', 'Entradas', 200],
  ['Bolón de queso', 'Entradas', 275],
  ['Limonada', 'Bebidas', 150],
  ['Jugo de maracuyá', 'Bebidas', 175],
  ['Flan de coco', 'Postres', 225],
];

/** Carga datos de ejemplo solo si la base está vacía. */
@Module({})
export class DemoModule implements OnApplicationBootstrap {
  constructor(private readonly db: DataSource) {}

  async onApplicationBootstrap() {
    if (process.env.DATOS_DEMO === 'false' || (await this.db.getRepository(Usuario).count())) return;

    const usuarios: [string, Rol][] = [
      ['admin', 'admin'],
      ['mesero1', 'mesero'],
      ['mesero2', 'mesero'],
      ['cocina1', 'cocina'],
      ['cocina2', 'cocina'],
    ];
    await this.db.getRepository(Usuario).save(
      usuarios.map(([usuario, rol]) => ({ usuario, rol, claveHash: cifrarClave('demo1234') })),
    );
    await this.db.getRepository(Caja).save({ inicial: 5000, abiertaPor: 'admin' });
    await this.db.getRepository(Mesa).save(
      [2, 2, 4, 4, 4, 6, 6, 8].map((puestos, i) => ({ numero: i + 1, puestos })),
    );
    await this.db.getRepository(Producto).save(
      CARTA.map(([nombre, categoria, precio]) => ({ nombre, categoria, precio })),
    );
  }
}
