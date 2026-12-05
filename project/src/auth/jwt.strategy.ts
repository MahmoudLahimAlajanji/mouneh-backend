import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthIdentity } from '../common/decorators/current-user.decorator';
import { parseEntityId } from '../common/pipes/parse-id.pipe';
import { PrismaService } from '../prisma/prisma.service';

interface AccessClaims {
  sub?: unknown;
  sid?: unknown;
  typ?: unknown;
  exp?: unknown;
}

export function readBearerToken(authorization: unknown): string | undefined {
  return typeof authorization === 'string'
    ? /^Bearer +(\S+)$/i.exec(authorization)?.[1]
    : undefined;
}

@Injectable()
export class JwtStrategy {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async validateToken(token: string): Promise<AuthIdentity> {
    let claims: AccessClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessClaims>(token);
    } catch {
      throw new UnauthorizedException('Access token is invalid or expired.');
    }

    const userId = parseEntityId(claims.sub);
    const sessionId = parseEntityId(claims.sid);
    if (claims.typ !== 'access' || typeof claims.exp !== 'number' || userId === undefined || sessionId === undefined) {
      throw new UnauthorizedException('Access token is invalid.');
    }

    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userId: true, user: { select: { role: true, isActive: true } } },
    });
    if (!session) throw new UnauthorizedException('Session is invalid or expired.');
    if (!session.user.isActive) throw new ForbiddenException('Account is inactive.');

    return { userId: session.userId, role: session.user.role, sessionId: session.id };
  }
}
