export const ESTADOS = ['pendiente', 'preparando', 'listo', 'pagado', 'cancelado'] as const;
export type Estado = (typeof ESTADOS)[number];
export const ESTADOS_ABIERTOS: Estado[] = ['pendiente', 'preparando', 'listo'];

/** Desde cada estado, a cuáles se puede pasar. */
const SIGUIENTES: Record<Estado, Estado[]> = {
  pendiente: ['preparando', 'cancelado'],
  preparando: ['listo'],
  listo: ['pagado'],
  pagado: [],
  cancelado: [],
};

export function puedePasar(actual: Estado, nuevo: Estado): boolean {
  return SIGUIENTES[actual].includes(nuevo);
}
