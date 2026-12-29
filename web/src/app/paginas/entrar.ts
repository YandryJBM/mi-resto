import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, mensajeDeError } from '../api';
import { paginaInicial, Sesion } from '../sesion';

@Component({
  selector: 'app-entrar',
  imports: [FormsModule],
  template: `
    <main class="entrar">
      <img src="logo.svg" alt="" width="72" height="72" />
      <h1>Mi Resto</h1>
      <p>Pedidos, cocina, caja e inventario en un solo lugar.</p>
      <form (ngSubmit)="entrar()">
        <label>Usuario <input name="usuario" [(ngModel)]="usuario" autocomplete="username" required /></label>
        <label>Clave <input name="clave" type="password" [(ngModel)]="clave" autocomplete="current-password" required /></label>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button class="principal">Entrar</button>
      </form>
      <p class="tenue">Prueba la demo como:</p>
      <div class="fila">
        @for (u of ['admin', 'mesero1', 'cocina1', 'cocina2', 'bar1']; track u) {
          <button (click)="demo(u)">{{ u }}</button>
        }
      </div>
    </main>
  `,
})
export class Entrar {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);

  protected usuario = '';
  protected clave = '';
  protected readonly error = signal('');

  protected demo(usuario: string) {
    this.usuario = usuario;
    this.clave = 'demo1234';
    this.entrar();
  }

  protected entrar() {
    this.api.entrar(this.usuario, this.clave).subscribe({
      next: (datos) => {
        this.sesion.abrir(datos);
        this.router.navigateByUrl(paginaInicial(datos.rol));
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
