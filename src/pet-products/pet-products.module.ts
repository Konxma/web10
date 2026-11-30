import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { PetProduct } from './pet-product';
import { PetProductsController } from './pet-products.controller';
import { PetProductsService } from './pet-products.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PetProduct])],
  controllers: [PetProductsController],
  providers: [PetProductsService],
})
export class PetProductsModule {}
