import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api, mensajeDeError } from '../api';
import { DineroPipe } from '../dinero.pipe';
import { Mesa, METODOS, Metodo, Pedido, Producto } from '../modelos';
import { PedidosEnVivo } from '../pedidos-en-vivo';

interface Linea {
  producto: Producto;
  cantidad: number;
  nota: string;
}

@Component({
  selector: 'app-salon',
  imports: [DineroPipe],
  providers: [PedidosEnVivo],
  templateUrl: './salon.html',
})
export class Salon {
  private readonly api = inject(Api);
  protected readonly pedidos = inject(PedidosEnVivo);

  protected readonly mesas = toSignal(this.api.mesas(), { initialValue: [] });
  private readonly productos = signal<Producto[]>([]);

  protected readonly mesa = signal<Mesa | null>(null);
  protected readonly lineas = signal<Linea[]>([]);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  /** Se crea al abrir la mesa y solo cambia cuando el pedido ya se guardó. */
  private clave = crypto.randomUUID();

  protected readonly metodos = METODOS;
  protected readonly cobrando = signal<Pedido | null>(null);
  protected readonly metodo = signal<Metodo>('efectivo');
  protected readonly recibido = signal(0);
  protected readonly vuelto = signal('');

  protected readonly total = computed(() =>
    this.lineas().reduce((suma, l) => suma + l.producto.precio * l.cantidad, 0),
  );

  protected readonly categorias = computed(() => {
    const grupos = new Map<string, Producto[]>();
    for (const p of this.productos()) grupos.set(p.categoria, [...(grupos.get(p.categoria) ?? []), p]);
    return [...grupos].map(([nombre, productos]) => ({ nombre, productos }));
  });

  private readonly porMesa = computed(() => {
    const grupos = new Map<number, Pedido[]>();
    for (const p of this.pedidos.lista()) grupos.set(p.mesa.id, [...(grupos.get(p.mesa.id) ?? []), p]);
    return grupos;
  });

  protected pedidosDe(mesa: Mesa) {
    return this.porMesa().get(mesa.id) ?? [];
  }

  protected estadoDe(mesa: Mesa) {
    const pedidos = this.pedidosDe(mesa);
    if (!pedidos.length) return 'libre';
    return pedidos.some((p) => p.estado === 'listo') ? 'listo' : 'ocupada';
  }

  protected abrir(mesa: Mesa) {
    this.mesa.set(mesa);
    this.lineas.set([]);
    this.clave = crypto.randomUUID();
    this.cobrando.set(null);
    this.vuelto.set('');
    this.error.set('');
    this.pedidos.aviso.set('');
    this.api.productos().subscribe({
      next: (p) => this.productos.set(p),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected sumar(producto: Producto, cambio: number) {
    this.lineas.update((lineas) => {
      if (!lineas.some((l) => l.producto.id === producto.id)) {
        return [...lineas, { producto, cantidad: 1, nota: '' }];
      }
      return lineas
        .map((l) => (l.producto.id === producto.id ? { ...l, cantidad: l.cantidad + cambio } : l))
        .filter((l) => l.cantidad > 0);
    });
  }

  protected anotar(producto: Producto, nota: string) {
    this.lineas.update((ls) => ls.map((l) => (l.producto.id === producto.id ? { ...l, nota } : l)));
  }

  protected empezarCobro(pedido: Pedido) {
    this.cobrando.set(pedido);
    this.metodo.set('efectivo');
    this.recibido.set(pedido.total);
    this.vuelto.set('');
    this.error.set('');
  }

  protected cobrar(pedido: Pedido) {
    if (this.enviando()) return;
    this.enviando.set(true);
    const recibido = this.metodo() === 'efectivo' ? this.recibido() : undefined;
    this.api.cobrar(pedido.id, this.metodo(), recibido).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.cobrando.set(null);
        this.vuelto.set(`Pedido ${pedido.id} cobrado. Vuelto: ${new DineroPipe().transform(r.vuelto)}`);
        this.pedidos.recargar();
      },
      error: (e) => {
        this.enviando.set(false);
        this.error.set(mensajeDeError(e));
        this.pedidos.recargar();
      },
    });
  }

  protected enDolares(texto: string) {
    return Math.round(Number(texto) * 100);
  }

  protected enviar(mesa: Mesa) {
    if (this.enviando()) return;
    this.enviando.set(true);
    const items = this.lineas().map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad, nota: l.nota }));
    this.api.crearPedido(this.clave, mesa.id, items).subscribe({
      next: () => {
        this.enviando.set(false);
        this.mesa.set(null);
        this.pedidos.recargar();
      },
      error: (e) => {
        this.enviando.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }
}
