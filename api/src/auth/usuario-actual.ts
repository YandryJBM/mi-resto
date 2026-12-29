import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Estacion } from '../carta/carta.entity.js';
import type { Rol } from './usuario.entity.js';

/** Lo que viaja dentro del token. */
export interface DatosToken {
  usuario: string;
  rol: Rol;
  sucursalId: number | null;
  estacion: Estacion | null;
}

/** La sesión de una petición: siempre tiene una sucursal. */
export interface Sesion extends DatosToken {
  sucursalId: number;
}

/** @UsuarioActual() entrega la sesión que preparó AuthGuard. */
export const UsuarioActual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Sesion => contexto.switchToHttp().getRequest().sesion,
);
