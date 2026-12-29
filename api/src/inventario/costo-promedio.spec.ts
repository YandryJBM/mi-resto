import { costoPromedio } from './inventario.service.js';

describe('costo promedio ponderado', () => {
  it('pesa cada compra según su cantidad', () => {
    expect(costoPromedio({ cantidad: 100, costo: 2 }, 300, 4)).toBe(3.5);
  });

  it('toma el costo nuevo si no quedaba nada o estaba en negativo', () => {
    expect(costoPromedio({ cantidad: -50, costo: 2 }, 100, 4)).toBe(4);
  });
});
