import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Role } from '../../generated/prisma/client';
import type { IncomingHttpHeaders } from 'node:http';

export interface AuthIdentity {
  userId: number;
  role: Role;
  sessionId: number;
}

export interface AuthenticatedRequest {
  headers: IncomingHttpHeaders;
  user?: AuthIdentity;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthIdentity | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
