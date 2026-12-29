import { existsSync } from 'node:fs';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

export function opcionesBaseDeDatos(): TypeOrmModuleOptions {
  if (existsSync('.env')) process.loadEnvFile('.env');
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL. Copia .env.example como .env y complétalo.');
  }
  return {
    type: 'postgres',
    url: process.env.DATABASE_URL,
    autoLoadEntities: true,
    // Crea las tablas a partir de las entidades. En un sistema con datos
    // reales se pone DB_SYNC=false y se usan migraciones.
    synchronize: process.env.DB_SYNC !== 'false',
  };
}

/** Código de PostgreSQL cuando un INSERT viola una regla UNIQUE. */
export function esDuplicado(error: unknown): boolean {
  return (error as { driverError?: { code?: string } }).driverError?.code === '23505';
}
