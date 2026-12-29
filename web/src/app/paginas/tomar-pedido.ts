import { Component, computed, inject, input, output, signal } from '@angular/core';
import { agrupar } from '../agrupar';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { conIva, DineroPipe } from '../dinero';
import { Modificador, Pedido, Producto } from '../modelos';
import type { Destino } from './salon';

interface Linea {
  id: number;
  producto: Producto;
  cantidad: number;
  elegidos: Modificador[];
  nota: string;
}

@Component({
  selector: 'app-tomar-pedido',
  imports: [DineroPipe],
  template: `
    <div class="toma">
      <section>
        <h2>Carta</h2>
        @for (c of categorias(); track c.nombre) {
          <h3>{{ c.nombre }}</h3>
          <div class="productos">
            @for (p of c.lista; track p.id) {
              <button class="producto" [disabled]="!p.disponible" (click)="agregar(p)">
                <span>{{ p.nombre }}</span>
                <span class="tenue">{{ p.disponible ? (p.pvp | dinero) : 'Agotado' }}</span>
              </button>
            }
          </div>
        }
      </section>

      <section class="tarjeta cuenta">
        <h2>Pedido nuevo</h2>
        @if (!destino().mesa) {
          <label>
            {{ destino().tipo === 'llevar' ? 'Nombre del cliente' : 'Nombre, teléfono y dirección' }}
            <input #quien [value]="cliente()" (input)="cliente.set(quien.value)" maxlength="200" />
          </label>
        }
        @for (l of lineas(); track l.id) {
          <div class="linea">
            <div class="entre">
              <span>{{ l.producto.nombre }}</span>
              <span class="contador">
                <button (click)="cambiar(l, { cantidad: l.cantidad - 1 })" [attr.aria-label]="'Quitar un ' + l.producto.nombre">−</button>
                {{ l.cantidad }}
                <button (click)="cambiar(l, { cantidad: l.cantidad + 1 })" [attr.aria-label]="'Agregar un ' + l.producto.nombre">+</button>
              </span>
            </div>
            @for (m of l.producto.modificadores; track m.id) {
              <label class="opcion">
                <input type="checkbox" [checked]="l.elegidos.includes(m)" (change)="alternar(l, m)" />
                {{ m.nombre }}
                @if (m.precio) {
                  <span class="tenue">+{{ extra(l, m) | dinero }}</span>
                }
              </label>
            }
            <input
              #nota
              [value]="l.nota"
              (input)="cambiar(l, { nota: nota.value })"
              maxlength="120"
              placeholder="Nota para la cocina"
              [attr.aria-label]="'Nota para ' + l.producto.nombre"
            />
          </div>
        } @empty {
          <p class="tenue">Toca un plato de la carta para agregarlo.</p>
        }
        <div class="entre total"><span>Total con IVA</span><strong>{{ total() | dinero }}</strong></div>
        <button class="principal ancho" [disabled]="!completo() || avisos.ocupado()" (click)="enviar()">Enviar a preparar</button>
      </section>
    </div>
  `,
})
export class TomarPedido {
  readonly destino = input.required<Destino>();
  readonly enviado = output<Pedido>();

  private readonly api = inject(Api);
  protected readonly avisos = inject(Avisos);
  /** Una por pedido: si la red falla y se reintenta, no se duplica. */
  private readonly clave = crypto.randomUUID();
  private siguiente = 1;

  private readonly productos = signal<Producto[]>([]);
  protected readonly cliente = signal('');
  protected readonly lineas = signal<Linea[]>([]);
  protected readonly categorias = computed(() => agrupar(this.productos(), (p) => p.categoria));
  protected readonly completo = computed(
    () => this.lineas().length > 0 && (!!this.destino().mesa || !!this.cliente().trim()),
  );
  protected readonly total = computed(() =>
    this.lineas().reduce((suma, { producto, elegidos, cantidad }) => {
      const unidad = elegidos.reduce((t, m) => t + conIva(m.precio, producto.iva), producto.pvp);
      return suma + unidad * cantidad;
    }, 0),
  );

  constructor() {
    this.avisos.leer(this.api.productos(), (p) => this.productos.set(p));
  }

  protected extra(l: Linea, m: Modificador) {
    return conIva(m.precio, l.producto.iva);
  }

  /** Un plato con opciones abre su propia línea: cada uno puede ir distinto. */
  protected agregar(producto: Producto) {
    const igual = this.lineas().find((l) => l.producto.id === producto.id);
    if (igual && !producto.modificadores.length) {
      this.cambiar(igual, { cantidad: igual.cantidad + 1 });
    } else {
      this.lineas.update((ls) => [...ls, { id: this.siguiente++, producto, cantidad: 1, elegidos: [], nota: '' }]);
    }
  }

  protected alternar(l: Linea, m: Modificador) {
    this.cambiar(l, { elegidos: l.elegidos.includes(m) ? l.elegidos.filter((x) => x !== m) : [...l.elegidos, m] });
  }

  protected cambiar(linea: Linea, cambios: Partial<Linea>) {
    this.lineas.update((ls) => ls.map((l) => (l.id === linea.id ? { ...l, ...cambios } : l)).filter((l) => l.cantidad > 0));
  }

  protected enviar() {
    const { tipo, mesa } = this.destino();
    const datos = {
      clave: this.clave,
      tipo,
      mesaId: mesa?.id,
      cliente: this.cliente(),
      items: this.lineas().map((l) => ({
        productoId: l.producto.id,
        cantidad: l.cantidad,
        modificadores: l.elegidos.map((m) => m.id),
        nota: l.nota,
      })),
    };
    this.avisos.ejecutar(this.api.crearPedido(datos), (pedido) => this.enviado.emit(pedido));
  }
}
