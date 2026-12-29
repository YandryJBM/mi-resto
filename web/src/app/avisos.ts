import { Injectable, signal } from '@angular/core';
import { finalize, Observable } from 'rxjs';
import { mensajeDeError } from './api';

/**
 * Lo que toda pantalla necesita al guardar algo: evitar el doble toque,
 * mostrar el error y confirmar cuando salió bien. Una por pantalla.
 */
@Injectable()
export class Avisos {
  readonly error = signal('');
  readonly exito = signal('');
  readonly ocupado = signal(false);

  ejecutar<T>(accion: Observable<T>, alTerminar: (r: T) => string | void) {
    if (this.ocupado()) return;
    this.limpiar();
    this.ocupado.set(true);
    accion.pipe(finalize(() => this.ocupado.set(false))).subscribe({
      next: (r) => {
        const mensaje = alTerminar(r);
        if (mensaje) this.exito.set(mensaje);
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  /** Para lecturas: no bloquea ni muestra confirmación. */
  leer<T>(datos: Observable<T>, usar: (r: T) => void) {
    datos.subscribe({ next: usar, error: (e) => this.error.set(mensajeDeError(e)) });
  }

  limpiar() {
    this.error.set('');
    this.exito.set('');
  }
}
