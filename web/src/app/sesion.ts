import { Injectable, signal } from '@angular/core';
import { DatosSesion, Rol } from './modelos';

const CLAVE = 'mi-resto.sesion';

@Injectable({ providedIn: 'root' })
export class Sesion {
  readonly actual = signal<DatosSesion | null>(leer());

  abrir(datos: DatosSesion) {
    sessionStorage.setItem(CLAVE, JSON.stringify(datos));
    this.actual.set(datos);
  }

  cerrar() {
    sessionStorage.removeItem(CLAVE);
    this.actual.set(null);
  }
}

export function paginaInicial(rol: Rol) {
  return rol === 'cocina' ? '/cocina' : '/salon';
}

function leer(): DatosSesion | null {
  return JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null');
}
