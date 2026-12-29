<img src="web/public/logo.svg" width="96" alt="Logo de Mi Resto">

# Mi Resto

Sistema para restaurantes: el mesero toma el pedido, la cocina lo prepara y la caja cuadra al final del turno.

**Tecnologías:** Angular, Node.js, NestJS, TypeORM y PostgreSQL.

Proyecto personal de Yandry Briones, desarrollado con apoyo de IA.

## Qué problemas evita

| Problema | Cómo se evita | Dónde |
|---|---|---|
| Pedido repetido por doble toque o mala conexión | Cada envío lleva una clave única y la base acepta solo la primera | `pedidos.service.ts` → `crear` |
| Dos cocinas preparan lo mismo | El cambio de estado exige el estado anterior: solo gana una | `pedidos.service.ts` → `mover` |
| Un pedido cobrado dos veces | El cobro es una transacción y cada pedido admite un solo pago | `caja.service.ts` → `cobrar` |
| La caja no cuadra | No se cierra con pedidos sin cobrar, y el cierre bloquea pedidos y cobros nuevos | `caja.service.ts` → `cerrar` |
| Precios alterados desde el navegador | El precio lo pone el servidor, en centavos enteros | `pedidos.service.ts` → `guardar` |
| Acciones sin permiso | Sesión con JWT y permisos por rol en cada ruta | `auth.guard.ts` |
| Adivinar claves | Máximo 10 intentos por minuto; las claves se guardan con scrypt | `auth.controller.ts` |
| No saber quién hizo un cambio | Bitácora guardada junto con cada operación | `caja.entity.ts` |

Las pruebas lanzan estas operaciones **al mismo tiempo** contra PostgreSQL: 10 envíos del mismo pedido, dos cocinas, 5 cobros y un cierre de caja mientras entran pedidos.

## Correrlo

Necesitas Node.js 22 o superior y PostgreSQL. Crea una base llamada `mi_resto`.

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

Usuarios de demostración: `admin`, `mesero1`, `mesero2`, `cocina1` y `cocina2`, con la clave `demo1234`. **Con datos reales usa `DATOS_DEMO=false`** y crea tus propios usuarios.

## Pruebas

Las pruebas e2e **borran** la base que indiques; usa una aparte.

```bash
cd api
npm test
TEST_DATABASE_URL=postgres://postgres:TU_CLAVE@localhost:5432/mi_resto_test npm run test:e2e
```

GitHub Actions las corre en cada cambio y en cada Pull Request.

## Límites actuales

- La cocina consulta los pedidos cada 5 segundos. Con más carga convendría usar WebSockets.
- Atiende un solo local y una caja a la vez.
- No emite facturas electrónicas.
