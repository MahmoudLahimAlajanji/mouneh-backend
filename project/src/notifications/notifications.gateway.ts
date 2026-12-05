import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { JwtStrategy } from '../auth/jwt.strategy';

@WebSocketGateway({ namespace: '/notifications', maxHttpBufferSize: 16_384 })
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer() private server!: Namespace;
  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(private readonly jwt: JwtStrategy) {}

  async handleConnection(socket: Socket): Promise<void> {
    const token: unknown = socket.handshake.auth.token;
    if (typeof token !== 'string' || !token || token.length > 2048) {
      socket.disconnect(true);
      return;
    }
    try {
      const user = await this.jwt.validateToken(token);
      socket.data.token = token;
      await socket.join(`user:${user.userId}`);
    } catch {
      socket.disconnect(true);
    }
  }

  notify(userId: number, event: string, data: unknown): void {
    if (!this.server) return;
    void this.dispatch(userId, event, data).catch(() => this.logger.warn('WebSocket notification failed'));
  }

  private async dispatch(userId: number, event: string, data: unknown): Promise<void> {
    const sockets = await this.server.in(`user:${userId}`).fetchSockets();
    await Promise.all(sockets.map(async (socket) => {
      try {
        const user = await this.jwt.validateToken(socket.data.token as string);
        if (user.userId === userId) socket.emit(event, data);
      } catch {
        socket.disconnect(true);
      }
    }));
  }
}
