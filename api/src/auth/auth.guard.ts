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
import type { Sesion } from './usuario-actual.js';
import type { Rol } from './usuario.entity.js';

export const Publico = () => SetMetadata('publico', true);
export const Roles = (...roles: Rol[]) => SetMetadata('roles', roles);

/** Se aplica a toda la API: exige un token válido y revisa el rol. */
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
    const cabecera: string = peticion.headers.authorization ?? '';
    const token = cabecera.replace(/^Bearer /, '');
    let sesion: Sesion;
    try {
      sesion = await this.jwt.verifyAsync<Sesion>(token);
    } catch {
      throw new UnauthorizedException('Inicia sesión para continuar');
    }

    peticion.sesion = sesion;

    const permitidos = this.reflector.getAllAndOverride<Rol[]>('roles', destino);
    if (permitidos && sesion.rol !== 'admin' && !permitidos.includes(sesion.rol)) {
      throw new ForbiddenException('Tu rol no permite esta acción');
    }
    return true;
  }
}
