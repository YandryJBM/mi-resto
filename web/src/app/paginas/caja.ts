import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, mensajeDeError } from '../api';
import { DineroPipe } from '../dinero.pipe';
import { METODOS, ResumenCaja } from '../modelos';

@Component({
  selector: 'app-caja',
  imports: [DineroPipe, DatePipe],
  template: `
    <main>
      <h1>Caja</h1>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      @if (resumen(); as r) {
        <div class="toma">
          <section>
            @if (r.abierta; as c) {
              <div class="tarjeta">
                <h2>Turno abierto por {{ c.abiertaPor }}</h2>
                <dl class="cuentas">
                  <dt>Efectivo inicial</dt>
                  <dd>{{ c.inicial | dinero }}</dd>
                  @for (m of metodos; track m) {
                    <dt>Ventas en {{ m }}</dt>
                    <dd>{{ c.ventas[m] | dinero }}</dd>
                  }
                  <dt><strong>Efectivo esperado</strong></dt>
                  <dd><strong>{{ c.esperado | dinero }}</strong></dd>
                </dl>
              </div>
            } @else {
              <p>La caja está cerrada. No se pueden tomar pedidos hasta abrirla.</p>
            }
            <form class="tarjeta" (submit)="$event.preventDefault(); r.abierta ? cerrar(monto.value) : abrir(monto.value)">
              <label>
                {{ r.abierta ? 'Efectivo contado' : 'Efectivo inicial' }}
                <input #monto type="number" step="0.01" min="0" required />
              </label>
              <button class="principal ancho">{{ r.abierta ? 'Cerrar caja' : 'Abrir caja' }}</button>
            </form>
            @if (r.ultima; as u) {
              <div class="tarjeta">
                <h2>Último cierre, {{ u.cerradaEn | date: 'd MMM, HH:mm' }}</h2>
                <p>Esperado {{ u.esperado | dinero }}, contado {{ u.contado! | dinero }}.</p>
                <p><strong>{{ textoDiferencia(u.contado! - u.esperado) }}</strong></p>
              </div>
            }
          </section>
          <section class="tarjeta">
            <h2>Últimos movimientos</h2>
            <ul class="bitacora">
              @for (m of r.movimientos; track m.id) {
                <li>
                  <span class="tenue">{{ m.creadoEn | date: 'HH:mm' }} {{ m.usuario }}</span>
                  {{ m.accion }}
                </li>
              } @empty {
                <li class="tenue">Todavía no hay movimientos.</li>
              }
            </ul>
          </section>
        </div>
      }
    </main>
  `,
})
export class Caja {
  private readonly api = inject(Api);
  protected readonly metodos = METODOS;
  protected readonly resumen = signal<ResumenCaja | null>(null);
  protected readonly error = signal('');

  constructor() {
    this.cargar();
  }

  protected abrir(monto: string) {
    this.ejecutar(this.api.abrirCaja(Math.round(Number(monto) * 100)));
  }

  protected cerrar(monto: string) {
    this.ejecutar(this.api.cerrarCaja(Math.round(Number(monto) * 100)));
  }

  protected textoDiferencia(centavos: number) {
    if (centavos === 0) return 'La caja cuadró.';
    const monto = new DineroPipe().transform(Math.abs(centavos));
    return centavos < 0 ? `Faltaron ${monto}` : `Sobraron ${monto}`;
  }

  private ejecutar(accion: Observable<unknown>) {
    this.error.set('');
    accion.subscribe({ next: () => this.cargar(), error: (e) => this.error.set(mensajeDeError(e)) });
  }

  private cargar() {
    this.api.caja().subscribe({
      next: (r) => this.resumen.set(r),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
