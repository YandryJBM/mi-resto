import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Publico, Roles } from '../auth/auth.guard.js';
import { UsuarioActual, type Sesion } from '../auth/usuario-actual.js';
import { conIva } from '../dinero.js';
import { Existencia } from '../inventario/inventario.entity.js';
import { Sucursal } from '../sucursales/sucursal.entity.js';
import { CrearModificadorDto, CrearProductoDto, EditarProductoDto, GuardarRecetaDto } from './carta.dto.js';
import { Modificador, Producto, RecetaItem } from './carta.entity.js';
import { analizarCosto } from './costos.js';

const ORDEN = { categoria: 'ASC', nombre: 'ASC' } as const;

@ApiBearerAuth()
@Controller('productos')
export class CartaController {
  constructor(private readonly db: DataSource) {}

  @Get()
  async listar() {
    const productos = await this.db.manager.find(Producto, { relations: { modificadores: true }, order: ORDEN });
    return productos.map((p) => ({ ...p, pvp: conIva(p.precio, p.iva) }));
  }

  /** Costo de cada plato con los precios de compra de esta sucursal. */
  @Roles('admin')
  @Get('costos')
  async costos(@UsuarioActual() { sucursalId }: Sesion) {
    const [productos, existencias] = await Promise.all([
      this.db.manager.find(Producto, { relations: { receta: { insumo: true } }, order: ORDEN }),
      this.db.manager.findBy(Existencia, { sucursalId }),
    ]);
    const costo = new Map(existencias.map((e) => [e.insumoId, e.costo]));
    return productos.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: p.precio,
      receta: p.receta.map(({ insumo, cantidad, merma }) => ({ insumo, cantidad, merma })),
      ...analizarCosto(p.precio, p.receta.map((r) => ({ ...r, costo: costo.get(r.insumoId) ?? 0 }))),
    }));
  }

  @Roles('admin')
  @Post()
  crear(@Body() datos: CrearProductoDto) {
    return this.db.manager.save(this.db.manager.create(Producto, datos));
  }

  @Roles('admin')
  @Patch(':id')
  async editar(@Param('id', ParseIntPipe) id: number, @Body() datos: EditarProductoDto) {
    const producto = await this.buscar(id);
    return this.db.manager.save(this.db.manager.merge(Producto, producto, datos));
  }

  /** Reemplaza la receta completa. */
  @Roles('admin')
  @Put(':id/receta')
  async receta(@Param('id', ParseIntPipe) productoId: number, @Body() { items }: GuardarRecetaDto) {
    await this.buscar(productoId);
    if (new Set(items.map((i) => i.insumoId)).size !== items.length) {
      throw new BadRequestException('Hay un insumo repetido en la receta');
    }
    await this.db.transaction(async (tx) => {
      await tx.delete(RecetaItem, { productoId });
      await tx.insert(RecetaItem, items.map((i) => ({ ...i, productoId })));
    });
    return { items };
  }

  @Roles('admin')
  @Post(':id/modificadores')
  async agregarModificador(@Param('id', ParseIntPipe) productoId: number, @Body() datos: CrearModificadorDto) {
    await this.buscar(productoId);
    return this.db.manager.save(this.db.manager.create(Modificador, { ...datos, productoId }));
  }

  @Roles('admin')
  @Delete('modificadores/:id')
  async quitarModificador(@Param('id', ParseIntPipe) id: number) {
    await this.db.manager.delete(Modificador, { id });
  }

  private async buscar(id: number) {
    const producto = await this.db.manager.findOneBy(Producto, { id });
    if (!producto) throw new NotFoundException('El producto no existe');
    return producto;
  }
}

/** Lo que ve un cliente al escanear el QR. Sin sesión y sin datos internos. */
@Controller('menu')
export class MenuController {
  constructor(private readonly db: DataSource) {}

  @Publico()
  @Get(':codigo')
  async menu(@Param('codigo') codigo: string) {
    const sucursal = await this.db.manager.findOneBy(Sucursal, { codigo });
    if (!sucursal) throw new NotFoundException('Este local no existe');
    const productos = await this.db.manager.find(Producto, { where: { disponible: true }, order: ORDEN });
    return {
      local: sucursal.nombre,
      productos: productos.map((p) => ({ nombre: p.nombre, categoria: p.categoria, pvp: conIva(p.precio, p.iva) })),
    };
  }
}
