import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { DineroPipe } from '../dinero';
import { Reporte } from '../modelos';
import { VerAvisos } from '../ver-avisos';

/** AAAA-MM-DD de hoy, con la misma zona horaria que usa la API. */
function fecha(haceDias = 0) {
  return new Date(Date.now() - haceDias * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
}

const PERIODOS = [
  { texto: 'Hoy', dias: 0 },
  { texto: '7 días', dias: 6 },
  { texto: '30 días', dias: 29 },
];

@Component({
  selector: 'app-reportes',
  imports: [DineroPipe, VerAvisos],
  providers: [Avisos],
  template: `
    <main>
      <h1>Reportes</h1>
      <div class="fila filtros">
        @for (p of periodos; track p.dias) {
          <button (click)="elegir(p.dias)">{{ p.texto }}</button>
        }
        <label>Desde <input #a type="date" [value]="desde()" (change)="desde.set(a.value); cargar()" /></label>
        <label>Hasta <input #b type="date" [value]="hasta()" (change)="hasta.set(b.value); cargar()" /></label>
        <label>
          Sucursal
          <select #s (change)="sucursal.set(s.value); cargar()">
            <option value="">Todas</option>
            @for (x of sucursales(); track x.id) {
              <option [value]="x.id">{{ x.nombre }}</option>
            }
          </select>
        </label>
      </div>
      <app-avisos />

      @if (reporte(); as r) {
        @if (r.resumen.pedidos) {
          <dl class="cifras">
            <div><dt>Ventas con IVA</dt><dd>{{ r.resumen.total | dinero }}</dd></div>
            <div><dt>Pedidos</dt><dd>{{ r.resumen.pedidos }}</dd></div>
            <div><dt>Promedio por pedido</dt><dd>{{ promedio() | dinero }}</dd></div>
            <div><dt>Ganancia antes de gastos</dt><dd>{{ ganancia() | dinero }}</dd></div>
          </dl>
          <div class="reportes">
            @for (g of graficos(); track g.titulo) {
              <section class="tarjeta">
                <h2>{{ g.titulo }}</h2>
                <ul class="barras">
                  @for (f of g.filas; track f.nombre) {
                    <li>
                      <span class="entre"><span>{{ f.nombre }}</span><span>{{ f.texto }}</span></span>
                      <span class="barra-valor" [style.width.%]="f.porcentaje"></span>
                    </li>
                  }
                </ul>
              </section>
            }
            <section class="tarjeta">
              <div class="entre">
                <h2>Para el contador</h2>
                <button (click)="exportar(r)">Descargar CSV</button>
              </div>
              <dl class="cuentas">
                <dt>Ventas con tarifa 0 %</dt><dd>{{ r.resumen.base0 | dinero }}</dd>
                <dt>Ventas gravadas, sin IVA</dt><dd>{{ r.resumen.baseIva | dinero }}</dd>
                <dt>IVA</dt><dd>{{ r.resumen.iva | dinero }}</dd>
                <dt>Descuentos dados</dt><dd>{{ r.resumen.descuento | dinero }}</dd>
                <dt>Propinas (no son venta)</dt><dd>{{ r.resumen.propina | dinero }}</dd>
              </dl>
            </section>
          </div>
        } @else {
          <p>No hay ventas cobradas en estas fechas.</p>
        }
      }
    </main>
  `,
})
export class Reportes {
  private readonly api = inject(Api);
  private readonly avisos = inject(Avisos);
  protected readonly periodos = PERIODOS;
  protected readonly desde = signal(fecha());
  protected readonly hasta = signal(fecha());
  protected readonly sucursal = signal('');
  protected readonly reporte = signal<Reporte | null>(null);
  protected readonly sucursales = toSignal(this.api.sucursales(), { initialValue: [] });

  protected readonly promedio = computed(() => {
    const { total, pedidos } = this.reporte()!.resumen;
    return Math.round(total / pedidos);
  });
  protected readonly ganancia = computed(() => {
    const { base0, baseIva, costo } = this.reporte()!.resumen;
    return base0 + baseIva - costo;
  });

  protected readonly graficos = computed(() => {
    const r = this.reporte()!;
    const dinero = new DineroPipe().transform;
    const armar = <T>(titulo: string, filas: T[], nombre: (f: T) => string, valor: (f: T) => number, texto: (f: T) => string) => {
      const mayor = Math.max(1, ...filas.map(valor));
      return {
        titulo,
        filas: filas.map((f) => ({ nombre: nombre(f), texto: texto(f), porcentaje: (valor(f) / mayor) * 100 })),
      };
    };
    return [
      armar('Platos más vendidos (ganancia sin contar descuentos)', r.platos, (p) => p.nombre, (p) => p.cantidad, (p) => `${p.cantidad}, ganancia ${dinero(p.ganancia)}`),
      armar('Ventas por día', r.dias, (d) => d.dia, (d) => d.total, (d) => dinero(d.total)),
      armar('Por sucursal', r.sucursales, (s) => s.nombre, (s) => s.total, (s) => dinero(s.total)),
      armar('Por mesero', r.meseros, (m) => m.nombre, (m) => m.total, (m) => `${dinero(m.total)}, propina ${dinero(m.propina)}`),
      armar('Por forma de pago', r.metodos, (m) => m.nombre, (m) => m.total, (m) => dinero(m.total)),
      armar('Minutos hasta estar listo', r.preparacion, (p) => p.nombre, (p) => p.minutos, (p) => `${p.minutos} min`),
    ];
  });

  constructor() {
    this.cargar();
  }

  protected elegir(dias: number) {
    this.desde.set(fecha(dias));
    this.hasta.set(fecha());
    this.cargar();
  }

  protected cargar() {
    this.avisos.limpiar();
    this.avisos.leer(this.api.reporte(this.desde(), this.hasta(), this.sucursal()), (r) => this.reporte.set(r));
  }

  /** Punto y coma y coma decimal: así lo abre bien Excel en español. */
  protected exportar(r: Reporte) {
    const n = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');
    const filas = [
      ['Fecha', 'Pedidos', 'Ventas 0%', 'Ventas gravadas', 'IVA', 'Total'],
      ...r.dias.map((d) => [d.dia, d.pedidos, n(d.base0), n(d.baseIva), n(d.iva), n(d.total)]),
    ];
    const texto = '\uFEFF' + filas.map((f) => f.join(';')).join('\r\n');
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    enlace.download = `ventas-${this.desde()}-a-${this.hasta()}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }
}
