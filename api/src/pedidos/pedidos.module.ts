import { Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { AnularDto, CrearPedidoDto } from './pedido.dto.js';
import { PedidosService } from './pedidos.service.js';

@ApiBearerAuth()
@Controller()
export class PedidosController {
  constructor(private readonly pedidos: PedidosService) {}

  @Get('pedidos')
  abiertos(@UsuarioActual() { sucursalId }: Sesion) {
    return this.pedidos.abiertos(sucursalId);
  }

  @Roles('mesero')
  @Post('pedidos')
  crear(@Body() datos: CrearPedidoDto, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.crear(datos, sesion);
  }

  @Roles('mesero')
  @Post('pedidos/:id/anular')
  @HttpCode(200)
  anular(@Param('id', ParseIntPipe) id: number, @Body() datos: AnularDto, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.anular(id, datos, sesion);
  }

  @Roles('cocina')
  @Post('comandas/:id/tomar')
  @HttpCode(200)
  tomar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.tomar(id, sesion);
  }

  @Roles('cocina')
  @Post('comandas/:id/lista')
  @HttpCode(200)
  lista(@Param('id', ParseIntPipe) id: number, @UsuarioActual() sesion: Sesion) {
    return this.pedidos.marcarLista(id, sesion);
  }
}

@Module({ controllers: [PedidosController], providers: [PedidosService] })
export class PedidosModule {}
