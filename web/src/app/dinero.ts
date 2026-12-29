import { Pipe, PipeTransform } from '@angular/core';

/** 450 → "$4,50" */
export function enDolares(centavos: number): string {
  const signo = centavos < 0 ? '−' : '';
  return `${signo}$${(Math.abs(centavos) / 100).toFixed(2).replace('.', ',')}`;
}

/** "4.50" → 450. Vacío o inválido → 0. */
export function aCentavos(texto: string): number {
  return Math.round((Number(texto) || 0) * 100);
}

/** Debe redondear igual que la API: por unidad. */
export function conIva(precio: number, iva: number): number {
  return precio + Math.round((precio * iva) / 100);
}

/** Total con descuento. La API redondea cada parte por separado; aquí igual. */
export function conDescuento(m: { base0: number; baseIva: number; iva: number }, porcentaje: number): number {
  const queda = (n: number) => Math.round((n * (100 - porcentaje)) / 100);
  return queda(m.base0) + queda(m.baseIva) + queda(m.iva);
}

@Pipe({ name: 'dinero' })
export class DineroPipe implements PipeTransform {
  transform = enDolares;
}
