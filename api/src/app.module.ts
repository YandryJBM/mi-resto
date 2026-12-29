import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { opcionesBaseDeDatos } from './base-de-datos.js';
import { CajaModule } from './caja/caja.module.js';
import { DemoModule } from './demo.module.js';
import { MesasModule } from './mesas/mesas.module.js';
import { PedidosModule } from './pedidos/pedidos.module.js';
import { ProductosModule } from './productos/productos.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDeDatos }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    AuthModule,
    ProductosModule,
    MesasModule,
    CajaModule,
    PedidosModule,
    DemoModule,
  ],
})
export class AppModule {}
