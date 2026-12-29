import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { AbrirCajaDto, CerrarCajaDto } from './caja.dto.js';
import { Bitacora, Caja, Pago } from './caja.entity.js';
import { CajaService } from './caja.service.js';

@ApiBearerAuth()
@Roles('admin')
@Controller('caja')
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  @Get()
  resumen() {
    return this.caja.resumen();
  }

  @Post('abrir')
  abrir(@Body() datos: AbrirCajaDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.abrir(datos.inicial, sesion);
  }

  @Post('cerrar')
  cerrar(@Body() datos: CerrarCajaDto, @UsuarioActual() sesion: Sesion) {
    return this.caja.cerrar(datos.contado, sesion);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Caja, Pago, Bitacora])],
  controllers: [CajaController],
  providers: [CajaService],
  exports: [CajaService],
})
export class CajaModule {}
