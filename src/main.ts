import { config } from 'dotenv';
config();

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { v2 as cloudinary } from 'cloudinary';
import helmet from 'helmet';
import type { IncomingMessage } from 'node:http';
import type { ServerOptions } from 'socket.io';
import { AppModule } from './app.module';
import { allowedOrigins } from './config';

class OriginCheckedSocketAdapter extends IoAdapter {
  constructor(
    app: NestExpressApplication,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(
    port: number,
    options?: Partial<ServerOptions>,
  ) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins },
      allowRequest: (
        request: IncomingMessage,
        callback: (error: string | null, allowed: boolean) => void,
      ) => {
        const origin = request.headers.origin;
        callback(null, !origin || this.origins.includes(origin));
      },
    } as ServerOptions);
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);
  const origins = allowedOrigins(
    configService.getOrThrow<string>('CORS_ORIGINS'),
  );

  // Cloudinary
  cloudinary.config({
    cloud_name: configService.getOrThrow<string>('CLOUDINARY_CLOUD_NAME'),
    api_key: configService.getOrThrow<string>('CLOUDINARY_API_KEY'),
    api_secret: configService.getOrThrow<string>('CLOUDINARY_API_SECRET'),
    secure: true,
  });

  app.set('trust proxy', 1);
  app.use(helmet());
  app.enableCors({ origin: origins });

  app.useWebSocketAdapter(
    new OriginCheckedSocketAdapter(app, origins),
  );

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger Configuration
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Mouneh API')
    .setDescription(
      'REST API documentation for the frontend team. Use the Authorize button and paste the access token returned by POST /api/auth/login.',
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description:
        'Paste the accessToken only (without the "Bearer " prefix).',
    })
    .build();

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    swaggerConfig,
  );

  SwaggerModule.setup('api/docs', app, swaggerDocument, {
    jsonDocumentUrl: 'api/docs-json',
    swaggerOptions: { persistAuthorization: true },
  });

  // Start Server
  await app.listen(
    configService.getOrThrow<number>('PORT'),
    '0.0.0.0',
  );
}

void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.name : 'Unknown error';

  process.stderr.write(
    `Mouneh API could not start (${message}).\n`,
  );

  process.exit(1);
});