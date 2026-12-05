import { Body, Controller, Get, Header, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthUserDto } from './dto/AuthUserDto.dto';
import { AuthTokensDto } from './dto/AuthTokensDto.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60 * 60 * 1000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new customer or grandma account', description: 'Public - no token required.' })
  @ApiResponse({ status: 201, description: 'Account created.', type: AuthUserDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 409, description: 'Email is already registered.' })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 1000 } }) 
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Log in with email and password', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'Tokens and the authenticated user.', type: AuthTokensDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Invalid email or password.' })
  login(@Body() dto: LoginDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.login(dto, userAgent);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60 * 1000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Exchange a refresh token for a new token pair', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'New tokens and the authenticated user.', type: AuthTokensDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Refresh token is invalid, expired or revoked.' })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out of the current session', description: 'Any authenticated user.' })
  @ApiResponse({ status: 204, description: 'Session revoked.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  logout(@CurrentUser() user: AuthIdentity) {
    return this.auth.logout(user);
  }

  @Post('logout-others')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out of all other sessions', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Number of revoked sessions.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  logoutOthers(@CurrentUser() user: AuthIdentity) {
    return this.auth.logoutOthers(user);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out of all sessions', description: 'Any authenticated user.' })
  @ApiResponse({ status: 204, description: 'All sessions revoked.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  logoutAll(@CurrentUser() user: AuthIdentity) {
    return this.auth.logoutAll(user.userId);
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active sessions of the current user', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Active sessions; the current one is flagged.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  sessions(@CurrentUser() user: AuthIdentity) {
    return this.auth.sessions(user);
  }
}