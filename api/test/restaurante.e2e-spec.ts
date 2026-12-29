import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';

/** Necesita PostgreSQL. Borra y vuelve a crear la base de TEST_DATABASE_URL. */
describe('Mi Resto (e2e)', () => {
  let app: INestApplication;
  const tokens: Record<string, string> = {};

  const llamar = (metodo: 'get' | 'post' | 'patch', ruta: string, usuario?: string, datos?: object) => {
    const r = request(app.getHttpServer())[metodo](`/api${ruta}`);
    if (usuario) r.set('Authorization', `Bearer ${tokens[usuario]}`);
    return r.send(datos);
  };
  const pedir = (clave = randomUUID()) =>
    llamar('post', '/pedidos', 'mesero1', { clave, mesaId: 1, items: [{ productoId: 1, cantidad: 2 }] });
  const estados = (respuestas: { status: number }[]) => respuestas.map((r) => r.status).sort();
  const pedidoListo = async () => {
    const { body } = await pedir().expect(201);
    await llamar('post', `/pedidos/${body.id}/tomar`, 'cocina1').expect(200);
    await llamar('post', `/pedidos/${body.id}/listo`, 'cocina1').expect(200);
    return body as { id: number; total: number };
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
    for (const usuario of ['admin', 'mesero1', 'cocina1', 'cocina2']) {
      const r = await llamar('post', '/auth/login', undefined, { usuario, clave: 'demo1234' }).expect(200);
      tokens[usuario] = r.body.token;
    }
  });

  afterAll(() => app?.close());

  it('exige sesión y respeta los roles', async () => {
    await llamar('get', '/pedidos').expect(401);
    await llamar('get', '/caja', 'mesero1').expect(403);
    await llamar('patch', '/productos/1', 'mesero1', { disponible: false }).expect(403);
    const { body } = await pedir().expect(201);
    await llamar('post', `/pedidos/${body.id}/tomar`, 'mesero1').expect(403);
    await llamar('post', `/pedidos/${body.id}/cancelar`, 'mesero1').expect(200);
  });

  it('no duplica un pedido enviado 10 veces al mismo tiempo', async () => {
    const clave = randomUUID();
    const respuestas = await Promise.all(Array.from({ length: 10 }, () => pedir(clave)));
    expect(new Set(respuestas.map((r) => r.body.id)).size).toBe(1);
    const abiertos = (await llamar('get', '/pedidos', 'mesero1')).body;
    expect(abiertos).toHaveLength(1);
    await llamar('post', `/pedidos/${abiertos[0].id}/cancelar`, 'mesero1').expect(200);
  });

  it('si dos cocinas toman el mismo pedido, solo una lo consigue', async () => {
    const { id } = (await pedir()).body;
    const intentos = await Promise.all(
      ['cocina1', 'cocina2'].map((u) => llamar('post', `/pedidos/${id}/tomar`, u).then((r) => ({ u, status: r.status }))),
    );
    expect(estados(intentos)).toEqual([200, 409]);

    const gana = intentos.find((i) => i.status === 200)!.u;
    const pierde = intentos.find((i) => i.status === 409)!.u;
    await llamar('post', `/pedidos/${id}/listo`, pierde).expect(409);
    await llamar('post', `/pedidos/${id}/cancelar`, 'mesero1').expect(409);
    await llamar('post', `/pedidos/${id}/listo`, gana).expect(200);
    await llamar('post', `/pedidos/${id}/cobrar`, 'mesero1', { metodo: 'tarjeta' }).expect(200);
  });

  it('un pedido se cobra una sola vez y calcula el vuelto', async () => {
    const { id, total } = await pedidoListo();
    await llamar('post', `/pedidos/${id}/cobrar`, 'mesero1', { metodo: 'efectivo', recibido: total - 1 }).expect(400);
    const cobros = await Promise.all(
      Array.from({ length: 5 }, () =>
        llamar('post', `/pedidos/${id}/cobrar`, 'mesero1', { metodo: 'efectivo', recibido: total + 100 }),
      ),
    );
    expect(estados(cobros)).toEqual([200, 409, 409, 409, 409]);
    expect(cobros.find((r) => r.status === 200)!.body.vuelto).toBe(100);
  });

  it('solo permite una caja abierta y no cierra con pedidos sin cobrar', async () => {
    await llamar('post', '/caja/abrir', 'admin', { inicial: 0 }).expect(409);
    const { id } = await pedidoListo();
    await llamar('post', '/caja/cerrar', 'admin', { contado: 0 }).expect(409);
    await llamar('post', `/pedidos/${id}/cobrar`, 'mesero1', { metodo: 'efectivo' }).expect(200);
  });

  it('la caja cuadra con los pagos y no admite pedidos una vez cerrada', async () => {
    const { abierta } = (await llamar('get', '/caja', 'admin')).body;
    expect(abierta.ventas).toEqual({ efectivo: 1800, tarjeta: 900, transferencia: 0 });
    expect(abierta.esperado).toBe(5000 + 1800);

    const cierre = await llamar('post', '/caja/cerrar', 'admin', { contado: 6700 }).expect(201);
    expect(cierre.body.diferencia).toBe(-100);
    await pedir().expect(409);
    await llamar('post', '/caja/abrir', 'admin', { inicial: 5000 }).expect(201);
  });

  it('un cierre simultáneo con pedidos nuevos nunca deja pedidos fuera de caja', async () => {
    const respuestas = await Promise.all([
      ...Array.from({ length: 5 }, () => pedir()),
      llamar('post', '/caja/cerrar', 'admin', { contado: 5000 }),
    ]);
    const creados = respuestas.slice(0, 5).filter((r) => r.status === 201).length;
    const cerro = respuestas[5].status === 201;
    expect(cerro).toBe(creados === 0);
  });

  it('frena los intentos repetidos de adivinar la clave', async () => {
    const intentos = [];
    for (let i = 0; i < 12; i++) {
      intentos.push(await llamar('post', '/auth/login', undefined, { usuario: 'admin', clave: 'mala' }));
    }
    expect(intentos.at(-1)!.status).toBe(429);
  });
});
