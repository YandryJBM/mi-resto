import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Sesion } from './sesion';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (sesion.actual(); as s) {
      <header class="barra">
        <img src="logo.svg" alt="Mi Resto" width="36" height="36" />
        <nav>
          @if (s.rol !== 'cocina') {
            <a routerLink="/salon" routerLinkActive="activo">Salón</a>
          }
          @if (s.rol !== 'mesero') {
            <a routerLink="/cocina" routerLinkActive="activo">Cocina</a>
          }
          @if (s.rol === 'admin') {
            <a routerLink="/caja" routerLinkActive="activo">Caja</a>
            <a routerLink="/carta" routerLinkActive="activo">Carta</a>
          }
        </nav>
        <button class="enlace" (click)="salir()">Salir <span class="quien">({{ s.usuario }})</span></button>
      </header>
    }
    <router-outlet />
  `,
})
export class App {
  protected readonly sesion = inject(Sesion);
  private readonly router = inject(Router);

  protected salir() {
    this.sesion.cerrar();
    this.router.navigateByUrl('/entrar');
  }
}
