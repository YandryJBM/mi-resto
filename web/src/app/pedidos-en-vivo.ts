import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, merge, Subject, switchMap, timer } from 'rxjs';
import { Api, mensajeDeError } from './api';
import { AccionPedido, Pedido } from './modelos';

/** Pedidos abiertos, consultados cada 5 segundos mientras la pantalla está abierta. */
@Injectable()
export class PedidosEnVivo {
  private readonly api = inject(Api);
  private readonly recargar$ = new Subject<void>();

  readonly lista = signal<Pedido[]>([]);
  /** Falla de conexión: se borra sola cuando vuelve. */
  readonly error = signal('');
  /** Rechazo de una acción: se queda hasta la siguiente. */
  readonly aviso = signal('');

  constructor() {
    merge(timer(0, 5000), this.recargar$)
      .pipe(
        // switchMap descarta la respuesta anterior si llega una consulta nueva.
        switchMap(() =>
          this.api.pedidos().pipe(
            catchError((e) => {
              this.error.set(mensajeDeError(e));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((pedidos) => {
        this.lista.set(pedidos);
        this.error.set('');
      });
  }

  recargar() {
    this.recargar$.next();
  }

  mover(pedido: Pedido, accion: AccionPedido) {
    this.aviso.set('');
    this.api.moverPedido(pedido.id, accion).subscribe({
      next: () => this.recargar(),
      error: (e) => {
        this.aviso.set(mensajeDeError(e));
        this.recargar();
      },
    });
  }
}
