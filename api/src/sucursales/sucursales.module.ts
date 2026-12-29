import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { Mesa, Sucursal } from './sucursal.entity.js';

@ApiBearerAuth()
@Controller()
export class SucursalesController {
  constructor(private readonly db: DataSource) {}

  @Get('sucursales')
  sucursales() {
    return this.db.manager.find(Sucursal, { order: { codigo: 'ASC' } });
  }

  @Get('mesas')
  mesas(@UsuarioActual() { sucursalId }: Sesion) {
    return this.db.manager.find(Mesa, { where: { sucursalId }, order: { numero: 'ASC' } });
  }
}

@Module({ controllers: [SucursalesController] })
export class SucursalesModule {}
