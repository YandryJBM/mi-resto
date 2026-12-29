import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, merge, Subject, switchMap, timer } from 'rxjs';
import { Api, mensajeDeError } from './api';
import { Pedido } from './modelos';

/** Pedidos abiertos, consultados cada 5 segundos mientras la pantalla está abierta. */
@Injectable()
export class PedidosEnVivo {
  private readonly api = inject(Api);
  private readonly recargar$ = new Subject<void>();

  readonly lista = signal<Pedido[]>([]);
  /** Hora de la última consulta: sirve de reloj para los tiempos de cocina. */
  readonly ahora = signal(Date.now());
  readonly sinConexion = signal('');

  constructor() {
    merge(timer(0, 5000), this.recargar$)
      .pipe(
        // switchMap descarta la respuesta anterior si llega una consulta nueva.
        switchMap(() =>
          this.api.pedidos().pipe(
            catchError((e) => {
              this.sinConexion.set(mensajeDeError(e));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((pedidos) => {
        this.lista.set(pedidos);
        this.ahora.set(Date.now());
        this.sinConexion.set('');
      });
  }

  recargar() {
    this.recargar$.next();
  }
}

export function estaListo(pedido: Pedido) {
  return pedido.comandas.every((c) => c.estado === 'listo');
}
