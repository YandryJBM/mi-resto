import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toDataURL } from 'qrcode';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { aCentavos, conIva, DineroPipe } from '../dinero';
import { CostoProducto, Estacion, Existencia, Insumo, Producto } from '../modelos';
import { Sesion } from '../sesion';
import { VerAvisos } from '../ver-avisos';

@Component({
  selector: 'app-carta',
  imports: [ReactiveFormsModule, DineroPipe, VerAvisos],
  providers: [Avisos],
  template: `
    <main>
      <div class="entre">
        <h1>Carta</h1>
        <button (click)="verQr()">Menú QR</button>
      </div>
      <app-avisos />
      @if (qr(); as q) {
        <section class="tarjeta qr">
          <img [src]="q.imagen" alt="Código QR del menú" width="180" height="180" />
          <p>Imprímelo y ponlo en las mesas. El cliente ve la carta sin instalar nada.<br /><a [href]="q.enlace" target="_blank">{{ q.enlace }}</a></p>
        </section>
      }

      <div class="toma">
        <section>
          @if (conPocoMargen(); as n) {
            <p class="aviso">{{ n }} {{ n === 1 ? 'plato deja' : 'platos dejan' }} poco margen: los ingredientes pasan del 35 % del precio.</p>
          }
          <ul class="lista">
            @for (p of productos(); track p.id) {
              <li [class.elegido]="elegido()?.id === p.id">
                <button class="fila-lista" (click)="elegir(p)">
                  <span>{{ p.nombre }} <small class="tenue">{{ p.categoria }}{{ p.disponible ? '' : ', agotado' }}</small></span>
                  <span>{{ p.pvp | dinero }}</span>
                  @if (costoDe(p); as c) {
                    <small [class.alerta]="c.alerta">costo {{ c.costo | dinero }} ({{ c.foodCost }} %)</small>
                  }
                </button>
              </li>
            }
          </ul>
        </section>

        <section>
          @if (elegido(); as p) {
            <div class="tarjeta">
              <div class="entre">
                <h2>{{ p.nombre }}</h2>
                <button class="enlace" (click)="elegido.set(null)">Cerrar</button>
              </div>
              @if (costoDe(p); as c) {
                <dl class="cuentas">
                  <dt>Precio sin IVA</dt><dd>{{ p.precio | dinero }}</dd>
                  <dt>Costo de ingredientes</dt><dd>{{ c.costo | dinero }}</dd>
                  <dt>Precio para un costo del 30 %</dt><dd>{{ c.precioSugerido | dinero }}</dd>
                </dl>
              }
              <form class="fila" (submit)="$event.preventDefault(); cambiarPrecio(p, precio.value)">
                <input #precio type="number" step="0.01" min="0.01" required aria-label="Nuevo precio sin IVA" placeholder="Nuevo precio sin IVA" />
                <button>Guardar precio</button>
              </form>
              <button class="ancho" (click)="alternar(p)">{{ p.disponible ? 'Marcar agotado' : 'Volver a vender' }}</button>

              <h3>Receta</h3>
              <ul>
                @for (r of receta(); track r.insumo.id) {
                  <li class="entre">
                    <span>{{ r.cantidad }} {{ r.insumo.unidad }} de {{ r.insumo.nombre }} <small class="tenue">{{ r.merma ? r.merma + ' % de merma' : '' }}</small></span>
                    <button class="enlace" (click)="quitarIngrediente(p, r.insumo)">Quitar</button>
                  </li>
                } @empty {
                  <li class="tenue">Sin receta: no descuenta inventario ni calcula costo.</li>
                }
              </ul>
              <form class="cobro" (submit)="$event.preventDefault(); agregarIngrediente(p, insumo.value, cantidad.value, merma.value)">
                <label>
                  Ingrediente
                  <select #insumo required>
                    @for (e of insumos(); track e.insumoId) {
                      <option [value]="e.insumoId">{{ e.insumo.nombre }} ({{ e.insumo.unidad }})</option>
                    }
                  </select>
                </label>
                <div class="dos">
                  <label>Cantidad <input #cantidad type="number" min="1" step="1" required /></label>
                  <label>Merma (%) <input #merma type="number" min="0" max="95" step="1" value="0" required /></label>
                </div>
                <button>Agregar a la receta</button>
              </form>

              <h3>Opciones</h3>
              <ul>
                @for (m of p.modificadores; track m.id) {
                  <li class="entre">
                    <span>{{ m.nombre }} {{ m.precio ? '+' : '' }}{{ m.precio ? (m.precio | dinero) : '' }}</span>
                    <button class="enlace" (click)="quitarOpcion(m.id)">Quitar</button>
                  </li>
                }
              </ul>
              <form class="cobro" (submit)="$event.preventDefault(); agregarOpcion(p, opcion.value, extra.value); opcion.value = ''">
                <div class="dos">
                  <label>Opción <input #opcion required placeholder="Sin cebolla" /></label>
                  <label>Costo extra sin IVA <input #extra type="number" min="0" step="0.01" value="0" required /></label>
                </div>
                <button>Agregar opción</button>
              </form>
            </div>
          } @else {
            <form class="tarjeta cobro" [formGroup]="form" (ngSubmit)="crear()">
              <h2>Plato nuevo</h2>
              <label>Nombre <input formControlName="nombre" /></label>
              <label>Categoría <input formControlName="categoria" list="categorias" /></label>
              <datalist id="categorias"><option value="Entradas"></option><option value="Platos"></option><option value="Bebidas"></option><option value="Postres"></option></datalist>
              <div class="dos">
                <label>Precio sin IVA <input formControlName="precio" type="number" step="0.01" min="0.01" /></label>
                <label>IVA <select formControlName="iva"><option [ngValue]="15">15 %</option><option [ngValue]="0">0 %</option></select></label>
              </div>
              <label>Se prepara en <select formControlName="estacion"><option value="cocina">Cocina</option><option value="bar">Bar</option></select></label>
              <p>Precio al público: <strong>{{ pvpNuevo() | dinero }}</strong></p>
              <button class="principal" [disabled]="form.invalid || avisos.ocupado()">Agregar a la carta</button>
            </form>
          }
        </section>
      </div>
    </main>
  `,
})
export class Carta {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  protected readonly avisos = inject(Avisos);

  protected readonly productos = signal<Producto[]>([]);
  protected readonly insumos = signal<Existencia[]>([]);
  private readonly costos = signal<CostoProducto[]>([]);
  protected readonly elegido = signal<Producto | null>(null);
  protected readonly qr = signal<{ imagen: string; enlace: string } | null>(null);
  protected readonly conPocoMargen = computed(() => this.costos().filter((c) => c.alerta).length);
  protected readonly receta = computed(() => this.costos().find((c) => c.id === this.elegido()?.id)?.receta ?? []);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', Validators.required],
    categoria: ['', Validators.required],
    precio: [0, [Validators.required, Validators.min(0.01)]],
    iva: [15],
    estacion: ['cocina' as Estacion],
  });

  constructor() {
    this.avisos.leer(this.api.inventario(), (i) => this.insumos.set(i));
    this.cargar();
  }

  protected costoDe(p: Producto) {
    return this.costos().find((c) => c.id === p.id && c.costo > 0);
  }

  protected pvpNuevo() {
    const { precio, iva } = this.form.getRawValue();
    return conIva(Math.round(precio * 100), iva);
  }

  protected elegir(p: Producto) {
    this.avisos.limpiar();
    this.elegido.set(p);
  }

  protected crear() {
    const datos = this.form.getRawValue();
    this.avisos.ejecutar(this.api.crearProducto({ ...datos, precio: Math.round(datos.precio * 100) }), (p) => {
      this.form.reset();
      this.cargar(p.id);
      return `${p.nombre} está en la carta. Ahora agrega su receta.`;
    });
  }

  protected cambiarPrecio(p: Producto, texto: string) {
    this.avisos.ejecutar(this.api.editarProducto(p.id, { precio: aCentavos(texto) }), () => {
      this.cargar(p.id);
      return 'Precio guardado. Los pedidos ya hechos no cambian.';
    });
  }

  protected alternar(p: Producto) {
    this.avisos.ejecutar(this.api.editarProducto(p.id, { disponible: !p.disponible }), () => this.cargar(p.id));
  }

  protected agregarIngrediente(p: Producto, insumoId: string, cantidad: string, merma: string) {
    const nuevo = { insumoId: Number(insumoId), cantidad: Number(cantidad), merma: Number(merma) };
    this.guardarReceta(p, [...this.recetaSin(nuevo.insumoId), nuevo]);
  }

  protected quitarIngrediente(p: Producto, insumo: Insumo) {
    this.guardarReceta(p, this.recetaSin(insumo.id));
  }

  private recetaSin(insumoId: number) {
    return this.receta()
      .filter((r) => r.insumo.id !== insumoId)
      .map((r) => ({ insumoId: r.insumo.id, cantidad: r.cantidad, merma: r.merma }));
  }

  private guardarReceta(p: Producto, items: { insumoId: number; cantidad: number; merma: number }[]) {
    this.avisos.ejecutar(this.api.guardarReceta(p.id, items), () => this.cargar(p.id));
  }

  protected agregarOpcion(p: Producto, nombre: string, precio: string) {
    this.avisos.ejecutar(this.api.crearModificador(p.id, nombre, aCentavos(precio)), () => this.cargar(p.id));
  }

  protected quitarOpcion(id: number) {
    this.avisos.ejecutar(this.api.quitarModificador(id), () => this.cargar(this.elegido()?.id));
  }

  protected verQr() {
    if (this.qr()) return this.qr.set(null);
    this.avisos.leer(this.api.sucursales(), async (sucursales) => {
      const codigo = sucursales.find((s) => s.id === this.sesion.sucursalId())!.codigo;
      const enlace = `${location.origin}/menu/${codigo}`;
      this.qr.set({ enlace, imagen: await toDataURL(enlace, { width: 360, margin: 1 }) });
    });
  }

  private cargar(elegidoId?: number) {
    this.avisos.leer(this.api.productos(), (ps) => {
      this.productos.set(ps);
      if (elegidoId) this.elegido.set(ps.find((p) => p.id === elegidoId) ?? null);
    });
    this.avisos.leer(this.api.costos(), (c) => this.costos.set(c));
  }
}
