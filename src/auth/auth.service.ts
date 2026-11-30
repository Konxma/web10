import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { createHash, randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { isUUID } from 'class-validator';
import { UsersService } from '../users/users.service';
import { UserEntity } from '../users/entities/user.entity';
import { LoginDto, RegisterDto } from './dto/credentials.dto';
import { authSecrets, ACCESS_TTL, REFRESH_TTL, ACCESS_AUDIENCE, REFRESH_AUDIENCE, JWT_ISSUER } from './auth.config';
// JWTs exceed bcrypt's 72-byte limit. Hash the complete JWT to a 64-character digest first.
export const refreshDigest=(token:string)=>createHash('sha256').update(token).digest('hex');
@Injectable()
export class AuthService {
 private readonly secrets=authSecrets();
 private readonly dummyHash=bcrypt.hashSync('UnusedDummyPassword123!',10);
 constructor(private readonly users:UsersService,private readonly jwt:JwtService,private readonly source:DataSource){}
 async register(dto:RegisterDto){return this.users.register(dto.email,await bcrypt.hash(dto.password,10));}
 async login(dto:LoginDto){
  const user=await this.users.findForLogin(dto.email);
  const valid=await bcrypt.compare(dto.password,user?.passwordHash || this.dummyHash);
  if(!user || !valid)throw new UnauthorizedException('Невірні облікові дані');
  return this.source.transaction(async manager=>{
   const locked=await manager.createQueryBuilder(UserEntity,'user').addSelect(['user.passwordHash','user.tokenVersion'])
    .setLock('pessimistic_write').where('user.id = :id',{id:user.id}).getOne();
   if(!locked || locked.passwordHash!==user.passwordHash)throw new UnauthorizedException('Невірні облікові дані');
   locked.tokenVersion++;
   const pair=await this.tokens(locked);locked.hashedRefreshToken=await bcrypt.hash(refreshDigest(pair.refreshToken),10);
   await manager.save(UserEntity,locked);return pair;
  });
 }
 async refresh(token:unknown){
  if(typeof token!=='string' || token.length>4096)throw new UnauthorizedException('Відсутній refresh token');
  let payload:{sub:string;type:string;ver:number};
  try{payload=await this.jwt.verifyAsync(token,{secret:this.secrets.refresh,algorithms:['HS256'],issuer:JWT_ISSUER,audience:REFRESH_AUDIENCE});}
  catch{throw new UnauthorizedException('Недійсний refresh token');}
  if(payload.type!=='refresh' || !isUUID(payload.sub) || !Number.isInteger(payload.ver))throw new UnauthorizedException('Недійсний refresh token');
  return this.source.transaction(async manager=>{
   const user=await manager.createQueryBuilder(UserEntity,'user').addSelect(['user.hashedRefreshToken','user.tokenVersion'])
    .setLock('pessimistic_write').where('user.id = :id',{id:payload.sub}).getOne();
   if(!user?.hashedRefreshToken || user.tokenVersion!==payload.ver || !(await bcrypt.compare(refreshDigest(token),user.hashedRefreshToken)))
    throw new UnauthorizedException('Сесію завершено або токен уже використано');
   const pair=await this.tokens(user);user.hashedRefreshToken=await bcrypt.hash(refreshDigest(pair.refreshToken),10);
   await manager.save(UserEntity,user);return pair;
  });
 }
 async logout(id:string){
  // One SQL UPDATE serializes with login/refresh row locks and revokes access tokens as well.
  await this.source.getRepository(UserEntity).createQueryBuilder().update()
   .set({hashedRefreshToken:null,tokenVersion:()=> '"tokenVersion" + 1'}).where('id = :id',{id}).execute();
 }
 private async tokens(user:UserEntity){
  const payload={sub:user.id,email:user.email,role:user.role,ver:user.tokenVersion};
  const accessToken=await this.jwt.signAsync({...payload,type:'access'},{secret:this.secrets.access,algorithm:'HS256',issuer:JWT_ISSUER,audience:ACCESS_AUDIENCE,expiresIn:ACCESS_TTL,jwtid:randomUUID()});
  const refreshToken=await this.jwt.signAsync({...payload,type:'refresh'},{secret:this.secrets.refresh,algorithm:'HS256',issuer:JWT_ISSUER,audience:REFRESH_AUDIENCE,expiresIn:REFRESH_TTL,jwtid:randomUUID()});
  return {accessToken,refreshToken};
 }
}
