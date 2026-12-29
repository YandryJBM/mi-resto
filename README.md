<img src="web/public/logo.svg" width="96" alt="Logo de Mi Resto">

# Mi Resto

Sistema para restaurantes con varias sucursales: salón, cocina, caja, inventario con recetas, compras, costos y reportes.

**Tecnologías:** Angular, Node.js, NestJS, TypeORM y PostgreSQL.

Proyecto personal de Yandry Briones, desarrollado con apoyo de IA.

## Qué hace

| Módulo | Funciones |
|---|---|
| **Salón** | Mesas, para llevar y domicilio. Opciones por plato (tamaños, extras, cambios) y notas. |
| **Cocina** | Cada estación (cocina, bar) ve solo su parte del pedido, con tiempos y aviso de demora. |
| **Caja** | Turnos y arqueo, pago con varios métodos, vuelto, propina, descuentos con PIN. |
| **Carta** | Precios sin IVA, recetas con merma, costo por plato, aviso de poco margen y menú QR. |
| **Inventario** | Descuento por receta, merma, conteo físico, traslados entre sucursales y mínimos. |
| **Compras** | Proveedores, conversión de sacos o cajas a gramos, costo promedio y cuentas por pagar. |
| **Reportes** | Ventas por día, sucursal, mesero, plato y forma de pago. Resumen por tarifa de IVA y CSV. |

## Qué problemas evita

| Problema | Cómo se evita | Dónde |
|---|---|---|
| Pedido repetido por doble toque o mala conexión | Cada envío lleva una clave única y la base acepta solo la primera | `pedidos.service.ts` → `crear` |
| Dos personas preparan lo mismo | El cambio de estado exige el estado anterior: solo gana una | `pedidos.service.ts` → `moverComanda` |
| Un pedido cobrado dos veces | El cobro bloquea el pedido y se guarda en una sola transacción | `caja.service.ts` → `cobrar` |
| La caja no cuadra | No cierra con pedidos abiertos, y el cierre espera a los cobros en curso | `caja.service.ts` → `cerrar` |
| Centavos perdidos por redondeo | Dinero en enteros; el IVA se redondea por unidad, como en la carta | `dinero.ts` |
| Existencias mal descontadas con varios pedidos a la vez | Un solo lugar mueve el inventario y bloquea las filas siempre en el mismo orden | `inventario.service.ts` → `moverExistencias` |
| Factura de compra registrada dos veces | Regla única por proveedor y número | `inventario.entity.ts` |
| Descuentos o anulaciones sin permiso | PIN de administrador, con bloqueo a los 5 fallos | `autorizacion.service.ts` |
| Ver datos de otra sucursal | La sucursal sale del token, no de lo que pide el navegador | `auth.guard.ts` |
| No saber quién hizo un cambio | Bitácora guardada en la misma transacción | `bitacora.ts` |

Las pruebas lanzan estas operaciones **al mismo tiempo** contra PostgreSQL: 10 envíos del mismo pedido, 20 pedidos que comparten ingredientes, traslados cruzados, 5 cobros y un cierre de caja mientras entran pedidos.

## Correrlo

Necesitas Node.js 22 o superior y PostgreSQL. Crea una base vacía llamada `mi_resto`; las tablas se crean solas al arrancar.

```bash
cd api
npm install
cp .env.example .env     # en Windows: copy .env.example .env  (y pon tu clave)
npm run start:dev        # http://localhost:3000/docs
```

En otra terminal:

```bash
cd web
npm install
npm start                # http://localhost:4200
```

> Si tenías la versión anterior, borra la base `mi_resto` y créala de nuevo: las tablas cambiaron por completo.

| Usuario de demostración | Rol |
|---|---|
| `admin` | Todo. PIN de autorización: `4321` |
| `mesero1` | Salón de Manta Centro |
| `mesero2` | Salón de Playa Murciélago |
| `cocina1`, `cocina2` | Cocina de Manta Centro |
| `bar1` | Bar de Manta Centro |

Todos usan la clave `demo1234`. **Con datos reales usa `DATOS_DEMO=false`** y crea tus propios usuarios.

## Pruebas

Las pruebas e2e **borran** la base que indiques; usa una aparte.

```bash
cd api
npm test
TEST_DATABASE_URL=postgres://postgres:TU_CLAVE@localhost:5432/mi_resto_test npm run test:e2e
```

GitHub Actions las corre en cada cambio en `main` y en cada Pull Request.

## Cambios en la base de datos

Después de cambiar una entidad:

```bash
cd api
npm run migracion:crear -- src/migraciones/NombreDelCambio
```

Agrega la clase nueva a `MIGRACIONES` en `src/base-de-datos.ts`. Se aplica sola al arrancar.

## Límites actuales

- No emite facturas electrónicas.
- Los usuarios, mesas y sucursales se crean desde la base; todavía no hay pantalla.
- La cocina consulta los pedidos cada 5 segundos. Con más carga convendría usar WebSockets.
- El límite de intentos de clave y PIN vive en memoria: sirve para un solo proceso de la API.
- Necesita conexión con el servidor.

## Próximos pasos

Combos, subrecetas, vencimiento por lotes, importar compras desde XML, impresoras por estación y reservas.
