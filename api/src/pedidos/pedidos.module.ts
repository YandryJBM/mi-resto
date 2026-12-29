import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CajaModule } from '../caja/caja.module.js';
import { ItemPedido, Pedido } from './pedido.entity.js';
import { PedidosController } from './pedidos.controller.js';
import { PedidosService } from './pedidos.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Pedido, ItemPedido]), CajaModule],
  controllers: [PedidosController],
  providers: [PedidosService],
})
export class PedidosModule {}
