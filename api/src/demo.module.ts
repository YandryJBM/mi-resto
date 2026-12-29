import { Module, type OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { cifrarClave } from './auth/claves.js';
import { Usuario } from './auth/usuario.entity.js';
import { Caja } from './caja/caja.entity.js';
import { Modificador, Producto, RecetaItem } from './carta/carta.entity.js';
import { Existencia, Insumo, Proveedor } from './inventario/inventario.entity.js';
import { Mesa, Sucursal } from './sucursales/sucursal.entity.js';

/** nombre, unidad, existencia, costo en centavos por unidad, mínimo */
const INSUMOS = [
  ['Albacora', 'g', 12000, 0.66, 3000],
  ['Camarón', 'g', 8000, 0.88, 2500],
  ['Yuca', 'g', 15000, 0.12, 4000],
  ['Cebolla', 'g', 9000, 0.11, 2000],
  ['Verde', 'u', 90, 18, 30],
  ['Queso', 'g', 1800, 0.62, 2000],
  ['Arroz', 'g', 25000, 0.11, 5000],
  ['Limón', 'u', 160, 6, 40],
  ['Maracuyá', 'u', 60, 22, 20],
  ['Azúcar', 'g', 10000, 0.1, 2000],
  ['Leche de coco', 'ml', 6000, 0.45, 1000],
] as const;

type Receta = [insumo: string, cantidad: number, merma: number][];

/** nombre, categoría, precio sin IVA, estación, receta, modificadores */
const CARTA: [string, string, number, 'cocina' | 'bar', Receta, [string, number][]][] = [
  ['Encebollado', 'Platos', 391, 'cocina', [['Albacora', 110, 15], ['Yuca', 150, 20], ['Cebolla', 60, 10]], [['Porción grande', 130], ['Sin cebolla', 0]]],
  ['Ceviche de camarón', 'Platos', 739, 'cocina', [['Camarón', 180, 12], ['Limón', 3, 0], ['Cebolla', 50, 10]], [['Extra camarón', 217]]],
  ['Arroz marinero', 'Platos', 826, 'cocina', [['Arroz', 180, 0], ['Camarón', 200, 12], ['Albacora', 90, 15], ['Cebolla', 40, 10]], []],
  ['Corviche', 'Entradas', 174, 'cocina', [['Verde', 1, 0], ['Albacora', 50, 15]], []],
  ['Bolón de queso', 'Entradas', 239, 'cocina', [['Verde', 2, 0], ['Queso', 70, 0]], [['Con huevo', 65]]],
  ['Limonada', 'Bebidas', 130, 'bar', [['Limón', 3, 0], ['Azúcar', 35, 0]], [['Sin azúcar', 0]]],
  ['Jugo de maracuyá', 'Bebidas', 152, 'bar', [['Maracuyá', 2, 0], ['Azúcar', 40, 0]], [['Sin azúcar', 0]]],
  ['Flan de coco', 'Postres', 196, 'cocina', [['Leche de coco', 110, 0], ['Azúcar', 45, 0]], []],
];

/** Carga datos de ejemplo solo si la base está vacía. */
@Module({})
export class DemoModule implements OnApplicationBootstrap {
  constructor(private readonly db: DataSource) {}

  async onApplicationBootstrap() {
    if (process.env.DATOS_DEMO === 'false' || (await this.db.manager.count(Usuario))) return;

    await this.db.transaction(async (tx) => {
      const [centro, playa] = await tx.save(Sucursal, [
        { codigo: '001', nombre: 'Manta Centro', modo: 'mixto' as const },
        { codigo: '002', nombre: 'Playa Murciélago', modo: 'mostrador' as const },
      ]);

      const claveHash = cifrarClave('demo1234');
      await tx.save(Usuario, [
        { usuario: 'admin', rol: 'admin', claveHash, pinHash: cifrarClave('4321') },
        { usuario: 'mesero1', rol: 'mesero', claveHash, sucursalId: centro.id },
        { usuario: 'mesero2', rol: 'mesero', claveHash, sucursalId: playa.id },
        { usuario: 'cocina1', rol: 'cocina', claveHash, sucursalId: centro.id, estacion: 'cocina' },
        { usuario: 'cocina2', rol: 'cocina', claveHash, sucursalId: centro.id, estacion: 'cocina' },
        { usuario: 'bar1', rol: 'cocina', claveHash, sucursalId: centro.id, estacion: 'bar' },
      ]);
      await tx.save(Caja, [
        { sucursalId: centro.id, inicial: 5000, abiertaPor: 'admin' },
        { sucursalId: playa.id, inicial: 3000, abiertaPor: 'admin' },
      ]);
      await tx.save(Mesa, [2, 2, 4, 4, 4, 6, 6, 8].map((puestos, i) => ({ sucursalId: centro.id, numero: i + 1, puestos })));

      const insumos = await tx.save(Insumo, INSUMOS.map(([nombre, unidad]) => ({ nombre, unidad })));
      const insumo = new Map<string, number>(insumos.map((i) => [i.nombre, i.id]));
      await tx.save(
        Existencia,
        [centro, playa].flatMap((s) =>
          INSUMOS.map(([nombre, , cantidad, costo, minimo]) => ({
            sucursalId: s.id, insumoId: insumo.get(nombre)!, cantidad, costo, minimo,
          })),
        ),
      );
      await tx.save(Proveedor, [
        { nombre: 'Pescadería El Puerto', ruc: '' },
        { nombre: 'Mercado Central', ruc: '' },
      ]);

      for (const [nombre, categoria, precio, estacion, receta, modificadores] of CARTA) {
        const { id: productoId } = await tx.save(Producto, { nombre, categoria, precio, estacion });
        await tx.save(RecetaItem, receta.map(([i, cantidad, merma]) => ({ productoId, insumoId: insumo.get(i)!, cantidad, merma })));
        await tx.save(Modificador, modificadores.map(([m, p]) => ({ productoId, nombre: m, precio: p })));
      }
    });
  }
}
