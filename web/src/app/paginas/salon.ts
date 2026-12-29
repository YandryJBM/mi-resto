import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api } from '../api';
import { Avisos } from '../avisos';
import { DineroPipe } from '../dinero';
import { Mesa, Pedido, Tipo } from '../modelos';
import { estaListo, PedidosEnVivo } from '../pedidos-en-vivo';
import { VerAvisos } from '../ver-avisos';
import { Cuenta } from './cuenta';
import { TomarPedido } from './tomar-pedido';

/** Dónde se está atendiendo: una mesa o un cliente que lleva su pedido. */
export interface Destino {
  tipo: Tipo;
  mesa?: Mesa;
}

@Component({
  selector: 'app-salon',
  imports: [Cuenta, TomarPedido, VerAvisos, DineroPipe],
  providers: [PedidosEnVivo, Avisos],
  template: `
    <main>
      @if (pedidos.sinConexion()) {
        <p class="error" role="alert">{{ pedidos.sinConexion() }}</p>
      }
      <app-avisos />

      @if (pedidoAbierto(); as p) {
        <button class="enlace" (click)="volver()">← Salón</button>
        <h1>{{ p.cliente }}</h1>
        <app-cuenta [pedido]="p" (cambio)="pedidos.recargar()" />
      } @else if (destino(); as d) {
        <button class="enlace" (click)="volver()">← Salón</button>
        <h1>{{ d.mesa ? 'Mesa ' + d.mesa.numero : d.tipo === 'llevar' ? 'Para llevar' : 'A domicilio' }}</h1>
        @for (p of d.mesa ? pedidosDe(d.mesa) : []; track p.id) {
          <app-cuenta [pedido]="p" (cambio)="pedidos.recargar()" />
        }
        <app-tomar-pedido [destino]="d" (enviado)="enviado($event)" />
      } @else {
        <h1>Salón</h1>
        <div class="fila accesos">
          <button (click)="abrir({ tipo: 'llevar' })">Pedido para llevar</button>
          <button (click)="abrir({ tipo: 'domicilio' })">Pedido a domicilio</button>
        </div>
        @if (sinMesa().length) {
          <h2>Para llevar y domicilio</h2>
          <div class="mesas">
            @for (p of sinMesa(); track p.id) {
              <button class="mesa" [attr.data-estado]="listo(p) ? 'listo' : 'ocupada'" (click)="abrirPedido(p)">
                <b>{{ p.cliente }}</b>
                <span>{{ p.tipo }}, {{ p.total | dinero }}</span>
                <span>{{ listo(p) ? 'pedido listo' : 'en preparación' }}</span>
              </button>
            }
          </div>
        }
        @if (mesas().length) {
          <h2>Mesas</h2>
        }
        <div class="mesas">
          @for (m of mesas(); track m.id) {
            <button class="mesa" [attr.data-estado]="estadoDe(m)" (click)="abrir({ tipo: 'mesa', mesa: m })">
              <strong>{{ m.numero }}</strong>
              <span>{{ m.puestos }} puestos</span>
              <span>{{ estadoDe(m) === 'listo' ? 'pedido listo' : estadoDe(m) }}</span>
            </button>
          }
        </div>
      }
    </main>
  `,
})
export class Salon {
  private readonly avisos = inject(Avisos);
  protected readonly pedidos = inject(PedidosEnVivo);
  protected readonly mesas = toSignal(inject(Api).mesas(), { initialValue: [] });
  protected readonly destino = signal<Destino | null>(null);
  private readonly pedidoId = signal<number | null>(null);

  protected readonly pedidoAbierto = computed(() => this.pedidos.lista().find((p) => p.id === this.pedidoId()));
  protected readonly sinMesa = computed(() => this.pedidos.lista().filter((p) => !p.mesa));
  protected readonly listo = estaListo;

  protected pedidosDe(mesa: Mesa) {
    return this.pedidos.lista().filter((p) => p.mesa?.id === mesa.id);
  }

  protected estadoDe(mesa: Mesa) {
    const pedidos = this.pedidosDe(mesa);
    if (!pedidos.length) return 'libre';
    return pedidos.some(estaListo) ? 'listo' : 'ocupada';
  }

  protected abrir(destino: Destino) {
    this.avisos.limpiar();
    this.destino.set(destino);
  }

  protected abrirPedido(pedido: Pedido) {
    this.avisos.limpiar();
    this.pedidoId.set(pedido.id);
  }

  protected volver() {
    this.avisos.limpiar();
    this.destino.set(null);
    this.pedidoId.set(null);
  }

  protected enviado(pedido: Pedido) {
    this.volver();
    this.avisos.exito.set(`Pedido ${pedido.id} enviado a preparar.`);
    this.pedidos.recargar();
  }
}
