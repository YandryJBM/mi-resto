import { Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { AbrirCajaDto, CerrarCajaDto, CobrarDto } from './caja.dto.js';
import { CajaService } from './caja.service.js';

@ApiBearerAuth()
@Controller()
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  @Roles('admin')
  @Get('caja')
  resumen(@UsuarioActual() { sucursalId }: Sesion) {
    return this.caja.resumen(sucursalId);
  }

  @Roles('admin')
  @Post('caja/abrir')
  abrir(@Body() datos: AbrirCajaDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.abrir(datos.inicial, sesion);
  }

  @Roles('admin')
  @Post('caja/cerrar')
  cerrar(@Body() datos: CerrarCajaDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.cerrar(datos.contado, sesion);
  }

  @Roles('mesero')
  @Post('pedidos/:id/cobrar')
  @HttpCode(200)
  cobrar(@Param('id', ParseIntPipe) id: number, @Body() datos: CobrarDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.cobrar(id, datos, sesion);
  }
}

@Module({ controllers: [CajaController], providers: [CajaService] })
export class CajaModule {}
