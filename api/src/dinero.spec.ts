import { conIva, descontar, sumarMontos, totalDe } from './dinero.js';

describe('dinero', () => {
  it('el total de varias unidades es el precio de la carta por la cantidad', () => {
    const precio = 391;
    const montos = sumarMontos([{ precio, pvp: conIva(precio, 15), iva: 15, cantidad: 7 }]);
    expect(totalDe(montos)).toBe(conIva(precio, 15) * 7);
  });

  it('separa las ventas por tarifa de IVA', () => {
    const montos = sumarMontos([
      { precio: 1000, pvp: 1150, iva: 15, cantidad: 2 },
      { precio: 300, pvp: 300, iva: 0, cantidad: 1 },
    ]);
    expect(montos).toEqual({ base0: 300, baseIva: 2000, iva: 300 });
  });

  it('descuenta la base y el IVA por igual', () => {
    expect(descontar({ base0: 300, baseIva: 2000, iva: 300 }, 10)).toEqual({ base0: 270, baseIva: 1800, iva: 270 });
  });
});
