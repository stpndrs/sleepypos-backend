import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, transform: true,
      exceptionFactory: (errors) => {
        const formattedErrors = errors.reduce<Record<string, string[]>>(
          (acc, error) => {
            acc[error.property] = Object.values(error.constraints || {});
            return acc;
          },
          {},
        );

        return new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          errors: formattedErrors, // atau ganti key ini menjadi 'message' jika diinginkan
        });
      },
    }),
  );
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
