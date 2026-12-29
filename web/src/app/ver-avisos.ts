import { Component, inject } from '@angular/core';
import { Avisos } from './avisos';

@Component({
  selector: 'app-avisos',
  template: `
    @if (avisos.error()) {
      <p class="error" role="alert">{{ avisos.error() }}</p>
    }
    @if (avisos.exito()) {
      <p class="exito" role="status">{{ avisos.exito() }}</p>
    }
  `,
})
export class VerAvisos {
  protected readonly avisos = inject(Avisos);
}
