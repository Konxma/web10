import { Injectable, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { Role } from './role.enum';
@Injectable()
export class UsersService {
 constructor(@InjectRepository(UserEntity) private readonly repo:Repository<UserEntity>) {}
 findForLogin(email:string) {return this.repo.createQueryBuilder('user').addSelect('user.passwordHash').where('user.email = :email',{email}).getOne();}
 async register(email:string,passwordHash:string) {
  try{return this.publicUser(await this.repo.save(this.repo.create({email,passwordHash,role:Role.BUYER})));}
  catch(error){if((error as {code?:string}).code==='23505')throw new ConflictException('Користувач із цим email уже існує');throw error;}
 }
 publicUser(user:UserEntity){return {id:user.id,email:user.email,role:user.role,createdAt:user.createdAt,updatedAt:user.updatedAt};}
}
