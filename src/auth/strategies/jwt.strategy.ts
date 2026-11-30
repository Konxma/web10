import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUUID } from 'class-validator';
import { UserEntity } from '../../users/entities/user.entity';
import { authSecrets, ACCESS_AUDIENCE, JWT_ISSUER } from '../auth.config';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
 constructor(@InjectRepository(UserEntity) private readonly repo:Repository<UserEntity>){
  super({jwtFromRequest:ExtractJwt.fromAuthHeaderAsBearerToken(),ignoreExpiration:false,secretOrKey:authSecrets().access,
   algorithms:['HS256'],issuer:JWT_ISSUER,audience:ACCESS_AUDIENCE});
 }
 async validate(payload:{sub:string;email:string;role:string;type:string;ver:number}){
  if(payload.type!=='access' || !isUUID(payload.sub) || !Number.isInteger(payload.ver))throw new UnauthorizedException();
  const user=await this.repo.createQueryBuilder('user').addSelect('user.tokenVersion').where('user.id = :id',{id:payload.sub}).getOne();
  if(!user || user.tokenVersion!==payload.ver)throw new UnauthorizedException('Сесію завершено');
  // The current database role wins over a stale role claim.
  return {id:user.id,email:user.email,role:user.role,createdAt:user.createdAt,updatedAt:user.updatedAt};
 }
}
