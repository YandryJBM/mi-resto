import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { aCentavos, DineroPipe } from '../dinero';
import { Compra, Insumo, Proveedor } from '../modelos';
import { VerAvisos } from '../ver-avisos';

interface Linea {
  insumo: Insumo;
  cantidad: number;
  contenido: number;
  total: number;
}

@Component({
  selector: 'app-compras',
  imports: [DineroPipe, DatePipe, VerAvisos],
  providers: [Avisos],
  template: `
    <main>
      <h1>Compras</h1>
      <app-avisos />
      <div class="toma">
        <section>
          <p>Por pagar: <strong>{{ porPagar() | dinero }}</strong></p>
          <ul class="lista">
            @for (c of compras(); track c.id) {
              <li class="entre">
                <span>{{ c.proveedor.nombre }}<br /><small class="tenue">{{ c.numero }}, {{ c.creadoEn | date: 'd MMM y' }}</small></span>
                <span>{{ c.total | dinero }}</span>
                @if (c.pagada) {
                  <span class="tenue">Pagada</span>
                } @else {
                  <button (click)="pagar(c)">Marcar pagada</button>
                }
              </li>
            } @empty {
              <li class="tenue">Registra tu primera compra para dar existencia a tus insumos.</li>
            }
          </ul>
        </section>

        <section class="tarjeta cobro">
          <h2>Compra nueva</h2>
          <label>
            Proveedor
            <select #proveedor>
              @for (p of proveedores(); track p.id) {
                <option [value]="p.id">{{ p.nombre }}</option>
              }
            </select>
          </label>
          <form class="fila" (submit)="$event.preventDefault(); crearProveedor(nuevo.value); nuevo.value = ''">
            <input #nuevo required aria-label="Proveedor nuevo" placeholder="Proveedor nuevo" />
            <button>Agregar</button>
          </form>
          <label>Número de factura o nota <input #numero /></label>

          <ul>
            @for (l of lineas(); track $index) {
              <li class="entre">
                <span>{{ l.cantidad }} × {{ l.contenido }} {{ l.insumo.unidad }} de {{ l.insumo.nombre }}</span>
                <span>{{ l.total | dinero }}</span>
                <button class="enlace" (click)="quitar(l)">Quitar</button>
              </li>
            }
          </ul>
          <form class="cobro" (submit)="$event.preventDefault(); agregar(insumo.value, cantidad.value, contenido.value, total.value); total.value = ''">
            <label>
              Insumo
              <select #insumo>
                @for (e of insumos(); track e.insumoId) {
                  <option [value]="e.insumoId">{{ e.insumo.nombre }} ({{ e.insumo.unidad }})</option>
                }
              </select>
            </label>
            <div class="tres">
              <label>Cuántos <input #cantidad type="number" min="1" step="1" value="1" required /></label>
              <label>Trae cada uno <input #contenido type="number" min="1" step="1" required placeholder="45000" /></label>
              <label>Total pagado <input #total type="number" min="0" step="0.01" required /></label>
            </div>
            <p class="tenue">Ejemplo: 2 sacos de 45000 g.</p>
            <button>Agregar línea</button>
          </form>

          <label class="opcion"><input #pagada type="checkbox" /> Ya está pagada</label>
          <div class="entre total"><span>Total</span><strong>{{ totalCompra() | dinero }}</strong></div>
          <button
            class="principal"
            [disabled]="!lineas().length || !proveedores().length || avisos.ocupado()"
            (click)="guardar(proveedor.value, numero.value, pagada.checked)"
          >
            Guardar compra
          </button>
        </section>
      </div>
    </main>
  `,
})
export class Compras {
  private readonly api = inject(Api);
  protected readonly avisos = inject(Avisos);
  protected readonly compras = signal<Compra[]>([]);
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly lineas = signal<Linea[]>([]);
  protected readonly insumos = toSignal(this.api.inventario(), { initialValue: [] });
  protected readonly totalCompra = computed(() => this.lineas().reduce((t, l) => t + l.total, 0));
  protected readonly porPagar = computed(() =>
    this.compras().filter((c) => !c.pagada).reduce((t, c) => t + c.total, 0),
  );

  constructor() {
    this.cargar();
  }

  protected agregar(insumoId: string, cantidad: string, contenido: string, total: string) {
    const { insumo } = this.insumos().find((e) => e.insumoId === Number(insumoId))!;
    this.lineas.update((ls) => [
      ...ls,
      { insumo, cantidad: Number(cantidad), contenido: Number(contenido), total: aCentavos(total) },
    ]);
  }

  protected quitar(linea: Linea) {
    this.lineas.update((ls) => ls.filter((l) => l !== linea));
  }

  protected crearProveedor(nombre: string) {
    this.avisos.ejecutar(this.api.crearProveedor(nombre), () => this.cargar());
  }

  protected guardar(proveedorId: string, numero: string, pagada: boolean) {
    if (!numero.trim()) return this.avisos.error.set('Escribe el número de la factura o nota.');
    const items = this.lineas().map(({ insumo, ...l }) => ({ ...l, insumoId: insumo.id }));
    this.avisos.ejecutar(
      this.api.registrarCompra({ proveedorId: Number(proveedorId), numero: numero.trim(), pagada, items }),
      () => {
        this.lineas.set([]);
        this.cargar();
        return 'Compra guardada. El inventario y los costos ya se actualizaron.';
      },
    );
  }

  protected pagar(c: Compra) {
    this.avisos.ejecutar(this.api.pagarCompra(c.id), () => this.cargar());
  }

  private cargar() {
    this.avisos.leer(this.api.compras(), (c) => this.compras.set(c));
    this.avisos.leer(this.api.proveedores(), (p) => this.proveedores.set(p));
  }
}
