import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';

const PIN = '4321';
const ENCEBOLLADO = 1; // $3,91 + IVA = $4,50, cocina
const LIMONADA = 6; // $1,30 + IVA = $1,50, bar

/** Necesita PostgreSQL. Borra y vuelve a crear la base de TEST_DATABASE_URL. */
describe('Mi Resto (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  const tokens: Record<string, string> = {};

  const llamar = (metodo: 'get' | 'post' | 'put' | 'patch', ruta: string, usuario?: string, datos?: object, sucursal = 1) => {
    const r = request(app.getHttpServer())[metodo](`/api${ruta}`).set('X-Sucursal', String(sucursal));
    if (usuario) r.set('Authorization', `Bearer ${tokens[usuario]}`);
    return r.send(datos);
  };
  const pedir = (items: object[] = [{ productoId: ENCEBOLLADO, cantidad: 2 }], clave = randomUUID()) =>
    llamar('post', '/pedidos', 'mesero1', { clave, tipo: 'mesa', mesaId: 1, items });
  const estados = (rs: { status: number }[]) => rs.map((r) => r.status).sort();
  const cobrar = (id: number, monto: number, extra: object = {}) =>
    llamar('post', `/pedidos/${id}/cobrar`, 'mesero1', {
      pagos: [{ metodo: 'efectivo', monto }], propina: 0, descuento: 0, ...extra,
    });
  const preparar = async (comandas: { id: number; estacion: string }[]) => {
    for (const c of comandas) {
      const quien = c.estacion === 'bar' ? 'bar1' : 'cocina1';
      await llamar('post', `/comandas/${c.id}/tomar`, quien).expect(200);
      await llamar('post', `/comandas/${c.id}/lista`, quien).expect(200);
    }
  };
  const pedidoListo = async () => {
    const { body } = await pedir().expect(201);
    await preparar(body.comandas);
    return body as { id: number; total: number };
  };
  const existencia = async (nombre: string, sucursal = 1) => {
    const { body } = await llamar('get', '/inventario', 'admin', undefined, sucursal).expect(200);
    return body.find((e: { insumo: { nombre: string } }) => e.insumo.nombre === nombre);
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    if (!process.env.DATABASE_URL) throw new Error('Define TEST_DATABASE_URL');
    const limpiar = await new DataSource({ type: 'postgres', url: process.env.DATABASE_URL }).initialize();
    await limpiar.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await limpiar.destroy();

    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.listen(0);
    db = app.get(DataSource);
    for (const usuario of ['admin', 'mesero1', 'mesero2', 'cocina1', 'cocina2', 'bar1']) {
      const r = await llamar('post', '/auth/login', undefined, { usuario, clave: 'demo1234' }).expect(200);
      tokens[usuario] = r.body.token;
    }
  });

  afterAll(() => app?.close());

  it('las migraciones dejan la base igual que las entidades', async () => {
    const pendientes = await db.driver.createSchemaBuilder().log();
    expect(pendientes.upQueries).toEqual([]);
  });

  describe('permisos', () => {
    it('exige sesión y respeta los roles', async () => {
      await llamar('get', '/pedidos').expect(401);
      for (const ruta of ['/caja', '/inventario', '/compras', '/productos/costos', '/reportes']) {
        await llamar('get', ruta, 'mesero1').expect(403);
      }
      await llamar('patch', `/productos/${ENCEBOLLADO}`, 'mesero1', { precio: 1 }).expect(403);
    });

    it('el personal no puede salirse de su sucursal', async () => {
      const { body } = await pedir().expect(201);
      expect((await llamar('get', '/pedidos', 'mesero2', undefined, 1)).body).toEqual([]);
      await llamar('post', `/pedidos/${body.id}/anular`, 'mesero2', { motivo: 'x' }).expect(409);
      await llamar('post', `/pedidos/${body.id}/anular`, 'mesero1', { motivo: 'prueba' }).expect(200);
    });

    it('el menú público no muestra costos ni recetas', async () => {
      const { body } = await llamar('get', '/menu/001').expect(200);
      expect(Object.keys(body.productos[0]).sort()).toEqual(['categoria', 'nombre', 'pvp']);
    });
  });

  describe('pedidos y cocina', () => {
    it('no duplica un pedido enviado 10 veces al mismo tiempo ni su inventario', async () => {
      const antes = (await existencia('Albacora')).cantidad;
      const clave = randomUUID();
      const rs = await Promise.all(Array.from({ length: 10 }, () => pedir(undefined, clave)));
      expect(new Set(rs.map((r) => r.body.id)).size).toBe(1);
      expect((await llamar('get', '/pedidos', 'mesero1')).body).toHaveLength(1);
      expect((await existencia('Albacora')).cantidad).toBe(antes - 260); // 2 × 110 g con 15 % de merma

      await llamar('post', `/pedidos/${rs[0].body.id}/anular`, 'mesero1', { motivo: 'El cliente se fue' }).expect(200);
      expect((await existencia('Albacora')).cantidad).toBe(antes);
    });

    it('reparte el pedido por estación y cada una ve solo lo suyo', async () => {
      const { body } = await pedir([
        { productoId: ENCEBOLLADO, cantidad: 1 },
        { productoId: LIMONADA, cantidad: 1 },
      ]).expect(201);
      expect(body.comandas.map((c: { estacion: string }) => c.estacion).sort()).toEqual(['bar', 'cocina']);
      const bar = body.comandas.find((c: { estacion: string }) => c.estacion === 'bar');
      await llamar('post', `/comandas/${bar.id}/tomar`, 'cocina1').expect(403);
      await cobrar(body.id, 10000).expect(409);
      await preparar(body.comandas);
      const { body: cobro } = await cobrar(body.id, 1000).expect(200);
      expect(cobro).toEqual({ total: 600, propina: 0, vuelto: 400 });
    });

    it('un plato con opciones cuesta lo que suma la carta', async () => {
      const { body } = await pedir([{ productoId: ENCEBOLLADO, cantidad: 3, modificadores: [1] }]).expect(201);
      expect(body.total).toBe(3 * (450 + 150));
      expect(body.base0 + body.baseIva + body.iva).toBe(body.total);
      await llamar('post', `/pedidos/${body.id}/anular`, 'mesero1', { motivo: 'prueba' }).expect(200);
    });

    it('si dos cocinas toman la misma comanda, solo una lo consigue', async () => {
      const { id, comandas } = (await pedir()).body;
      const ruta = `/comandas/${comandas[0].id}`;
      const intentos = await Promise.all(
        ['cocina1', 'cocina2'].map((u) => llamar('post', `${ruta}/tomar`, u).then((r) => ({ u, status: r.status }))),
      );
      expect(estados(intentos)).toEqual([200, 409]);
      const gana = intentos.find((i) => i.status === 200)!.u;
      const pierde = intentos.find((i) => i.status === 409)!.u;
      await llamar('post', `${ruta}/lista`, pierde).expect(409);
      await llamar('post', `${ruta}/lista`, gana).expect(200);
      await cobrar(id, 900).expect(200);
    });

    it('anular lo que ya se cocina pide PIN y no devuelve ingredientes', async () => {
      const { id, comandas } = (await pedir()).body;
      await llamar('post', `/comandas/${comandas[0].id}/tomar`, 'cocina1').expect(200);
      const antes = (await existencia('Yuca')).cantidad;
      const anular = (pin?: string) => llamar('post', `/pedidos/${id}/anular`, 'mesero1', { motivo: 'Error', pin });
      await anular().expect(403);
      await anular('0000').expect(403);
      await anular(PIN).expect(200);
      expect((await existencia('Yuca')).cantidad).toBe(antes);
    });

    it('rechaza opciones de otro plato, productos agotados y mesas de otra sucursal', async () => {
      await pedir([{ productoId: LIMONADA, cantidad: 1, modificadores: [1] }]).expect(400);
      await llamar('patch', `/productos/${LIMONADA}`, 'admin', { disponible: false }).expect(200);
      await pedir([{ productoId: LIMONADA, cantidad: 1 }]).expect(409);
      await llamar('patch', `/productos/${LIMONADA}`, 'admin', { disponible: true }).expect(200);
      const datos = { clave: randomUUID(), tipo: 'mesa', mesaId: 1, items: [{ productoId: 1, cantidad: 1 }] };
      await llamar('post', '/pedidos', 'mesero2', datos).expect(404);
      await llamar('post', '/pedidos', 'mesero2', { ...datos, tipo: 'llevar' }).expect(400);
    });
  });

  describe('caja', () => {
    it('un pedido se cobra una sola vez aunque lleguen 5 cobros juntos', async () => {
      const { id, total } = await pedidoListo();
      await cobrar(id, total - 1).expect(400);
      const rs = await Promise.all(Array.from({ length: 5 }, () => cobrar(id, total)));
      expect(estados(rs)).toEqual([200, 409, 409, 409, 409]);
    });

    it('combina métodos, propina y un descuento autorizado', async () => {
      const { id, total } = await pedidoListo();
      expect(total).toBe(900);
      const datos = {
        pagos: [{ metodo: 'tarjeta', monto: 500 }, { metodo: 'efectivo', monto: 500 }],
        propina: 90,
        descuento: 10,
      };
      await cobrar(id, 0, datos).expect(403);
      const { body } = await cobrar(id, 0, { ...datos, pin: PIN }).expect(200);
      expect(body).toEqual({ total: 810, propina: 90, vuelto: 100 });
    });

    it('bloquea el PIN después de 5 intentos fallidos', async () => {
      const { id } = await pedidoListo();
      for (let i = 0; i < 5; i++) await cobrar(id, 900, { descuento: 50, pin: '9999' }).expect(403);
      await cobrar(id, 900, { descuento: 50, pin: PIN }).expect(429);
      await llamar('post', '/caja/cerrar', 'admin', { contado: 0 }).expect(409);
      await cobrar(id, 900).expect(200);
    });

    it('la caja, los pagos y el reporte suman lo mismo', async () => {
      const { abierta } = (await llamar('get', '/caja', 'admin')).body;
      const pagado = abierta.ventas.efectivo + abierta.ventas.tarjeta + abierta.ventas.transferencia;
      const { body } = await llamar('get', '/reportes?desde=2020-01-01&hasta=2099-12-31', 'admin').expect(200);
      const { total, propina, base0, baseIva, iva, descuento } = body.resumen;
      expect(total + propina).toBe(pagado);
      expect(base0 + baseIva + iva).toBe(total);
      expect(descuento).toBe(90);
      expect(abierta.esperado).toBe(5000 + abierta.ventas.efectivo);

      const cierre = await llamar('post', '/caja/cerrar', 'admin', { contado: abierta.esperado - 100 }).expect(201);
      expect(cierre.body.diferencia).toBe(-100);
      await pedir().expect(409);
      const abrir = () => llamar('post', '/caja/abrir', 'admin', { inicial: 5000 });
      expect(estados(await Promise.all([abrir(), abrir()]))).toEqual([201, 409]);
    });

    it('un cierre simultáneo con pedidos nuevos nunca deja pedidos fuera de caja', async () => {
      const rs = await Promise.all([
        ...Array.from({ length: 5 }, () => pedir()),
        llamar('post', '/caja/cerrar', 'admin', { contado: 5000 }),
      ]);
      const creados = rs.slice(0, 5).filter((r) => r.status === 201);
      expect(rs[5].status === 201).toBe(creados.length === 0);
      for (const r of creados) await llamar('post', `/pedidos/${r.body.id}/anular`, 'mesero1', { motivo: 'prueba' }).expect(200);
      if (!creados.length) await llamar('post', '/caja/abrir', 'admin', { inicial: 5000 }).expect(201);
    });
  });

  describe('inventario y costos', () => {
    it('20 pedidos simultáneos con ingredientes cruzados descuentan exacto y sin trabarse', async () => {
      const [cebolla, camaron] = [await existencia('Cebolla'), await existencia('Camarón')];
      const rs = await Promise.all(
        Array.from({ length: 20 }, (_, i) => {
          const items = [{ productoId: 2, cantidad: 1 }, { productoId: 3, cantidad: 1 }];
          return pedir(i % 2 ? items : items.reverse());
        }),
      );
      expect(estados(rs)).toEqual(Array(20).fill(201));
      expect((await existencia('Camarón')).cantidad).toBe(camaron.cantidad - 20 * (205 + 228));
      expect((await existencia('Cebolla')).cantidad).toBe(cebolla.cantidad - 20 * (56 + 45));
      await Promise.all(rs.map((r) => llamar('post', `/pedidos/${r.body.id}/anular`, 'mesero1', { motivo: 'prueba' })));
      expect((await existencia('Camarón')).cantidad).toBe(camaron.cantidad);
    });

    it('una compra sube la existencia, promedia el costo y no se registra dos veces', async () => {
      const { insumoId, cantidad, costo } = await existencia('Arroz');
      const compra = {
        proveedorId: 1, numero: '001-001-000000123', pagada: false,
        items: [{ insumoId, cantidad: 2, contenido: 45000, total: 13500 }],
      };
      const rs = await Promise.all([1, 2].map(() => llamar('post', '/compras', 'admin', compra)));
      expect(estados(rs)).toEqual([201, 409]);

      const despues = await existencia('Arroz');
      expect(despues.cantidad).toBe(cantidad + 90000);
      expect(despues.costo).toBeCloseTo((cantidad * costo + 13500) / (cantidad + 90000), 5);

      const { id } = rs.find((r) => r.status === 201)!.body;
      await llamar('post', `/compras/${id}/pagar`, 'admin').expect(200);
      await llamar('post', `/compras/${id}/pagar`, 'admin').expect(409);
    });

    it('un traslado no crea ni pierde mercadería, aunque vaya en los dos sentidos a la vez', async () => {
      const { insumoId } = await existencia('Queso');
      const total = async () => (await existencia('Queso', 1)).cantidad + (await existencia('Queso', 2)).cantidad;
      const antes = await total();
      const mover = (de: number, a: number) =>
        llamar('post', '/inventario/traslado', 'admin', { insumoId, cantidad: 100, destinoId: a }, de);
      const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? mover(1, 2) : mover(2, 1))));
      expect(estados(rs)).toEqual(Array(10).fill(200));
      expect(await total()).toBe(antes);
      await llamar('post', '/inventario/traslado', 'admin', { insumoId, cantidad: 999999, destinoId: 2 }).expect(409);
    });

    it('el conteo físico corrige la existencia y muestra la diferencia', async () => {
      const { insumoId, cantidad } = await existencia('Limón');
      const { body } = await llamar('post', '/inventario/conteo', 'admin', { insumoId, contado: cantidad - 7 }).expect(200);
      expect(body.diferencia).toBe(-7);
      expect((await existencia('Limón')).cantidad).toBe(cantidad - 7);
    });

    it('la existencia siempre es la suma de sus movimientos', async () => {
      const filas = await db.query(
        `SELECT e."insumoId", e.cantidad - coalesce(sum(m.cantidad), 0)::int AS inicial
         FROM existencias e LEFT JOIN movimientos m USING ("sucursalId", "insumoId")
         WHERE e."sucursalId" = 1 GROUP BY e.id ORDER BY 1`,
      );
      expect(filas.map((f: { inicial: number }) => f.inicial)).toEqual([12000, 8000, 15000, 9000, 90, 1800, 25000, 160, 60, 10000, 6000]);
    });

    it('avisa cuando un plato deja poco margen', async () => {
      const costo = async () =>
        (await llamar('get', '/productos/costos', 'admin')).body.find((p: { id: number }) => p.id === LIMONADA);
      expect((await costo()).alerta).toBe(false);
      await llamar('patch', `/productos/${LIMONADA}`, 'admin', { precio: 50 }).expect(200);
      expect((await costo()).alerta).toBe(true);
    });
  });

  it('frena los intentos repetidos de adivinar la clave', async () => {
    let ultimo = 0;
    for (let i = 0; i < 12; i++) {
      ultimo = (await llamar('post', '/auth/login', undefined, { usuario: 'admin', clave: 'mala' })).status;
    }
    expect(ultimo).toBe(429);
  });
});
