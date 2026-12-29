import { Component, computed, inject } from '@angular/core';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { Comanda, Pedido } from '../modelos';
import { PedidosEnVivo } from '../pedidos-en-vivo';
import { Sesion } from '../sesion';
import { VerAvisos } from '../ver-avisos';

/** Desde estos minutos la comanda se marca como demorada. */
const DEMORADA = 15;

const COLUMNAS = [
  { estado: 'pendiente', titulo: 'Por preparar', accion: 'tomar', boton: 'Tomar' },
  { estado: 'preparando', titulo: 'En preparación', accion: 'lista', boton: 'Marcar lista' },
  { estado: 'listo', titulo: 'Listas', accion: null, boton: '' },
] as const;

@Component({
  selector: 'app-cocina',
  imports: [VerAvisos],
  providers: [PedidosEnVivo, Avisos],
  template: `
    <main>
      <h1>{{ estacion === 'bar' ? 'Bar' : 'Cocina' }}</h1>
      @if (pedidos.sinConexion()) {
        <p class="error" role="alert">{{ pedidos.sinConexion() }}</p>
      }
      <app-avisos />
      <div class="columnas">
        @for (c of columnas(); track c.estado) {
          <section>
            <h2>{{ c.titulo }} ({{ c.lista.length }})</h2>
            @for (x of c.lista; track x.comanda.id) {
              <article class="tarjeta" [class.demorada]="c.accion && x.minutos >= demorada">
                <div class="entre">
                  <strong>{{ x.pedido.mesa ? 'Mesa ' + x.pedido.mesa.numero : (x.pedido.tipo === 'llevar' ? 'Para llevar: ' : 'Domicilio: ') + x.pedido.cliente }}</strong>
                  <span>{{ x.minutos }} min</span>
                </div>
                @if (!estacion) {
                  <span class="tenue">{{ x.comanda.estacion }}</span>
                }
                <ul>
                  @for (i of x.comanda.items; track i.id) {
                    <li>
                      {{ i.cantidad }} × {{ i.nombre }}
                      @if (i.extras || i.nota) {
                        <em>{{ i.extras }}{{ i.extras && i.nota ? '. ' : '' }}{{ i.nota }}</em>
                      }
                    </li>
                  }
                </ul>
                @if (x.comanda.cocinero) {
                  <p class="tenue">Prepara {{ x.comanda.cocinero }}</p>
                }
                @if (c.accion && puedeMover(x.comanda)) {
                  <button class="principal ancho" [disabled]="avisos.ocupado()" (click)="mover(x.comanda, c.accion)">{{ c.boton }}</button>
                }
              </article>
            } @empty {
              <p class="tenue">Nada por aquí.</p>
            }
          </section>
        }
      </div>
    </main>
  `,
})
export class Cocina {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  protected readonly avisos = inject(Avisos);
  protected readonly pedidos = inject(PedidosEnVivo);
  protected readonly demorada = DEMORADA;
  /** Vacía para el administrador, que ve todas las estaciones. */
  protected readonly estacion = this.sesion.actual()?.estacion;

  protected readonly columnas = computed(() => {
    const todas = this.pedidos.lista().flatMap((pedido: Pedido) =>
      pedido.comandas
        .filter((c) => !this.estacion || c.estacion === this.estacion)
        .map((comanda) => ({
          pedido,
          comanda,
          minutos: Math.max(0, Math.floor((this.pedidos.ahora() - Date.parse(pedido.creadoEn)) / 60_000)),
        })),
    );
    return COLUMNAS.map((c) => ({ ...c, lista: todas.filter((x) => x.comanda.estado === c.estado) }));
  });

  /** Una comanda tomada solo la termina quien la tomó, o el administrador. */
  protected puedeMover(comanda: Comanda) {
    const s = this.sesion.actual();
    return !comanda.cocinero || s?.rol === 'admin' || s?.usuario === comanda.cocinero;
  }

  protected mover(comanda: Comanda, accion: 'tomar' | 'lista') {
    this.avisos.ejecutar(this.api.moverComanda(comanda.id, accion), () => this.pedidos.recargar());
  }
}
