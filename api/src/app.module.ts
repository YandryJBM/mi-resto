import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { opcionesBaseDeDatos } from './base-de-datos.js';
import { CajaModule } from './caja/caja.module.js';
import { CartaModule } from './carta/carta.module.js';
import { DemoModule } from './demo.module.js';
import { InventarioModule } from './inventario/inventario.module.js';
import { PedidosModule } from './pedidos/pedidos.module.js';
import { ReportesModule } from './reportes/reportes.module.js';
import { SucursalesModule } from './sucursales/sucursales.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDeDatos }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    AuthModule,
    SucursalesModule,
    CartaModule,
    InventarioModule,
    CajaModule,
    PedidosModule,
    ReportesModule,
    DemoModule,
  ],
})
export class AppModule {}
