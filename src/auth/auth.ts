import {
  Body, Controller, ExecutionContext, ForbiddenException, HttpCode, Injectable, Post, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { timingSafeEqual } from 'node:crypto';

class LoginDto {
  @ApiProperty({ description: 'Ключ адміністратора з налаштувань сервера', example: 'local-demo-key' })
  @IsString()
  @Length(1, 256)
  adminKey!: string;
}

@ApiTags('Авторизація')
@Controller('auth')
export class AuthController {
  constructor(private readonly jwt: JwtService) {}

  @Post('token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Отримати JWT адміністратора' })
  @ApiResponse({ status: 200, schema: { example: { accessToken: 'eyJ...' } } })
  @ApiResponse({ status: 400, description: 'Некоректне тіло запиту' })
  @ApiResponse({ status: 401, description: 'Неправильний ключ' })
  async token(@Body() dto: LoginDto) {
    const expected = Buffer.from(process.env.ADMIN_KEY ?? '');
    const actual = Buffer.from(dto.adminKey);
    if (!expected.length || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new UnauthorizedException();
    }

    return { accessToken: await this.jwt.signAsync({ sub: 'admin', role: 'admin' }) };
  }
}

@Injectable()
export class AdminGuard {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const { authorization } = context.switchToHttp().getRequest<{ headers: { authorization?: string } }>().headers;
    const token = authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new UnauthorizedException();

    const claims = await this.jwt.verifyAsync<{ role?: string }>(token, { algorithms: ['HS256'] })
      .catch(() => { throw new UnauthorizedException(); });
    if (claims.role !== 'admin') throw new ForbiddenException();
    return true;
  }
}
