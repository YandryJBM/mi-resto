export type Rol = 'admin' | 'mesero' | 'cocina';
export type Estacion = 'cocina' | 'bar';
export type Tipo = 'mesa' | 'llevar' | 'domicilio';
export type Unidad = 'g' | 'ml' | 'u';
export const METODOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type Metodo = (typeof METODOS)[number];

/** Todo el dinero viaja en centavos. */

export interface DatosSesion {
  token: string;
  usuario: string;
  rol: Rol;
  /** null en los administradores: eligen la sucursal en la barra. */
  sucursalId: number | null;
  estacion: Estacion | null;
}

export interface Sucursal {
  id: number;
  codigo: string;
  nombre: string;
  modo: 'mesas' | 'mostrador' | 'mixto';
}

export interface Mesa {
  id: number;
  numero: number;
  puestos: number;
}

export interface Modificador {
  id: number;
  nombre: string;
  precio: number;
}

export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  /** Sin IVA. */
  precio: number;
  iva: number;
  /** Precio al público, con IVA. */
  pvp: number;
  estacion: Estacion;
  disponible: boolean;
  modificadores: Modificador[];
}

export interface CostoProducto {
  id: number;
  nombre: string;
  precio: number;
  costo: number;
  foodCost: number;
  precioSugerido: number;
  alerta: boolean;
  receta: { insumo: Insumo; cantidad: number; merma: number }[];
}

export interface ItemPedido {
  id: number;
  nombre: string;
  extras: string;
  nota: string;
  cantidad: number;
  /** Por unidad, con IVA. */
  pvp: number;
}

export interface Comanda {
  id: number;
  estacion: Estacion;
  estado: 'pendiente' | 'preparando' | 'listo';
  cocinero: string | null;
  items: ItemPedido[];
}

export interface Pedido {
  id: number;
  tipo: Tipo;
  mesa: Mesa | null;
  cliente: string;
  mesero: string;
  base0: number;
  baseIva: number;
  iva: number;
  total: number;
  creadoEn: string;
  comandas: Comanda[];
}

export interface NuevoPedido {
  /** Identifica el envío: repetirlo con la misma clave no crea otro pedido. */
  clave: string;
  tipo: Tipo;
  mesaId?: number;
  cliente?: string;
  items: { productoId: number; cantidad: number; modificadores: number[]; nota: string }[];
}

export interface Cobro {
  pagos: { metodo: Metodo; monto: number }[];
  propina: number;
  descuento: number;
  pin?: string;
}

export interface TurnoCaja {
  id: number;
  abiertaPor: string;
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

export interface Insumo {
  id: number;
  nombre: string;
  unidad: Unidad;
}

export interface Existencia {
  id: number;
  insumoId: number;
  insumo: Insumo;
  cantidad: number;
  minimo: number;
  valor: number;
  alerta: boolean;
}

export interface MovimientoInventario {
  id: number;
  tipo: string;
  cantidad: number;
  detalle: string;
  usuario: string;
  creadoEn: string;
  insumo: Insumo;
}

export interface Proveedor {
  id: number;
  nombre: string;
}

export interface Compra {
  id: number;
  numero: string;
  total: number;
  pagada: boolean;
  creadoEn: string;
  proveedor: Proveedor;
}

export interface NuevaCompra {
  proveedorId: number;
  numero: string;
  pagada: boolean;
  items: { insumoId: number; cantidad: number; contenido: number; total: number }[];
}

export interface FilaReporte {
  nombre: string;
  pedidos: number;
  total: number;
}

export interface Reporte {
  resumen: {
    pedidos: number;
    total: number;
    base0: number;
    baseIva: number;
    iva: number;
    descuento: number;
    propina: number;
    costo: number;
  };
  dias: { dia: string; pedidos: number; base0: number; baseIva: number; iva: number; total: number }[];
  sucursales: FilaReporte[];
  meseros: (FilaReporte & { propina: number })[];
  metodos: { nombre: string; total: number }[];
  platos: { nombre: string; cantidad: number; venta: number; ganancia: number }[];
  preparacion: { nombre: string; minutos: number }[];
}

export interface Menu {
  local: string;
  productos: { nombre: string; categoria: string; pvp: number }[];
}
