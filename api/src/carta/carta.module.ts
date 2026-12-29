import { Module } from '@nestjs/common';
import { CartaController, MenuController } from './carta.controller.js';

@Module({ controllers: [CartaController, MenuController] })
export class CartaModule {}
