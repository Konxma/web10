import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MaxLength, Max } from 'class-validator';
import { ClothingSize } from '../clothing.entity';

export class UpdateClothingDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
 @ApiPropertyOptional({ description: 'Назва товару', example: 'Лляна сорочка' })
  title?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
 @ApiPropertyOptional({ description: 'Ціна в гривнях', example: 1299.9 })
  price?: number;

  @IsOptional()
  @IsEnum(ClothingSize)
 @ApiPropertyOptional({ description: 'Розмір із довідника', enum: ClothingSize, example: 'M' })
  size?: ClothingSize;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
 @ApiPropertyOptional({ description: 'Основний матеріал', example: 'Льон' })
  material?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
 @ApiPropertyOptional({ description: 'Колір', example: 'Бежевий' })
  color?: string;
}
