import { DineroPipe } from './dinero.pipe';

describe('DineroPipe', () => {
  it('muestra los centavos como dólares', () => {
    const pipe = new DineroPipe();
    expect(pipe.transform(450)).toBe('$4,50');
    expect(pipe.transform(5)).toBe('$0,05');
  });
});
