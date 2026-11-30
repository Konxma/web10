import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { ClothingSize } from '../clothing.entity';
export class MaterialDto {
 @ApiProperty({ description: 'Назва матеріалу', example: 'Бавовна' })
 @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
}
export class CareDto {
 @ApiProperty({ description: 'Температура прання', example: 30 })
 @IsInt() @Min(0) @Max(95) washTemperature!: number;
 @ApiProperty({ description: 'Дозволено прасування', example: true })
 @IsBoolean() ironAllowed!: boolean;
 @ApiProperty({ description: 'Догляд за виробом', example: 'Прати навиворіт' })
 @IsString() @IsNotEmpty() @MaxLength(500) instructions!: string;
}
export class CreateClothingDto {
 @ApiProperty({ description: 'Назва товару', example: 'Лляна сорочка' })
 @IsString() @IsNotEmpty() @MaxLength(150) title!: string;
 @ApiProperty({ description: 'Ціна в гривнях', example: 1299.9 })
 @IsNumber({maxDecimalPlaces:2}) @IsPositive() @Max(99999999.99) price!: number;
 @ApiProperty({ description: 'Розмір із довідника', enum: ClothingSize, example: 'M' })
 @IsEnum(ClothingSize) size!: ClothingSize;
 @ApiProperty({ description: 'Основний матеріал', example: 'Льон' })
 @IsString() @IsNotEmpty() @MaxLength(100) material!: string;
 @ApiProperty({ description: 'Колір', example: 'Бежевий' })
 @IsString() @IsNotEmpty() @MaxLength(50) color!: string;
 @ApiProperty({ description: 'UUID колекції', example: '465f58c7-35a6-4d33-8981-7f4bd92b4b73' })
 @IsUUID() collectionId!: string;
 @ApiProperty({ description: 'Перелік матеріалів', type: () => [MaterialDto] })
 @IsArray() @ArrayMaxSize(20) @ArrayUnique((m: MaterialDto) => m.name)
 @ValidateNested({each:true}) @Type(() => MaterialDto) materials!: MaterialDto[];
 @ApiProperty({ description: 'Інструкція догляду', type: () => CareDto })
 @ValidateNested() @Type(() => CareDto) @IsNotEmpty() care!: CareDto;
 @ApiPropertyOptional({ description: 'Демонстрація транзакційного відкату', example: false })
 @ValidateIf((_, value) => value !== undefined) @IsBoolean() simulateFailure?: boolean;
}
