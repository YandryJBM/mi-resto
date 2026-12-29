import { repartirPagos } from './caja.service.js';

describe('repartir pagos', () => {
  it('combina métodos y da vuelto solo del efectivo', () => {
    const pagos = [{ metodo: 'tarjeta' as const, monto: 1000 }, { metodo: 'efectivo' as const, monto: 1000 }];
    expect(repartirPagos(pagos, 1550)).toEqual({
      quedan: [{ metodo: 'efectivo', monto: 550 }, { metodo: 'tarjeta', monto: 1000 }],
      vuelto: 450,
    });
  });

  it('rechaza lo que falta y el vuelto de una tarjeta', () => {
    expect(() => repartirPagos([{ metodo: 'efectivo', monto: 100 }], 101)).toThrow('Faltan $0.01');
    expect(() => repartirPagos([{ metodo: 'tarjeta', monto: 200 }], 100)).toThrow('no dan vuelto');
  });
});
