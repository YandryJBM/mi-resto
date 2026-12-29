import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AccionPedido, DatosSesion, Mesa, Metodo, Pedido, Producto, ResumenCaja } from './modelos';
import { Sesion } from './sesion';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  entrar(usuario: string, clave: string) {
    return this.http.post<DatosSesion>('/api/auth/login', { usuario, clave });
  }
  mesas() {
    return this.http.get<Mesa[]>('/api/mesas');
  }
  productos() {
    return this.http.get<Producto[]>('/api/productos');
  }
  crearProducto(datos: Omit<Producto, 'id' | 'disponible'>) {
    return this.http.post<Producto>('/api/productos', datos);
  }
  editarProducto(id: number, cambios: Partial<Producto>) {
    return this.http.patch<Producto>(`/api/productos/${id}`, cambios);
  }
  pedidos() {
    return this.http.get<Pedido[]>('/api/pedidos');
  }
  /** `clave` identifica el envío: repetirlo con la misma clave no crea otro pedido. */
  crearPedido(clave: string, mesaId: number, items: { productoId: number; cantidad: number; nota: string }[]) {
    return this.http.post<Pedido>('/api/pedidos', { clave, mesaId, items });
  }
  moverPedido(id: number, accion: AccionPedido) {
    return this.http.post<Pedido>(`/api/pedidos/${id}/${accion}`, {});
  }
  cobrar(id: number, metodo: Metodo, recibido?: number) {
    return this.http.post<{ total: number; vuelto: number }>(`/api/pedidos/${id}/cobrar`, { metodo, recibido });
  }
  caja() {
    return this.http.get<ResumenCaja>('/api/caja');
  }
  abrirCaja(inicial: number) {
    return this.http.post('/api/caja/abrir', { inicial });
  }
  cerrarCaja(contado: number) {
    return this.http.post('/api/caja/cerrar', { contado });
  }
}

/** Agrega el token a cada petición y vuelve al login si la sesión venció. */
export const conToken: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  const token = sesion.actual()?.token;
  if (token) peticion = peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

  return siguiente(peticion).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && token) {
        sesion.cerrar();
        router.navigateByUrl('/entrar');
      }
      return throwError(() => error);
    }),
  );
};

export function mensajeDeError(error: HttpErrorResponse): string {
  if (error.status === 429) return 'Demasiados intentos. Espera un minuto.';
  if (error.status === 0 || error.status >= 500) return 'No se pudo conectar con el servidor.';
  const mensaje = error.error?.message;
  return (Array.isArray(mensaje) ? mensaje[0] : mensaje) ?? 'Algo salió mal.';
}
