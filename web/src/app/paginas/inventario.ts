import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { DineroPipe } from '../dinero';
import { Existencia, MovimientoInventario, Unidad } from '../modelos';
import { Sesion } from '../sesion';
import { VerAvisos } from '../ver-avisos';

@Component({
  selector: 'app-inventario',
  imports: [DineroPipe, DatePipe, VerAvisos],
  providers: [Avisos],
  template: `
    <main>
      <h1>Inventario</h1>
      <app-avisos />
      @if (porAcabarse(); as n) {
        <p class="aviso">{{ n }} {{ n === 1 ? 'insumo está' : 'insumos están' }} en el mínimo o por debajo.</p>
      }
      <p>Valor en bodega: <strong>{{ valor() | dinero }}</strong></p>
      <div class="toma">
        <ul class="lista">
          @for (e of existencias(); track e.id) {
            <li [class.elegido]="elegido()?.id === e.id">
              <button class="fila-lista" (click)="elegir(e)">
                <span>{{ e.insumo.nombre }} <small class="tenue">mínimo {{ e.minimo }}</small></span>
                <span [class.alerta]="e.alerta">{{ e.cantidad }} {{ e.insumo.unidad }}</span>
                <small class="tenue">{{ e.valor | dinero }}</small>
              </button>
            </li>
          }
        </ul>

        <section>
          @if (elegido(); as e) {
            <div class="tarjeta cobro">
              <div class="entre">
                <h2>{{ e.insumo.nombre }}</h2>
                <button class="enlace" (click)="elegido.set(null)">Cerrar</button>
              </div>
              <form (submit)="$event.preventDefault(); contar(e, contado.value); contado.value = ''">
                <label>Conteo físico ({{ e.insumo.unidad }}) <input #contado type="number" min="0" step="1" required /></label>
                <button class="ancho">Guardar conteo</button>
              </form>
              <form (submit)="$event.preventDefault(); perder(e, perdida.value, motivo.value); perdida.value = ''">
                <div class="dos">
                  <label>Merma ({{ e.insumo.unidad }}) <input #perdida type="number" min="1" step="1" required /></label>
                  <label>Motivo <input #motivo required /></label>
                </div>
                <button class="ancho">Registrar merma</button>
              </form>
              <form (submit)="$event.preventDefault(); enviar(e, traslado.value, destino.value); traslado.value = ''">
                <div class="dos">
                  <label>Enviar ({{ e.insumo.unidad }}) <input #traslado type="number" min="1" step="1" required /></label>
                  <label>
                    A
                    <select #destino>
                      @for (s of otras(); track s.id) {
                        <option [value]="s.id">{{ s.nombre }}</option>
                      }
                    </select>
                  </label>
                </div>
                <button class="ancho">Trasladar</button>
              </form>
            </div>
          } @else {
            <form class="tarjeta cobro" (submit)="$event.preventDefault(); crear(nombre.value, unidad.value, minimo.value); nombre.value = ''">
              <h2>Insumo nuevo</h2>
              <label>Nombre <input #nombre required /></label>
              <div class="dos">
                <label>Se mide en <select #unidad><option value="g">gramos</option><option value="ml">mililitros</option><option value="u">unidades</option></select></label>
                <label>Avisar en <input #minimo type="number" min="0" step="1" value="0" required /></label>
              </div>
              <button class="principal">Agregar</button>
            </form>
          }
          <div class="tarjeta">
            <h2>Últimos movimientos</h2>
            <ul class="bitacora">
              @for (m of movimientos(); track m.id) {
                <li>
                  <span class="tenue">{{ m.creadoEn | date: 'd MMM, HH:mm' }} {{ m.usuario }}</span>
                  <span>{{ m.tipo }}: {{ m.cantidad > 0 ? '+' : '' }}{{ m.cantidad }} {{ m.insumo.unidad }} de {{ m.insumo.nombre }}</span>
                  <small class="tenue">{{ m.detalle }}</small>
                </li>
              } @empty {
                <li class="tenue">Todavía no hay movimientos.</li>
              }
            </ul>
          </div>
        </section>
      </div>
    </main>
  `,
})
export class Inventario {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  protected readonly avisos = inject(Avisos);

  protected readonly existencias = signal<Existencia[]>([]);
  protected readonly movimientos = signal<MovimientoInventario[]>([]);
  protected readonly elegido = signal<Existencia | null>(null);
  private readonly sucursales = toSignal(this.api.sucursales(), { initialValue: [] });
  protected readonly otras = computed(() => this.sucursales().filter((s) => s.id !== this.sesion.sucursalId()));
  protected readonly porAcabarse = computed(() => this.existencias().filter((e) => e.alerta).length);
  protected readonly valor = computed(() => this.existencias().reduce((t, e) => t + e.valor, 0));

  constructor() {
    this.cargar();
  }

  protected elegir(e: Existencia) {
    this.avisos.limpiar();
    this.elegido.set(e);
  }

  protected contar(e: Existencia, contado: string) {
    this.avisos.ejecutar(this.api.contar(e.insumoId, Number(contado)), ({ diferencia }) => {
      this.cargar();
      if (!diferencia) return 'El conteo coincide.';
      return `${diferencia < 0 ? 'Faltaban' : 'Sobraban'} ${Math.abs(diferencia)} ${e.insumo.unidad}. Ya se corrigió.`;
    });
  }

  protected perder(e: Existencia, cantidad: string, motivo: string) {
    this.avisos.ejecutar(this.api.merma(e.insumoId, Number(cantidad), motivo), () => {
      this.cargar();
      return 'Merma registrada.';
    });
  }

  protected enviar(e: Existencia, cantidad: string, destinoId: string) {
    this.avisos.ejecutar(this.api.trasladar(e.insumoId, Number(cantidad), Number(destinoId)), () => {
      this.cargar();
      return 'Traslado registrado en las dos sucursales.';
    });
  }

  protected crear(nombre: string, unidad: string, minimo: string) {
    this.avisos.ejecutar(this.api.crearInsumo(nombre, unidad as Unidad, Number(minimo)), () => {
      this.cargar();
      return `${nombre} agregado. Registra una compra para darle existencia.`;
    });
  }

  private cargar() {
    this.avisos.leer(this.api.inventario(), (e) => this.existencias.set(e));
    this.avisos.leer(this.api.movimientos(), (m) => this.movimientos.set(m));
  }
}
