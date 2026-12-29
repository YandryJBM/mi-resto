import { Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { ConteoDto, CrearCompraDto, CrearInsumoDto, CrearProveedorDto, MermaDto, TrasladoDto } from './inventario.dto.js';
import { Proveedor } from './inventario.entity.js';
import { InventarioService } from './inventario.service.js';

@ApiBearerAuth()
@Roles('admin')
@Controller()
export class InventarioController {
  constructor(
    private readonly inventario: InventarioService,
    private readonly db: DataSource,
  ) {}

  @Get('inventario')
  existencias(@UsuarioActual() { sucursalId }: Sesion) {
    return this.inventario.existencias(sucursalId);
  }

  @Get('inventario/movimientos')
  movimientos(@UsuarioActual() { sucursalId }: Sesion) {
    return this.inventario.movimientos(sucursalId);
  }

  @Post('insumos')
  crearInsumo(@Body() datos: CrearInsumoDto) {
    return this.inventario.crearInsumo(datos);
  }

  @Post('inventario/merma')
  @HttpCode(200)
  merma(@Body() datos: MermaDto, @UsuarioActual() sesion: Sesion) {
    return this.inventario.registrarMerma(datos, sesion);
  }

  @Post('inventario/traslado')
  @HttpCode(200)
  traslado(@Body() datos: TrasladoDto, @UsuarioActual() sesion: Sesion) {
    return this.inventario.trasladar(datos, sesion);
  }

  @Post('inventario/conteo')
  @HttpCode(200)
  conteo(@Body() datos: ConteoDto, @UsuarioActual() sesion: Sesion) {
    return this.inventario.contar(datos, sesion);
  }

  @Get('proveedores')
  proveedores() {
    return this.db.manager.find(Proveedor, { order: { nombre: 'ASC' } });
  }

  @Post('proveedores')
  crearProveedor(@Body() datos: CrearProveedorDto) {
    return this.inventario.crearProveedor(datos);
  }

  @Get('compras')
  compras(@UsuarioActual() { sucursalId }: Sesion) {
    return this.inventario.compras(sucursalId);
  }

  @Post('compras')
  comprar(@Body() datos: CrearCompraDto, @UsuarioActual() sesion: Sesion) {
    return this.inventario.registrarCompra(datos, sesion);
  }

  @Post('compras/:id/pagar')
  @HttpCode(200)
  pagar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.inventario.pagarCompra(id, sesion);
  }
}

@Module({ controllers: [InventarioController], providers: [InventarioService] })
export class InventarioModule {}
