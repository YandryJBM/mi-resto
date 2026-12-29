import { Body, Controller, HttpCode, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiProperty } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString } from 'class-validator';
import { Repository } from 'typeorm';
import { Publico } from './auth.guard.js';
import { claveCorrecta } from './claves.js';
import type { DatosToken } from './usuario-actual.js';
import { Usuario } from './usuario.entity.js';

export class LoginDto {
  @ApiProperty({ example: 'mesero1' })
  @IsString()
  usuario: string;

  @ApiProperty({ example: 'demo1234' })
  @IsString()
  clave: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly jwt: JwtService,
  ) {}

  /** Máximo 10 intentos por minuto desde una misma dirección. */
  @Publico()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(@Body() datos: LoginDto) {
    const u = await this.usuarios.findOneBy({ usuario: datos.usuario });
    if (!u || !claveCorrecta(datos.clave, u.claveHash)) {
      throw new UnauthorizedException('Usuario o clave incorrectos');
    }
    const sesion: DatosToken = { usuario: u.usuario, rol: u.rol, sucursalId: u.sucursalId, estacion: u.estacion };
    return { ...sesion, token: await this.jwt.signAsync(sesion) };
  }
}
