// .env 파일을 NestJS 부트스트랩 전에 로드한다.
// prisma.config.ts는 prisma CLI 전용이므로 런타임에는 별도 로드가 필요.
import 'dotenv/config';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: [
      'http://localhost:3100',
      /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:3100$/,
      /^http:\/\/127\.0\.0\.1:3100$/,
    ],
    credentials: true,
  });
  await app.listen(4000);
  console.log('API server running on http://localhost:4000');
}
bootstrap();
