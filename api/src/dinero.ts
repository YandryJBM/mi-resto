/** Todo el dinero se maneja en centavos enteros. */

/** Precio al público de una unidad. Se redondea por unidad para que 2 × precio siempre cuadre. */
export function conIva(precio: number, iva: number): number {
  return precio + Math.round((precio * iva) / 100);
}

export interface Montos {
  /** Ventas sin IVA de productos con tarifa 0 %. */
  base0: number;
  /** Ventas sin IVA de productos gravados. */
  baseIva: number;
  iva: number;
}

export function sumarMontos(items: { precio: number; pvp: number; iva: number; cantidad: number }[]): Montos {
  const m: Montos = { base0: 0, baseIva: 0, iva: 0 };
  for (const { precio, pvp, iva, cantidad } of items) {
    if (iva) m.baseIva += precio * cantidad;
    else m.base0 += precio * cantidad;
    m.iva += (pvp - precio) * cantidad;
  }
  return m;
}

export function totalDe(m: Montos): number {
  return m.base0 + m.baseIva + m.iva;
}

/** El descuento baja la base y su IVA en la misma proporción. */
export function descontar(m: Montos, porcentaje: number): Montos {
  const queda = (n: number) => Math.round((n * (100 - porcentaje)) / 100);
  return { base0: queda(m.base0), baseIva: queda(m.baseIva), iva: queda(m.iva) };
}

export function enDolares(centavos: number): string {
  return `$${(centavos / 100).toFixed(2)}`;
}
