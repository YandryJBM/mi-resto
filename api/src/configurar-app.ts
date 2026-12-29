import { ValidationPipe, type INestApplication } from '@nestjs/common';

/** Configuración compartida entre la app real y las pruebas e2e. */
export function configurarApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  // whitelist elimina del body cualquier campo que no esté en el DTO.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
}
