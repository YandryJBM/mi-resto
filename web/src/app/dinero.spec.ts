import { aCentavos, conDescuento, conIva, enDolares } from './dinero';

describe('dinero', () => {
  it('muestra los centavos como dólares', () => {
    expect(enDolares(450)).toBe('$4,50');
    expect(enDolares(5)).toBe('$0,05');
    expect(enDolares(-125)).toBe('−$1,25');
  });

  it('lee lo que escribe la persona', () => {
    expect(aCentavos('4.35')).toBe(435);
    expect(aCentavos('')).toBe(0);
  });

  it('calcula el precio al público como la API', () => {
    expect(conIva(391, 15)).toBe(450);
    expect(conIva(391, 0)).toBe(391);
  });

  it('redondea el descuento como la API', () => {
    expect(conDescuento({ base0: 0, baseIva: 783, iva: 117 }, 10)).toBe(810);
    expect(conDescuento({ base0: 5, baseIva: 5, iva: 5 }, 10)).toBe(15);
  });
});
