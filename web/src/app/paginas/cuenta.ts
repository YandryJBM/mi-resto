import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { aCentavos, conDescuento, DineroPipe, enDolares } from '../dinero';
import { METODOS, Metodo, Pedido } from '../modelos';
import { estaListo } from '../pedidos-en-vivo';

/** Un pedido abierto: qué lleva, cómo va, cobrar y anular. */
@Component({
  selector: 'app-cuenta',
  imports: [DineroPipe],
  template: `
    <section class="tarjeta">
      <div class="entre">
        <strong>Pedido {{ pedido().id }}</strong>
        <span class="tenue">{{ pedido().mesero }}</span>
      </div>
      @for (c of pedido().comandas; track c.id) {
        <p class="etiqueta" [attr.data-estado]="c.estado">{{ c.estacion }}: {{ c.estado }}</p>
        <ul>
          @for (i of c.items; track i.id) {
            <li class="entre">
              <span>{{ i.cantidad }} × {{ i.nombre }} <small class="tenue">{{ i.extras }}</small></span>
              <span>{{ i.pvp * i.cantidad | dinero }}</span>
            </li>
          }
        </ul>
      }
      <div class="entre total"><span>Total</span><strong>{{ pedido().total | dinero }}</strong></div>

      @switch (modo()) {
        @case ('cobrar') {
          <div class="cobro">
            <div class="dos">
              <label>
                Descuento (%)
                <input #desc type="number" min="0" max="100" [value]="descuento()" (input)="descuento.set(+desc.value)" />
              </label>
              <label>
                Propina
                <input #prop type="number" min="0" step="0.01" (input)="propina.set(centavos(prop.value))" placeholder="0.00" />
              </label>
            </div>
            <div class="entre"><strong>A cobrar</strong><strong>{{ aCobrar() | dinero }}</strong></div>
            @for (m of metodos; track m) {
              <label class="metodo">
                <span>{{ m }}</span>
                <input #monto type="number" min="0" step="0.01" [value]="texto(pagos()[m])" (input)="pagar(m, monto.value)" placeholder="0.00" />
                <button type="button" (click)="completar(m)">Todo</button>
              </label>
            }
            <p aria-live="polite">
              @if (falta() > 0) {
                Faltan <strong>{{ falta() | dinero }}</strong>
              } @else {
                Vuelto: <strong>{{ -falta() | dinero }}</strong>
              }
            </p>
            @if (descuento() > 0) {
              <label>PIN del administrador <input #pin type="password" inputmode="numeric" autocomplete="off" (input)="pinEscrito.set(pin.value)" /></label>
            }
            <button class="principal ancho" [disabled]="falta() > 0 || avisos.ocupado()" (click)="cobrar()">Confirmar cobro</button>
            <button class="ancho" (click)="modo.set('ver')">Volver</button>
          </div>
        }
        @case ('anular') {
          <div class="cobro">
            <label>Motivo <input #motivo maxlength="200" (input)="motivoEscrito.set(motivo.value)" /></label>
            @if (empezado()) {
              <p>La cocina ya empezó. Los ingredientes no vuelven al inventario.</p>
              <label>PIN del administrador <input #pin type="password" inputmode="numeric" autocomplete="off" (input)="pinEscrito.set(pin.value)" /></label>
            }
            <button class="peligro ancho" [disabled]="!motivoEscrito().trim() || avisos.ocupado()" (click)="anular()">Anular pedido</button>
            <button class="ancho" (click)="modo.set('ver')">Volver</button>
          </div>
        }
        @default {
          <div class="fila">
            <button class="principal" [disabled]="!listo()" (click)="empezarCobro()">Cobrar</button>
            <button (click)="modo.set('anular')">Anular</button>
          </div>
          @if (!listo()) {
            <p class="tenue">Se puede cobrar cuando todo esté listo.</p>
          }
        }
      }
    </section>
  `,
})
export class Cuenta {
  readonly pedido = input.required<Pedido>();
  readonly cambio = output<void>();

  private readonly api = inject(Api);
  protected readonly avisos = inject(Avisos);
  protected readonly metodos = METODOS;
  protected readonly centavos = aCentavos;

  protected readonly modo = signal<'ver' | 'cobrar' | 'anular'>('ver');
  protected readonly descuento = signal(0);
  protected readonly propina = signal(0);
  protected readonly pagos = signal<Record<Metodo, number>>({ efectivo: 0, tarjeta: 0, transferencia: 0 });
  protected readonly pinEscrito = signal('');
  protected readonly motivoEscrito = signal('');

  protected readonly listo = computed(() => estaListo(this.pedido()));
  protected readonly empezado = computed(() => this.pedido().comandas.some((c) => c.estado !== 'pendiente'));
  protected readonly aCobrar = computed(() => conDescuento(this.pedido(), this.descuento()) + this.propina());
  protected readonly falta = computed(() => {
    const { efectivo, tarjeta, transferencia } = this.pagos();
    return this.aCobrar() - efectivo - tarjeta - transferencia;
  });

  protected texto(centavos: number) {
    return centavos ? (centavos / 100).toFixed(2) : '';
  }

  protected pagar(metodo: Metodo, texto: string) {
    this.pagos.update((p) => ({ ...p, [metodo]: aCentavos(texto) }));
  }

  /** Pone en este método lo que falta. */
  protected completar(metodo: Metodo) {
    this.pagos.update((p) => ({ ...p, [metodo]: Math.max(0, p[metodo] + this.falta()) }));
  }

  protected empezarCobro() {
    this.avisos.limpiar();
    this.modo.set('cobrar');
  }

  protected cobrar() {
    const pagos = METODOS.filter((m) => this.pagos()[m] > 0).map((metodo) => ({ metodo, monto: this.pagos()[metodo] }));
    const datos = { pagos, propina: this.propina(), descuento: this.descuento(), pin: this.pinEscrito() || undefined };
    const { id } = this.pedido();
    this.avisos.ejecutar(this.api.cobrar(id, datos), ({ vuelto }) => {
      this.cambio.emit();
      return `Pedido ${id} cobrado. Vuelto: ${enDolares(vuelto)}`;
    });
  }

  protected anular() {
    const { id } = this.pedido();
    this.avisos.ejecutar(this.api.anularPedido(id, this.motivoEscrito(), this.pinEscrito() || undefined), () => {
      this.cambio.emit();
      return `Pedido ${id} anulado.`;
    });
  }
}
