import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { CobrarDto } from '../caja/caja.dto.js';
import { CajaService } from '../caja/caja.service.js';
import { CrearPedidoDto } from './pedido.dto.js';
import { PedidosService } from './pedidos.service.js';

@ApiBearerAuth()
@Controller('pedidos')
export class PedidosController {
  constructor(
    private readonly pedidos: PedidosService,
    private readonly caja: CajaService,
  ) {}

  @Get()
  abiertos() {
    return this.pedidos.abiertos();
  }

  @Roles('mesero')
  @Post()
  crear(@Body() datos: CrearPedidoDto, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.crear(datos, sesion);
  }

  @Roles('cocina')
  @Post(':id/tomar')
  @HttpCode(200)
  tomar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.tomar(id, sesion);
  }

  @Roles('cocina')
  @Post(':id/listo')
  @HttpCode(200)
  listo(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.marcarListo(id, sesion);
  }

  @Roles('mesero')
  @Post(':id/cancelar')
  @HttpCode(200)
  cancelar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.cancelar(id, sesion);
  }

  @Roles('mesero')
  @Post(':id/cobrar')
  @HttpCode(200)
  cobrar(@Param('id', ParseIntPipe) id: number, @Body() datos: CobrarDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.cobrar(id, datos, sesion);
  }
}
