import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Rol } from './modelos';
import { paginaInicial, Sesion } from './sesion';

/** Oculta pantallas según el rol. La seguridad real la aplica la API. */
const solo = (...roles: Rol[]): CanActivateFn => () => {
  const sesion = inject(Sesion).actual();
  const router = inject(Router);
  if (!sesion) return router.parseUrl('/entrar');
  return roles.includes(sesion.rol) || router.parseUrl(paginaInicial(sesion.rol));
};

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/entrar').then((m) => m.Entrar) },
  {
    path: 'salon',
    canActivate: [solo('admin', 'mesero')],
    loadComponent: () => import('./paginas/salon').then((m) => m.Salon),
  },
  {
    path: 'cocina',
    canActivate: [solo('admin', 'cocina')],
    loadComponent: () => import('./paginas/cocina').then((m) => m.Cocina),
  },
  {
    path: 'caja',
    canActivate: [solo('admin')],
    loadComponent: () => import('./paginas/caja').then((m) => m.Caja),
  },
  {
    path: 'carta',
    canActivate: [solo('admin')],
    loadComponent: () => import('./paginas/carta').then((m) => m.Carta),
  },
  { path: '**', redirectTo: 'salon' },
];
