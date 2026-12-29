import { existsSync } from 'node:fs';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Usuario } from './auth/usuario.entity.js';
import { Bitacora } from './bitacora.entity.js';
import { Caja, Pago } from './caja/caja.entity.js';
import { Modificador, Producto, RecetaItem } from './carta/carta.entity.js';
import { Compra, CompraItem, Existencia, Insumo, Movimiento, Proveedor } from './inventario/inventario.entity.js';
import { Inicial1798505050284 } from './migraciones/1798505050284-Inicial.js';
import { Comanda, Pedido, PedidoItem } from './pedidos/pedido.entity.js';
import { Mesa, Sucursal } from './sucursales/sucursal.entity.js';

const ENTIDADES = [
  Sucursal, Mesa, Usuario, Bitacora,
  Producto, Modificador, RecetaItem,
  Insumo, Existencia, Movimiento, Proveedor, Compra, CompraItem,
  Pedido, Comanda, PedidoItem, Caja, Pago,
];

/** Cada cambio en las tablas agrega una al final. Las que ya corrieron no se editan. */
const MIGRACIONES = [Inicial1798505050284];

/** Restaurantes de Ecuador continental: el día empieza a medianoche de Guayaquil. */
export const ZONA_HORARIA = 'America/Guayaquil';

export function opcionesBaseDeDatos(): DataSourceOptions {
  if (existsSync('.env')) process.loadEnvFile('.env');
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL. Copia .env.example como .env y complétalo.');
  }
  return {
    type: 'postgres',
    url: process.env.DATABASE_URL,
    entities: ENTIDADES,
    migrations: MIGRACIONES,
    migrationsRun: true,
  };
}

/** Lo usan los comandos de migraciones (ver package.json). */
export function crearFuenteDeDatos() {
  return new DataSource(opcionesBaseDeDatos());
}

/** Código de PostgreSQL cuando un INSERT viola una regla UNIQUE. */
export function esDuplicado(error: unknown): boolean {
  return (error as { driverError?: { code?: string } }).driverError?.code === '23505';
}
