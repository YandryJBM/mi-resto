import { analizarCosto, cantidadBruta } from './costos.js';

describe('costos', () => {
  it('suma la merma a lo que sale de bodega', () => {
    expect(cantidadBruta(200, 20)).toBe(250);
    expect(cantidadBruta(200, 0)).toBe(200);
  });

  it('calcula el food cost y avisa cuando el margen es bajo', () => {
    const ingredientes = [{ cantidad: 200, merma: 20, costo: 1.2 }];
    expect(analizarCosto(1000, ingredientes)).toEqual({ costo: 300, foodCost: 30, precioSugerido: 1000, alerta: false });
    expect(analizarCosto(800, ingredientes).alerta).toBe(true);
  });
});
