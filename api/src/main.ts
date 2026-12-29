import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use(helmet());
app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:4200' });
configurarApp(app);

const docs = new DocumentBuilder()
  .setTitle('Mi Resto API')
  .setDescription('Pedidos, cocina y caja para restaurantes')
  .setVersion('1.0')
  .addBearerAuth()
  .build();
SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs));

await app.listen(process.env.PORT ?? 3000);
