import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsString, Length, Min } from 'class-validator';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum AnimalType {
  Cat = 'cat',
  Dog = 'dog',
  Bird = 'bird',
  Rodent = 'rodent',
}

export class CreatePetProductDto {
  @ApiProperty({ description: 'Назва товару', example: 'Сухий корм для котів', minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  title!: string;

  @ApiProperty({ description: 'Ціна у гривнях', example: 249.9, minimum: 0.01 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price!: number;

  @ApiProperty({ description: 'Вид тварини', enum: AnimalType, example: AnimalType.Cat })
  @IsEnum(AnimalType)
  animalType!: AnimalType;
}

export class UpdatePetProductDto extends PartialType(CreatePetProductDto, { skipNullProperties: false }) {}

@Entity()
export class PetProduct extends CreatePetProductDto {
  @ApiProperty({ description: 'Ідентифікатор товару', format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  declare title: string;

  @Column({ type: 'double precision' })
  declare price: number;

  @Column({ type: 'varchar', length: 12 })
  declare animalType: AnimalType;
}
