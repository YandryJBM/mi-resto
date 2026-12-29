import { computed, Injectable, signal } from '@angular/core';
import { DatosSesion, Rol } from './modelos';

const CLAVE = 'mi-resto.sesion';
const CLAVE_SUCURSAL = 'mi-resto.sucursal';

@Injectable({ providedIn: 'root' })
export class Sesion {
  readonly actual = signal<DatosSesion | null>(JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null'));
  private readonly elegida = signal(Number(sessionStorage.getItem(CLAVE_SUCURSAL)) || 1);
  readonly sucursalId = computed(() => this.actual()?.sucursalId ?? this.elegida());

  abrir(datos: DatosSesion) {
    sessionStorage.setItem(CLAVE, JSON.stringify(datos));
    this.actual.set(datos);
  }

  cerrar() {
    sessionStorage.clear();
    this.actual.set(null);
  }

  /** Recarga la página para que cada pantalla vuelva a pedir sus datos. */
  cambiarSucursal(id: string) {
    sessionStorage.setItem(CLAVE_SUCURSAL, id);
    location.reload();
  }
}

export function paginaInicial(rol: Rol) {
  return rol === 'cocina' ? '/cocina' : '/salon';
}
