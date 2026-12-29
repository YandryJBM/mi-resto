export type Rol = 'admin' | 'mesero' | 'cocina';
export type Estado = 'pendiente' | 'preparando' | 'listo' | 'pagado' | 'cancelado';

export interface DatosSesion {
  token: string;
  usuario: string;
  rol: Rol;
}

/** Los precios viajan en centavos. */
export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  precio: number;
  disponible: boolean;
}

export interface Mesa {
  id: number;
  numero: number;
  puestos: number;
}

export interface Pedido {
  id: number;
  mesa: Mesa;
  estado: Estado;
  total: number;
  mesero: string;
  cocinero: string | null;
  creadoEn: string;
  items: { id: number; nombre: string; precio: number; cantidad: number; nota: string }[];
}

export const METODOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type Metodo = (typeof METODOS)[number];
export type AccionPedido = 'tomar' | 'listo' | 'cancelar';

export interface TurnoCaja {
  id: number;
  abiertaPor: string;
  abiertaEn: string;
  cerradaEn: string | null;
  inicial: number;
  esperado: number;
  contado: number | null;
}

export interface ResumenCaja {
  abierta: (TurnoCaja & { ventas: Record<Metodo, number> }) | null;
  ultima: TurnoCaja | null;
  movimientos: { id: number; usuario: string; accion: string; creadoEn: string }[];
}
