import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Guarda "sal:hash"; la clave original nunca se almacena. */
export function cifrarClave(clave: string): string {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(clave, sal, 32).toString('hex')}`;
}

export function claveCorrecta(clave: string, guardada: string): boolean {
  const [sal, hash] = guardada.split(':');
  return timingSafeEqual(scryptSync(clave, sal, 32), Buffer.from(hash, 'hex'));
}
