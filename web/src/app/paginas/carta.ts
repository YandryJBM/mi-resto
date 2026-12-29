import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api, mensajeDeError } from '../api';
import { DineroPipe } from '../dinero.pipe';
import { Producto } from '../modelos';

@Component({
  selector: 'app-carta',
  imports: [ReactiveFormsModule, DineroPipe],
  template: `
    <main>
      <h1>Carta</h1>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      <form class="tarjeta nuevo" [formGroup]="form" (ngSubmit)="crear()">
        <label>Nombre <input formControlName="nombre" /></label>
        <label>Categoría <input formControlName="categoria" list="categorias" /></label>
        <label>Precio en dólares <input formControlName="precio" type="number" step="0.01" min="0.01" /></label>
        <datalist id="categorias">
          <option value="Entradas"></option>
          <option value="Platos"></option>
          <option value="Bebidas"></option>
          <option value="Postres"></option>
        </datalist>
        <button class="principal" [disabled]="form.invalid">Agregar</button>
      </form>
      <ul class="lista">
        @for (p of productos(); track p.id) {
          <li>
            <span>{{ p.nombre }} <small class="tenue">{{ p.categoria }}</small></span>
            <span>{{ p.precio | dinero }}</span>
            <button (click)="alternar(p)">{{ p.disponible ? 'Marcar agotado' : 'Volver a vender' }}</button>
          </li>
        }
      </ul>
    </main>
  `,
})
export class Carta {
  private readonly api = inject(Api);
  protected readonly productos = signal<Producto[]>([]);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', Validators.required],
    categoria: ['', Validators.required],
    precio: [0, [Validators.required, Validators.min(0.01)]],
  });

  constructor() {
    this.cargar();
  }

  protected crear() {
    if (this.form.invalid) return;
    const datos = this.form.getRawValue();
    this.api.crearProducto({ ...datos, precio: Math.round(datos.precio * 100) }).subscribe({
      next: () => {
        this.form.reset();
        this.cargar();
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected alternar(p: Producto) {
    this.api.editarProducto(p.id, { disponible: !p.disponible }).subscribe({
      next: () => this.cargar(),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar() {
    this.api.productos().subscribe({
      next: (p) => {
        this.productos.set(p);
        this.error.set('');
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
