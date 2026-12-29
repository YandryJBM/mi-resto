import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { aCentavos, DineroPipe, enDolares } from '../dinero';
import { METODOS, ResumenCaja } from '../modelos';
import { VerAvisos } from '../ver-avisos';

@Component({
  selector: 'app-caja',
  imports: [DineroPipe, DatePipe, VerAvisos],
  providers: [Avisos],
  template: `
    <main>
      <h1>Caja</h1>
      <app-avisos />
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
                    <dt>Cobrado en {{ m }}</dt>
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
              <button class="principal ancho" [disabled]="avisos.ocupado()">{{ r.abierta ? 'Cerrar caja' : 'Abrir caja' }}</button>
            </form>
            @if (r.ultima; as u) {
              <div class="tarjeta">
                <h2>Último cierre, {{ u.cerradaEn | date: 'd MMM, HH:mm' }}</h2>
                <p>Esperado {{ u.esperado | dinero }}, contado {{ u.contado! | dinero }}.</p>
                <p><strong>{{ diferencia(u.contado! - u.esperado) }}</strong></p>
              </div>
            }
          </section>
          <section class="tarjeta">
            <h2>Últimos movimientos</h2>
            <ul class="bitacora">
              @for (m of r.movimientos; track m.id) {
                <li><span class="tenue">{{ m.creadoEn | date: 'HH:mm' }} {{ m.usuario }}</span>{{ m.accion }}</li>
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
  protected readonly avisos = inject(Avisos);
  protected readonly metodos = METODOS;
  protected readonly resumen = signal<ResumenCaja | null>(null);

  constructor() {
    this.cargar();
  }

  protected abrir(monto: string) {
    this.avisos.ejecutar(this.api.abrirCaja(aCentavos(monto)), () => this.cargar());
  }

  protected cerrar(monto: string) {
    this.avisos.ejecutar(this.api.cerrarCaja(aCentavos(monto)), () => this.cargar());
  }

  protected diferencia(centavos: number) {
    if (centavos === 0) return 'La caja cuadró.';
    return `${centavos < 0 ? 'Faltaron' : 'Sobraron'} ${enDolares(Math.abs(centavos))}`;
  }

  private cargar() {
    this.avisos.leer(this.api.caja(), (r) => this.resumen.set(r));
  }
}
