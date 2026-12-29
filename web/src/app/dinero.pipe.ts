import { Pipe, PipeTransform } from '@angular/core';

/** 450 → "$4,50" */
@Pipe({ name: 'dinero' })
export class DineroPipe implements PipeTransform {
  transform(centavos: number): string {
    return '$' + (centavos / 100).toFixed(2).replace('.', ',');
  }
}
