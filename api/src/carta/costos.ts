/** Para servir 200 g con 20 % de merma hay que sacar 250 g de la bodega. */
export function cantidadBruta(cantidad: number, merma: number): number {
  return Math.ceil((cantidad * 100) / (100 - merma));
}

/** Costo de los ingredientes sobre el precio sin IVA. */
export const FOOD_COST_IDEAL = 30;
export const FOOD_COST_ALERTA = 35;

export function analizarCosto(precio: number, ingredientes: { cantidad: number; merma: number; costo: number }[]) {
  const costo = Math.round(ingredientes.reduce((t, i) => t + cantidadBruta(i.cantidad, i.merma) * i.costo, 0));
  const foodCost = Math.round((costo * 1000) / precio) / 10;
  return {
    costo,
    foodCost,
    precioSugerido: Math.ceil((costo * 100) / FOOD_COST_IDEAL),
    alerta: foodCost > FOOD_COST_ALERTA,
  };
}
