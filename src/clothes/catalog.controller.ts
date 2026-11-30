import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/role.enum';
import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { CollectionEntity } from './entities/collection.entity';
import { MaterialEntity } from './entities/material.entity';
export class CreateCollectionDto {
 @IsString() @IsNotEmpty() @MaxLength(100) name!:string;
 @IsString() @IsNotEmpty() @MaxLength(40) season!:string;
}
@Controller('collections')
export class CollectionsController {
 constructor(@InjectRepository(CollectionEntity) private readonly repo:Repository<CollectionEntity>) {}
 @Public() @Get() all() { return this.repo.find({order:{name:'ASC'}}); }
 @Roles(Role.ADMIN,Role.STYLIST) @Post() create(@Body() dto:CreateCollectionDto) { return this.repo.save(this.repo.create(dto)); }
 @Roles(Role.ADMIN,Role.STYLIST) @Delete(':id') @HttpCode(204) async remove(@Param('id',ParseUUIDPipe) id:string) {
  if(!(await this.repo.delete(id)).affected) throw new NotFoundException('РљРѕР»РµРєС†С–СЋ РЅРµ Р·РЅР°Р№РґРµРЅРѕ');
 }
}
@Controller('materials')
export class MaterialsController {
 constructor(@InjectRepository(MaterialEntity) private readonly repo:Repository<MaterialEntity>) {}
 @Public() @Get() all() { return this.repo.find({order:{name:'ASC'}}); }
 @Roles(Role.ADMIN,Role.STYLIST) @Delete(':id') @HttpCode(204) async remove(@Param('id',ParseUUIDPipe) id:string) {
  if(!(await this.repo.delete(id)).affected) throw new NotFoundException('РњР°С‚РµСЂС–Р°Р» РЅРµ Р·РЅР°Р№РґРµРЅРѕ');
 }
}
