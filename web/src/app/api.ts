import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import {
  Cobro, Compra, CostoProducto, DatosSesion, Existencia, Insumo, Menu, Mesa, MovimientoInventario, NuevaCompra,
  NuevoPedido, Pedido, Producto, Proveedor, Reporte, ResumenCaja, Sucursal, Unidad,
} from './modelos';
import { Sesion } from './sesion';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  entrar = (usuario: string, clave: string) => this.http.post<DatosSesion>('/api/auth/login', { usuario, clave });
  sucursales = () => this.http.get<Sucursal[]>('/api/sucursales');
  mesas = () => this.http.get<Mesa[]>('/api/mesas');
  menu = (codigo: string) => this.http.get<Menu>(`/api/menu/${codigo}`);

  pedidos = () => this.http.get<Pedido[]>('/api/pedidos');
  crearPedido = (datos: NuevoPedido) => this.http.post<Pedido>('/api/pedidos', datos);
  anularPedido = (id: number, motivo: string, pin?: string) =>
    this.http.post(`/api/pedidos/${id}/anular`, { motivo, pin });
  cobrar = (id: number, datos: Cobro) =>
    this.http.post<{ total: number; propina: number; vuelto: number }>(`/api/pedidos/${id}/cobrar`, datos);
  moverComanda = (id: number, accion: 'tomar' | 'lista') => this.http.post(`/api/comandas/${id}/${accion}`, {});

  caja = () => this.http.get<ResumenCaja>('/api/caja');
  abrirCaja = (inicial: number) => this.http.post('/api/caja/abrir', { inicial });
  cerrarCaja = (contado: number) => this.http.post('/api/caja/cerrar', { contado });

  productos = () => this.http.get<Producto[]>('/api/productos');
  costos = () => this.http.get<CostoProducto[]>('/api/productos/costos');
  crearProducto = (datos: Partial<Producto>) => this.http.post<Producto>('/api/productos', datos);
  editarProducto = (id: number, datos: Partial<Producto>) => this.http.patch<Producto>(`/api/productos/${id}`, datos);
  guardarReceta = (id: number, items: { insumoId: number; cantidad: number; merma: number }[]) =>
    this.http.put(`/api/productos/${id}/receta`, { items });
  crearModificador = (id: number, nombre: string, precio: number) =>
    this.http.post(`/api/productos/${id}/modificadores`, { nombre, precio });
  quitarModificador = (id: number) => this.http.delete(`/api/productos/modificadores/${id}`);

  inventario = () => this.http.get<Existencia[]>('/api/inventario');
  movimientos = () => this.http.get<MovimientoInventario[]>('/api/inventario/movimientos');
  crearInsumo = (nombre: string, unidad: Unidad, minimo: number) =>
    this.http.post<Insumo>('/api/insumos', { nombre, unidad, minimo });
  merma = (insumoId: number, cantidad: number, motivo: string) =>
    this.http.post('/api/inventario/merma', { insumoId, cantidad, motivo });
  trasladar = (insumoId: number, cantidad: number, destinoId: number) =>
    this.http.post('/api/inventario/traslado', { insumoId, cantidad, destinoId });
  contar = (insumoId: number, contado: number) =>
    this.http.post<{ diferencia: number }>('/api/inventario/conteo', { insumoId, contado });

  proveedores = () => this.http.get<Proveedor[]>('/api/proveedores');
  crearProveedor = (nombre: string) => this.http.post<Proveedor>('/api/proveedores', { nombre, ruc: '' });
  compras = () => this.http.get<Compra[]>('/api/compras');
  registrarCompra = (datos: NuevaCompra) => this.http.post<Compra>('/api/compras', datos);
  pagarCompra = (id: number) => this.http.post(`/api/compras/${id}/pagar`, {});

  reporte = (desde: string, hasta: string, sucursalId: string) =>
    this.http.get<Reporte>('/api/reportes', { params: { desde, hasta, ...(sucursalId ? { sucursalId } : {}) } });
}

/** Agrega el token y la sucursal a cada petición, y vuelve al login si la sesión venció. */
export const conSesion: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  const token = sesion.actual()?.token;
  if (token) {
    peticion = peticion.clone({
      setHeaders: { Authorization: `Bearer ${token}`, 'X-Sucursal': String(sesion.sucursalId()) },
    });
  }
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
  if (error.status === 0 || error.status >= 500) return 'No se pudo conectar con el servidor.';
  if (error.status === 429 && error.error?.message?.startsWith('Throttler')) return 'Demasiados intentos. Espera un minuto.';
  const mensaje = error.error?.message;
  return (Array.isArray(mensaje) ? mensaje[0] : mensaje) ?? 'Algo salió mal.';
}
