import { puedePasar } from './estados.js';

describe('estados de un pedido', () => {
  it('sigue el flujo normal', () => {
    expect(puedePasar('pendiente', 'preparando')).toBe(true);
    expect(puedePasar('preparando', 'listo')).toBe(true);
    expect(puedePasar('listo', 'pagado')).toBe(true);
  });

  it('no permite saltos, reabrir lo pagado ni cancelar lo que ya se cocina', () => {
    expect(puedePasar('pendiente', 'pagado')).toBe(false);
    expect(puedePasar('pagado', 'pendiente')).toBe(false);
    expect(puedePasar('preparando', 'cancelado')).toBe(false);
  });
});
