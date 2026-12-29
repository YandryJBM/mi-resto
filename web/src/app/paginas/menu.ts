import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { agrupar } from '../agrupar';
import { Api } from '../api';
import { DineroPipe } from '../dinero';
import { Menu } from '../modelos';

/** Se abre al escanear el QR de la mesa. No necesita sesión. */
@Component({
  selector: 'app-menu',
  imports: [DineroPipe],
  template: `
    <main class="menu">
      @if (menu(); as m) {
        <img src="logo.svg" alt="" width="64" height="64" />
        <h1>{{ m.local }}</h1>
        @for (c of categorias(); track c.nombre) {
          <h2>{{ c.nombre }}</h2>
          <ul>
            @for (p of c.lista; track p.nombre) {
              <li class="entre"><span>{{ p.nombre }}</span><strong>{{ p.pvp | dinero }}</strong></li>
            }
          </ul>
        }
        <p class="tenue">Los precios incluyen IVA.</p>
      } @else if (falla()) {
        <h1>No encontramos este menú</h1>
        <p>Pide ayuda a quien te atiende.</p>
      }
    </main>
  `,
})
export class MenuPublico {
  protected readonly menu = signal<Menu | null>(null);
  protected readonly falla = signal(false);
  protected readonly categorias = computed(() => agrupar(this.menu()?.productos ?? [], (p) => p.categoria));

  constructor() {
    const codigo = inject(ActivatedRoute).snapshot.params['codigo'];
    inject(Api).menu(codigo).subscribe({ next: (m) => this.menu.set(m), error: () => this.falla.set(true) });
  }
}
