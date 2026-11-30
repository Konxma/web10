import { Body, Controller, Get, Header, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response, CookieOptions } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/credentials.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { ACCESS_TTL, REFRESH_TTL } from './auth.config';
@Controller('auth')
export class AuthController {
 constructor(private readonly service:AuthService){}
 private options():CookieOptions{return {httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/auth'};}
 private response(pair:{accessToken:string;refreshToken:string},res:Response){
  res.cookie('refreshToken',pair.refreshToken,{...this.options(),maxAge:REFRESH_TTL*1000});
  return {accessToken:pair.accessToken,tokenType:'Bearer',expiresIn:ACCESS_TTL};
 }
 @Public() @Post('register') @Header('Cache-Control','no-store')
 register(@Body() dto:RegisterDto){return this.service.register(dto);}
 @Public() @Post('login') @HttpCode(200) @Header('Cache-Control','no-store')
 async login(@Body() dto:LoginDto,@Res({passthrough:true}) res:Response){return this.response(await this.service.login(dto),res);}
 @Get('me') @Header('Cache-Control','no-store')
 me(@CurrentUser() user:UserEntity){return user;}
 @Public() @Post('refresh') @HttpCode(200) @Header('Cache-Control','no-store')
 async refresh(@Req() req:Request,@Res({passthrough:true}) res:Response){return this.response(await this.service.refresh(req.cookies?.refreshToken),res);}
 @Post('logout') @HttpCode(200) @Header('Cache-Control','no-store')
 async logout(@CurrentUser('id') id:string,@Res({passthrough:true}) res:Response){
  await this.service.logout(id);res.clearCookie('refreshToken',this.options());return {message:'Сесію завершено'};
 }
}
