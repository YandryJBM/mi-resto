import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { AccionPedido, Estado, Pedido } from '../modelos';
import { PedidosEnVivo } from '../pedidos-en-vivo';
import { Sesion } from '../sesion';

const COLUMNAS: { estado: Estado; titulo: string; accion?: AccionPedido; boton?: string }[] = [
  { estado: 'pendiente', titulo: 'Por preparar', accion: 'tomar', boton: 'Tomar pedido' },
  { estado: 'preparando', titulo: 'En preparación', accion: 'listo', boton: 'Marcar listo' },
  { estado: 'listo', titulo: 'Listos para servir' },
];

@Component({
  selector: 'app-cocina',
  imports: [DatePipe],
  providers: [PedidosEnVivo],
  template: `
    <main>
      <h1>Cocina</h1>
      @if (pedidos.error() || pedidos.aviso(); as mensaje) {
        <p class="error" role="alert">{{ mensaje }}</p>
      }
      <div class="columnas">
        @for (c of columnas(); track c.estado) {
          <section>
            <h2>{{ c.titulo }} ({{ c.pedidos.length }})</h2>
            @for (p of c.pedidos; track p.id) {
              <article class="tarjeta" [attr.data-estado]="p.estado">
                <div class="entre">
                  <strong>Mesa {{ p.mesa.numero }}</strong>
                  <span class="tenue">{{ p.creadoEn | date: 'HH:mm' }}</span>
                </div>
                <ul>
                  @for (i of p.items; track i.id) {
                    <li>
                      {{ i.cantidad }} × {{ i.nombre }}
                      @if (i.nota) {
                        <em>{{ i.nota }}</em>
                      }
                    </li>
                  }
                </ul>
                @if (p.cocinero) {
                  <p class="tenue">Lo prepara {{ p.cocinero }}</p>
                }
                @if (c.accion; as accion) {
                  @if (puedeMover(p)) {
                    <button class="principal ancho" (click)="pedidos.mover(p, accion)">{{ c.boton }}</button>
                  }
                }
              </article>
            } @empty {
              <p class="tenue">Sin pedidos.</p>
            }
          </section>
        }
      </div>
    </main>
  `,
})
export class Cocina {
  protected readonly pedidos = inject(PedidosEnVivo);
  private readonly sesion = inject(Sesion);
  protected readonly columnas = computed(() =>
    COLUMNAS.map((c) => ({ ...c, pedidos: this.pedidos.lista().filter((p) => p.estado === c.estado) })),
  );

  /** Un pedido tomado solo lo termina quien lo tomó, o el administrador. */
  protected puedeMover(pedido: Pedido) {
    const s = this.sesion.actual();
    return !pedido.cocinero || s?.rol === 'admin' || s?.usuario === pedido.cocinero;
  }
}
