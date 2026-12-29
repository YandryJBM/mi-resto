import { Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../auth/auth.guard.js';
import { CrearProductoDto, EditarProductoDto } from './producto.dto.js';
import { Producto } from './producto.entity.js';

@ApiBearerAuth()
@Controller('productos')
export class ProductosController {
  constructor(@InjectRepository(Producto) private readonly productos: Repository<Producto>) {}

  @Get()
  listar() {
    return this.productos.find({ order: { categoria: 'ASC', nombre: 'ASC' } });
  }

  @Roles('admin')
  @Post()
  crear(@Body() datos: CrearProductoDto) {
    return this.productos.save(this.productos.create(datos));
  }

  @Roles('admin')
  @Patch(':id')
  async editar(@Param('id', ParseIntPipe) id: number, @Body() datos: EditarProductoDto) {
    const producto = await this.productos.findOneBy({ id });
    if (!producto) throw new NotFoundException('El producto no existe');
    return this.productos.save(this.productos.merge(producto, datos));
  }
}
