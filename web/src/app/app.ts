import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from './api';
import { Sucursal } from './modelos';
import { Sesion } from './sesion';

const ENLACES = [
  { ruta: '/salon', texto: 'Salón', roles: ['admin', 'mesero'] },
  { ruta: '/cocina', texto: 'Cocina', roles: ['admin', 'cocina'] },
  { ruta: '/caja', texto: 'Caja', roles: ['admin'] },
  { ruta: '/carta', texto: 'Carta', roles: ['admin'] },
  { ruta: '/inventario', texto: 'Inventario', roles: ['admin'] },
  { ruta: '/compras', texto: 'Compras', roles: ['admin'] },
  { ruta: '/reportes', texto: 'Reportes', roles: ['admin'] },
];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (sesion.actual(); as s) {
      <header class="barra">
        <img src="logo.svg" alt="Mi Resto" width="36" height="36" />
        @if (s.rol === 'admin') {
          <select #lista aria-label="Sucursal" (change)="sesion.cambiarSucursal(lista.value)">
            @for (x of sucursales(); track x.id) {
              <option [value]="x.id" [selected]="x.id === sesion.sucursalId()">{{ x.nombre }}</option>
            }
          </select>
        } @else {
          <span class="local">{{ nombreLocal() }}</span>
        }
        <button class="enlace" (click)="salir()">Salir ({{ s.usuario }})</button>
        <nav aria-label="Principal">
          @for (e of enlaces; track e.ruta) {
            @if (e.roles.includes(s.rol)) {
              <a [routerLink]="e.ruta" routerLinkActive="activo">{{ e.texto }}</a>
            }
          }
        </nav>
      </header>
    }
    <router-outlet />
  `,
})
export class App {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly sesion = inject(Sesion);
  protected readonly enlaces = ENLACES;
  protected readonly sucursales = signal<Sucursal[]>([]);

  constructor() {
    effect(() => {
      if (this.sesion.actual()) this.api.sucursales().subscribe((s) => this.sucursales.set(s));
    });
  }

  protected nombreLocal() {
    return this.sucursales().find((s) => s.id === this.sesion.sucursalId())?.nombre;
  }

  protected salir() {
    this.sesion.cerrar();
    this.router.navigateByUrl('/entrar');
  }
}
