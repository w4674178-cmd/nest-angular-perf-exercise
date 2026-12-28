import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.enableCors();
  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen(port);
  console.log(`catalog backend listening on http://localhost:${port}`);
}
bootstrap();
