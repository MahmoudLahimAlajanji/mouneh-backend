import { config } from 'dotenv';
config();
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import helmet from 'helmet';
import { mkdir } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { resolve } from 'node:path';
import type { ServerOptions } from 'socket.io';
import { AppModule } from './app.module';
import { allowedOrigins } from './config';

class OriginCheckedSocketAdapter extends IoAdapter {
  constructor(app: NestExpressApplication, private readonly origins: string[]) {
    super(app);
  }

  override createIOServer(port: number, options?: Partial<ServerOptions>) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins },
      allowRequest: (request: IncomingMessage, callback: (error: string | null, allowed: boolean) => void) => {
        const origin = request.headers.origin;
        callback(null, !origin || this.origins.includes(origin));
      },
    }as ServerOptions);
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const origins = allowedOrigins(config.getOrThrow<string>('CORS_ORIGINS'));
  app.set('trust proxy', 1);
  app.use(helmet());
  app.enableCors({ origin: origins });
  app.useWebSocketAdapter(new OriginCheckedSocketAdapter(app, origins));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const uploads = resolve(process.cwd(), 'uploads');
  await Promise.all(['images', 'voices'].map((folder) => mkdir(resolve(uploads, folder), { recursive: true })));
  app.useStaticAssets(uploads, {
    prefix: '/uploads/',
    dotfiles: 'deny',
    index: false,
    redirect: false,
    setHeaders: (response, path) => {
      response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (/[\\/]voices[\\/]/.test(path)) {
        if (/\.mp4$/i.test(path)) response.setHeader('Content-Type', 'audio/mp4');
        if (/\.mpeg$/i.test(path)) response.setHeader('Content-Type', 'audio/mpeg');
      }
    },
  });

  await app.listen(config.getOrThrow<number>('PORT'), '0.0.0.0');
}

void bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.name : 'Unknown error';
  process.stderr.write(`Namliyeh API could not start (${message}).\n`);
  process.exit(1);
});
