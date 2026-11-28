import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { AuthIdentity } from '../common/decorators/current-user.decorator';
import { parseEntityId } from '../common/pipes/parse-id.pipe';
import { publicUserSelect } from '../common/public-user-select';
import { Prisma, Role } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ACCESS_TOKEN_TTL, BCRYPT_ROUNDS, REFRESH_TOKEN_TTL } from './auth.constants';
import type { AuthTokensDto, AuthUserDto } from './dto/auth-response.dto';
import type { LoginDto } from './dto/login.dto';
import type { RefreshDto } from './dto/refresh.dto';
import type { RegisterDto } from './dto/register.dto';

// Used so bcrypt.compare always runs, even when the email does not exist (no timing leak).
const DUMMY_PASSWORD_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
const INVALID_REFRESH = 'Refresh token is invalid or expired.';

interface RefreshClaims {
  sub?: unknown;
  sid?: unknown;
  typ?: unknown;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // ---------------------------------------------------------------- register
  async register(dto: RegisterDto): Promise<AuthUserDto> {
    this.checkPasswordLength(dto.password);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      // Nested writes run in one implicit transaction: user + wallet (+ profile for grandmas).
      return await this.prisma.user.create({
        data: {
          email: dto.email,
          fullName: dto.fullName,
          phone: dto.phone,
          role: dto.role,
          passwordHash,
          wallet: { create: {} },
          profile: dto.role === Role.GRANDMA ? { create: {} } : undefined,
        },
        select: publicUserSelect,
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Email is already registered.');
      }
      throw e;
    }
  }

  // ------------------------------------------------------------------- login
  async login(dto: LoginDto, userAgent?: string): Promise<AuthTokensDto> {
    this.checkPasswordLength(dto.password);
    const found = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { passwordHash: true, ...publicUserSelect },
    });
    const ok = await bcrypt.compare(dto.password, found?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!found || !ok) throw new UnauthorizedException('Email or password is incorrect.');
    if (!found.isActive) throw new ForbiddenException('Account is inactive.');

    const { passwordHash: _passwordHash, ...user } = found;
    return this.prisma.$transaction((tx) => this.issueSession(tx, user, userAgent));
  }

  // ----------------------------------------------------------------- refresh
  async refresh(dto: RefreshDto): Promise<AuthTokensDto> {
    // 1) Signature first: only a token we really issued gets past this point.
    let claims: RefreshClaims;
    try {
      claims = await this.jwt.verifyAsync<RefreshClaims>(dto.refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException(INVALID_REFRESH);
    }
    const userId = parseEntityId(claims.sub);
    const sessionId = parseEntityId(claims.sid);
    if (claims.typ !== 'refresh' || userId === undefined || sessionId === undefined) {
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    // 2) The session must exist, not be revoked and not be expired.
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, refreshTokenHash: true, revokedAt: true, expiresAt: true, user: { select: publicUserSelect } },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Session is no longer valid.');
    }

    // 3) A valid signature with a different hash means an old (already rotated) token was reused.
    const oldHash = this.hash(dto.refreshToken);
    if (!this.safeEqual(session.refreshTokenHash, oldHash)) {
      await this.revokeSession(session.id);
      throw new UnauthorizedException('Refresh token reuse detected. Sign in again.');
    }

    if (!session.user.isActive) {
      await this.revokeSession(session.id);
      throw new ForbiddenException('Account is inactive.');
    }

    // 4) Rotate in place. The WHERE on the old hash makes two parallel refreshes impossible:
    //    the second one updates 0 rows and is treated as reuse.
    const tokens = await this.signTokens(session.user.id, session.id);
    const swapped = await this.prisma.session.updateMany({
      where: { id: session.id, refreshTokenHash: oldHash, revokedAt: null },
      data: { refreshTokenHash: this.hash(tokens.refreshToken) },
    });
    if (swapped.count === 0) {
      await this.revokeSession(session.id);
      throw new UnauthorizedException('Refresh token reuse detected. Sign in again.');
    }
    return this.toResponse(session.user, tokens);
  }

  // ---------------------------------------------------------------- sessions
  async logout(identity: AuthIdentity): Promise<void> {
    await this.revokeSession(identity.sessionId);
  }

  async logoutOthers(identity: AuthIdentity): Promise<{ revokedSessions: number }> {
    const res = await this.prisma.session.updateMany({
      where: { userId: identity.userId, id: { not: identity.sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revokedSessions: res.count };
  }

  async logoutAll(userId: number): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async sessions(identity: AuthIdentity) {
    const list = await this.prisma.session.findMany({
      where: { userId: identity.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userAgent: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((s) => ({ ...s, current: s.id === identity.sessionId }));
  }

  // ----------------------------------------------------------------- helpers
  private checkPasswordLength(password: string): void {
    // bcrypt only reads the first 72 BYTES (an Arabic character is 2 bytes in UTF-8).
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password must be at most 72 UTF-8 bytes.');
    }
  }

  /** SHA-256, not bcrypt: bcrypt truncates at 72 bytes and a JWT is much longer than that. */
  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private safeEqual(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }

  private revokeSession(sessionId: number) {
    return this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * The refresh token contains the session id, but the id only exists after the INSERT.
   * So: create the row with a placeholder, sign, then store the real hash (same transaction).
   */
  private async issueSession(
    tx: Prisma.TransactionClient,
    user: AuthUserDto,
    userAgent?: string,
  ): Promise<AuthTokensDto> {
    const { id } = await tx.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: 'pending',
        userAgent: userAgent?.slice(0, 512),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL * 1000),
      },
      select: { id: true },
    });
    const tokens = await this.signTokens(user.id, id);
    await tx.session.update({
      where: { id },
      data: { refreshTokenHash: this.hash(tokens.refreshToken) },
    });
    return this.toResponse(user, tokens);
  }

  private async signTokens(userId: number, sessionId: number) {
    const sub = String(userId);
    const sid = String(sessionId);
    const [accessToken, refreshToken] = await Promise.all([
      // The role is NOT in the token: JwtStrategy reads it from the DB, so changes apply at once.
      this.jwt.signAsync({ sub, sid, typ: 'access' }),
      this.jwt.signAsync(
        { sub, sid, typ: 'refresh' },
        {
          secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: REFRESH_TOKEN_TTL,
          jwtid: randomUUID(), // a different token on every rotation, even within the same second
        },
      ),
    ]);
    return { accessToken, refreshToken };
  }

  private toResponse(
    user: AuthUserDto,
    tokens: { accessToken: string; refreshToken: string },
  ): AuthTokensDto {
    return {
      user,
      ...tokens,
      expiresIn: ACCESS_TOKEN_TTL,
      refreshExpiresIn: REFRESH_TOKEN_TTL,
    };
  }
}