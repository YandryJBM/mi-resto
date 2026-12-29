import { Controller, Get, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';
import { DataSource } from 'typeorm';
import { Roles } from '../auth/auth.guard.js';
import { ZONA_HORARIA } from '../base-de-datos.js';

export class RangoDto {
  @ApiProperty({ example: '2026-12-01' })
  @IsDateString({ strict: true })
  desde: string;

  @ApiProperty({ example: '2026-12-31', description: 'Incluido' })
  @IsDateString({ strict: true })
  hasta: string;

  @ApiProperty({ required: false, description: 'Sin ella suma todas las sucursales' })
  @IsOptional()
  @Matches(/^\d+$/)
  sucursalId?: string;
}

/** SUM() llega como texto desde PostgreSQL; ::int lo devuelve como número. */
@ApiBearerAuth()
@Roles('admin')
@Controller('reportes')
export class ReportesController {
  constructor(private readonly db: DataSource) {}

  @Get()
  async reporte(@Query() { desde, hasta, sucursalId }: RangoDto) {
    const dia = `("cobradoEn" AT TIME ZONE '${ZONA_HORARIA}')::date`;
    const valores = [desde, hasta, sucursalId ?? null];
    const donde = `p.estado = 'pagado' AND ${dia} BETWEEN $1 AND $2 AND ($3::int IS NULL OR p."sucursalId" = $3::int)`;
    const items = `FROM pedidos p JOIN comandas c ON c."pedidoId" = p.id JOIN pedido_items i ON i."comandaId" = c.id WHERE ${donde}`;

    const [resumen, costo, dias, sucursales, meseros, metodos, platos, preparacion] = await Promise.all([
      this.db.query(
        `SELECT count(*)::int AS pedidos, coalesce(sum(p.total), 0)::int AS total,
                coalesce(sum(p.base0), 0)::int AS base0, coalesce(sum(p."baseIva"), 0)::int AS "baseIva",
                coalesce(sum(p.iva), 0)::int AS iva, coalesce(sum(p.descuento), 0)::int AS descuento,
                coalesce(sum(p.propina), 0)::int AS propina
         FROM pedidos p WHERE ${donde}`, valores),
      this.db.query(`SELECT coalesce(sum(i.costo * i.cantidad), 0)::int AS costo ${items}`, valores),
      this.db.query(
        `SELECT to_char(${dia}, 'YYYY-MM-DD') AS dia, count(*)::int AS pedidos, sum(p.base0)::int AS base0,
                sum(p."baseIva")::int AS "baseIva", sum(p.iva)::int AS iva, sum(p.total)::int AS total
         FROM pedidos p WHERE ${donde} GROUP BY 1 ORDER BY 1`, valores),
      this.db.query(
        `SELECT s.nombre, count(*)::int AS pedidos, sum(p.total)::int AS total
         FROM pedidos p JOIN sucursales s ON s.id = p."sucursalId" WHERE ${donde} GROUP BY s.id ORDER BY total DESC`, valores),
      this.db.query(
        `SELECT p.mesero AS nombre, count(*)::int AS pedidos, sum(p.total)::int AS total, sum(p.propina)::int AS propina
         FROM pedidos p WHERE ${donde} GROUP BY p.mesero ORDER BY total DESC`, valores),
      this.db.query(
        `SELECT g.metodo AS nombre, sum(g.monto)::int AS total
         FROM pagos g JOIN pedidos p ON p.id = g."pedidoId" WHERE ${donde} GROUP BY g.metodo ORDER BY total DESC`, valores),
      this.db.query(
        `SELECT i.nombre, sum(i.cantidad)::int AS cantidad, sum(i.precio * i.cantidad)::int AS venta,
                sum((i.precio - i.costo) * i.cantidad)::int AS ganancia
         ${items} GROUP BY i.nombre ORDER BY cantidad DESC, venta DESC LIMIT 10`, valores),
      this.db.query(
        `SELECT c.estacion AS nombre, round(avg(extract(epoch FROM c."listaEn" - p."creadoEn")) / 60)::int AS minutos
         FROM pedidos p JOIN comandas c ON c."pedidoId" = p.id WHERE ${donde} GROUP BY c.estacion ORDER BY 1`, valores),
    ]);
    return { resumen: { ...resumen[0], ...costo[0] }, dias, sucursales, meseros, metodos, platos, preparacion };
  }
}

@Module({ controllers: [ReportesController] })
export class ReportesModule {}
