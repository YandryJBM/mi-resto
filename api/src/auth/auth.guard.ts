import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { DatosToken } from './usuario-actual.js';
import type { Rol } from './usuario.entity.js';

export const Publico = () => SetMetadata('publico', true);
export const Roles = (...roles: Rol[]) => SetMetadata('roles', roles);

/** Se aplica a toda la API: exige un token válido, revisa el rol y fija la sucursal. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const destino = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('publico', destino)) return true;

    const peticion = contexto.switchToHttp().getRequest();
    const token = (peticion.headers.authorization ?? '').replace(/^Bearer /, '');
    let datos: DatosToken;
    try {
      datos = await this.jwt.verifyAsync<DatosToken>(token);
    } catch {
      throw new UnauthorizedException('Inicia sesión para continuar');
    }

    const permitidos = this.reflector.getAllAndOverride<Rol[]>('roles', destino);
    if (permitidos && datos.rol !== 'admin' && !permitidos.includes(datos.rol)) {
      throw new ForbiddenException('Tu rol no permite esta acción');
    }

    // El personal trabaja en la sucursal de su token. Solo un administrador
    // elige otra, con el encabezado X-Sucursal.
    const elegida = Number(peticion.headers['x-sucursal']) || 1;
    peticion.sesion = { ...datos, sucursalId: datos.sucursalId ?? elegida };
    return true;
  }
}
