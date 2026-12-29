import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inicial1798505050284 implements MigrationInterface {
  name = 'Inicial1798505050284';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "sucursales" ("id" SERIAL NOT NULL, "codigo" character varying(3) NOT NULL, "nombre" character varying NOT NULL, "modo" character varying NOT NULL DEFAULT 'mixto', CONSTRAINT "UQ_747f3e15cba02b255060a652043" UNIQUE ("codigo"), CONSTRAINT "PK_c2232960c9e458db5b18d35eeba" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "mesas" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "numero" integer NOT NULL, "puestos" integer NOT NULL, CONSTRAINT "UQ_f2440754097eaa13b78204e93a1" UNIQUE ("sucursalId", "numero"), CONSTRAINT "PK_ccff054bd3dad6539869d03350c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" SERIAL NOT NULL, "usuario" character varying NOT NULL, "claveHash" character varying NOT NULL, "rol" character varying NOT NULL, "sucursalId" integer, "estacion" character varying, "pinHash" character varying, CONSTRAINT "UQ_0790a401b9d234fa921e9aa1777" UNIQUE ("usuario"), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "bitacora" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "usuario" character varying NOT NULL, "accion" character varying NOT NULL, "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e08eb7c81388757d9e53d62246e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "pedidos" ("id" SERIAL NOT NULL, "clave" uuid NOT NULL, "sucursalId" integer NOT NULL, "tipo" character varying NOT NULL, "cliente" character varying NOT NULL DEFAULT '', "estado" character varying NOT NULL DEFAULT 'abierto', "mesero" character varying NOT NULL, "base0" integer NOT NULL, "baseIva" integer NOT NULL, "iva" integer NOT NULL, "total" integer NOT NULL, "descuento" integer NOT NULL DEFAULT '0', "propina" integer NOT NULL DEFAULT '0', "motivoAnulacion" character varying NOT NULL DEFAULT '', "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "cobradoEn" TIMESTAMP WITH TIME ZONE, "mesaId" integer, CONSTRAINT "UQ_057cbcf1b2d747a473ab06aff50" UNIQUE ("clave"), CONSTRAINT "PK_ebb5680ed29a24efdc586846725" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_552ffc1584b371775a3cf6f2b3" ON "pedidos"  ("sucursalId", "estado") `);
    await queryRunner.query(
      `CREATE TABLE "comandas" ("id" SERIAL NOT NULL, "pedidoId" integer NOT NULL, "estacion" character varying NOT NULL, "estado" character varying NOT NULL DEFAULT 'pendiente', "cocinero" character varying, "listaEn" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_57b1c737f200923f8847d438029" UNIQUE ("pedidoId", "estacion"), CONSTRAINT "PK_f2a79c4679e1b8f6342d758f964" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "pedido_items" ("id" SERIAL NOT NULL, "productoId" integer NOT NULL, "nombre" character varying NOT NULL, "extras" character varying NOT NULL DEFAULT '', "nota" character varying NOT NULL DEFAULT '', "cantidad" integer NOT NULL, "precio" integer NOT NULL, "pvp" integer NOT NULL, "iva" integer NOT NULL, "costo" integer NOT NULL, "comandaId" integer NOT NULL, CONSTRAINT "PK_f8fa1d930ff13073bc34571ba9d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "cajas" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "abierta" boolean NOT NULL DEFAULT true, "abiertaPor" character varying NOT NULL, "abiertaEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "inicial" integer NOT NULL, "esperado" integer, "contado" integer, "cerradaEn" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_92b27e5f4ab36a544f37bf45e09" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "una_caja_abierta_por_sucursal" ON "cajas"  ("sucursalId") WHERE abierta`);
    await queryRunner.query(
      `CREATE TABLE "pagos" ("id" SERIAL NOT NULL, "metodo" character varying NOT NULL, "monto" integer NOT NULL, "cobradoPor" character varying NOT NULL, "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "pedidoId" integer NOT NULL, "cajaId" integer NOT NULL, CONSTRAINT "PK_37321ca70a2ed50885dc205beb2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "insumos" ("id" SERIAL NOT NULL, "nombre" character varying NOT NULL, "unidad" character varying NOT NULL, CONSTRAINT "UQ_0d28ae68a8f742beb176aa51ae0" UNIQUE ("nombre"), CONSTRAINT "PK_b4e1b727a7b140e698e3a3dc7af" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "existencias" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "insumoId" integer NOT NULL, "cantidad" integer NOT NULL DEFAULT '0', "costo" numeric(14,6) NOT NULL DEFAULT '0', "minimo" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_216ed57b031bd9247e898bc16bc" UNIQUE ("sucursalId", "insumoId"), CONSTRAINT "PK_fb68f342dbc431adccba3b6100a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "movimientos" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "insumoId" integer NOT NULL, "tipo" character varying NOT NULL, "cantidad" integer NOT NULL, "costo" numeric(14,6) NOT NULL, "detalle" character varying NOT NULL DEFAULT '', "usuario" character varying NOT NULL, "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_519702aa97def3e7c1b6cc5e2f9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "proveedores" ("id" SERIAL NOT NULL, "nombre" character varying NOT NULL, "ruc" character varying NOT NULL DEFAULT '', CONSTRAINT "UQ_2e65e98d5d91c6cab3abdcf7c27" UNIQUE ("nombre"), CONSTRAINT "PK_1dcf121f19f362fb1b4c0a493a9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "compras" ("id" SERIAL NOT NULL, "sucursalId" integer NOT NULL, "proveedorId" integer NOT NULL, "numero" character varying NOT NULL, "total" integer NOT NULL, "pagada" boolean NOT NULL, "usuario" character varying NOT NULL, "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_c521e3441cf65f99873c56271ca" UNIQUE ("proveedorId", "numero"), CONSTRAINT "PK_63037d5249eefe140e3587ff6f2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "compra_items" ("id" SERIAL NOT NULL, "insumoId" integer NOT NULL, "cantidad" integer NOT NULL, "total" integer NOT NULL, "compraId" integer NOT NULL, CONSTRAINT "PK_401619ea7effb75f64373a3eb35" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "productos" ("id" SERIAL NOT NULL, "nombre" character varying NOT NULL, "categoria" character varying NOT NULL, "precio" integer NOT NULL, "iva" integer NOT NULL DEFAULT '15', "estacion" character varying NOT NULL DEFAULT 'cocina', "disponible" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_04f604609a0949a7f3b43400766" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "modificadores" ("id" SERIAL NOT NULL, "productoId" integer NOT NULL, "nombre" character varying NOT NULL, "precio" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_3b37cb608e55714f708a71b23f2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "recetas" ("id" SERIAL NOT NULL, "productoId" integer NOT NULL, "insumoId" integer NOT NULL, "cantidad" integer NOT NULL, "merma" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_1219ea5f5bcb10c1ed11cdf3e2a" UNIQUE ("productoId", "insumoId"), CONSTRAINT "PK_a6aab8454e63427220402884c73" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "mesas" ADD CONSTRAINT "FK_9234125613e491295abc812581e" FOREIGN KEY ("sucursalId") REFERENCES "sucursales"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "FK_5a3c397599fbf0c74f08a2863ff" FOREIGN KEY ("sucursalId") REFERENCES "sucursales"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD CONSTRAINT "FK_aaa493727d8b3723eee84b39e5b" FOREIGN KEY ("sucursalId") REFERENCES "sucursales"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD CONSTRAINT "FK_32399434d33b473fd521a8a522b" FOREIGN KEY ("mesaId") REFERENCES "mesas"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "comandas" ADD CONSTRAINT "FK_ac9dded816b85bed3be08b14903" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido_items" ADD CONSTRAINT "FK_26ab31e701561a5f3ab805e914d" FOREIGN KEY ("comandaId") REFERENCES "comandas"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pagos" ADD CONSTRAINT "FK_d1513a401feff80352ea6e6f624" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pagos" ADD CONSTRAINT "FK_1953472519cf71dd624e128bc04" FOREIGN KEY ("cajaId") REFERENCES "cajas"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "existencias" ADD CONSTRAINT "FK_4b84eb4a974636236e4733465fd" FOREIGN KEY ("sucursalId") REFERENCES "sucursales"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "existencias" ADD CONSTRAINT "FK_c13604ee2bcdc5b5b8efd940065" FOREIGN KEY ("insumoId") REFERENCES "insumos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimientos" ADD CONSTRAINT "FK_048289319b0cc4e1faf65237c2e" FOREIGN KEY ("insumoId") REFERENCES "insumos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "compras" ADD CONSTRAINT "FK_ccbc87d4d0703f780e5f55f1f04" FOREIGN KEY ("proveedorId") REFERENCES "proveedores"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "compra_items" ADD CONSTRAINT "FK_a026684ce289c98e2df703fe2b9" FOREIGN KEY ("compraId") REFERENCES "compras"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "compra_items" ADD CONSTRAINT "FK_314751a9b91bda878e5e75eb4d1" FOREIGN KEY ("insumoId") REFERENCES "insumos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "modificadores" ADD CONSTRAINT "FK_88df6244d055e5fb57077e13787" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recetas" ADD CONSTRAINT "FK_3dbceb7f043fa620b9917ccd72a" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recetas" ADD CONSTRAINT "FK_fddb5b26633c908a273a579d5d6" FOREIGN KEY ("insumoId") REFERENCES "insumos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "recetas" DROP CONSTRAINT "FK_fddb5b26633c908a273a579d5d6"`);
    await queryRunner.query(`ALTER TABLE "recetas" DROP CONSTRAINT "FK_3dbceb7f043fa620b9917ccd72a"`);
    await queryRunner.query(`ALTER TABLE "modificadores" DROP CONSTRAINT "FK_88df6244d055e5fb57077e13787"`);
    await queryRunner.query(`ALTER TABLE "compra_items" DROP CONSTRAINT "FK_314751a9b91bda878e5e75eb4d1"`);
    await queryRunner.query(`ALTER TABLE "compra_items" DROP CONSTRAINT "FK_a026684ce289c98e2df703fe2b9"`);
    await queryRunner.query(`ALTER TABLE "compras" DROP CONSTRAINT "FK_ccbc87d4d0703f780e5f55f1f04"`);
    await queryRunner.query(`ALTER TABLE "movimientos" DROP CONSTRAINT "FK_048289319b0cc4e1faf65237c2e"`);
    await queryRunner.query(`ALTER TABLE "existencias" DROP CONSTRAINT "FK_c13604ee2bcdc5b5b8efd940065"`);
    await queryRunner.query(`ALTER TABLE "existencias" DROP CONSTRAINT "FK_4b84eb4a974636236e4733465fd"`);
    await queryRunner.query(`ALTER TABLE "pagos" DROP CONSTRAINT "FK_1953472519cf71dd624e128bc04"`);
    await queryRunner.query(`ALTER TABLE "pagos" DROP CONSTRAINT "FK_d1513a401feff80352ea6e6f624"`);
    await queryRunner.query(`ALTER TABLE "pedido_items" DROP CONSTRAINT "FK_26ab31e701561a5f3ab805e914d"`);
    await queryRunner.query(`ALTER TABLE "comandas" DROP CONSTRAINT "FK_ac9dded816b85bed3be08b14903"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP CONSTRAINT "FK_32399434d33b473fd521a8a522b"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP CONSTRAINT "FK_aaa493727d8b3723eee84b39e5b"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP CONSTRAINT "FK_5a3c397599fbf0c74f08a2863ff"`);
    await queryRunner.query(`ALTER TABLE "mesas" DROP CONSTRAINT "FK_9234125613e491295abc812581e"`);
    await queryRunner.query(`DROP TABLE "recetas"`);
    await queryRunner.query(`DROP TABLE "modificadores"`);
    await queryRunner.query(`DROP TABLE "productos"`);
    await queryRunner.query(`DROP TABLE "compra_items"`);
    await queryRunner.query(`DROP TABLE "compras"`);
    await queryRunner.query(`DROP TABLE "proveedores"`);
    await queryRunner.query(`DROP TABLE "movimientos"`);
    await queryRunner.query(`DROP TABLE "existencias"`);
    await queryRunner.query(`DROP TABLE "insumos"`);
    await queryRunner.query(`DROP TABLE "pagos"`);
    await queryRunner.query(`DROP INDEX "public"."una_caja_abierta_por_sucursal"`);
    await queryRunner.query(`DROP TABLE "cajas"`);
    await queryRunner.query(`DROP TABLE "pedido_items"`);
    await queryRunner.query(`DROP TABLE "comandas"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_552ffc1584b371775a3cf6f2b3"`);
    await queryRunner.query(`DROP TABLE "pedidos"`);
    await queryRunner.query(`DROP TABLE "bitacora"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
    await queryRunner.query(`DROP TABLE "mesas"`);
    await queryRunner.query(`DROP TABLE "sucursales"`);
  }
}
