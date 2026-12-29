import type { EntityManager } from 'typeorm';
import type { Sesion } from './auth/usuario-actual.js';
import { Bitacora } from './bitacora.entity.js';

/** Recibe la transacción: si la operación falla, tampoco queda anotada. */
export function anotar(tx: EntityManager, { usuario, sucursalId }: Sesion, accion: string) {
  return tx.insert(Bitacora, { usuario, sucursalId, accion });
}
