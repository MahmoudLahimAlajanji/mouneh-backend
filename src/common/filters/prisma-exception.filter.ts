import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '../../generated/prisma/client';

const knownErrors: Record<string, { status: HttpStatus; message: string }> = {
  P2002: { status: HttpStatus.CONFLICT, message: 'A record with that value already exists.' },
  P2025: { status: HttpStatus.NOT_FOUND, message: 'The requested record was not found.' },
  P2003: { status: HttpStatus.BAD_REQUEST, message: 'A related record prevents this operation.' },
  P2034: { status: HttpStatus.CONFLICT, message: 'The operation conflicted with a concurrent update. Retry the request.' },
  P2028: { status: HttpStatus.SERVICE_UNAVAILABLE, message: 'The operation timed out. Retry the request.' },
};

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const mapped = knownErrors[exception.code];
    if (!mapped) this.logger.error(`Prisma operation failed (${exception.code})`);

    const statusCode = mapped?.status ?? HttpStatus.INTERNAL_SERVER_ERROR;
    this.adapterHost.httpAdapter.reply(
      host.switchToHttp().getResponse(),
      { statusCode, message: mapped?.message ?? 'Internal server error.' },
      statusCode,
    );
  }
}
