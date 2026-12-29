/** Agrupa conservando el orden de llegada. */
export function agrupar<T>(lista: T[], clave: (x: T) => string): { nombre: string; lista: T[] }[] {
  const grupos = new Map<string, T[]>();
  for (const x of lista) grupos.set(clave(x), [...(grupos.get(clave(x)) ?? []), x]);
  return [...grupos].map(([nombre, items]) => ({ nombre, lista: items }));
}
