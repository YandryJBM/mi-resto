import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Rol } from './usuario.entity.js';

export interface Sesion {
  usuario: string;
  rol: Rol;
}

/** @UsuarioActual() entrega la sesión que AuthGuard leyó del token. */
export const UsuarioActual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Sesion => contexto.switchToHttp().getRequest().sesion,
);
