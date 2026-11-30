import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength, Matches, Validate, ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';
@ValidatorConstraint({name:'bcryptBytes',async:false})
export class BcryptBytes implements ValidatorConstraintInterface {
 validate(value:unknown){return typeof value==='string' && Buffer.byteLength(value,'utf8')<=72 && !value.includes('\0');}
 defaultMessage(){return 'Пароль має містити не більше 72 байтів UTF-8 і не містити нульового символу';}
}
export class LoginDto {
 @ApiProperty({ description: 'Email користувача', example: 'stylist@example.com' })
 @Transform(({value})=>typeof value==='string'?value.trim().toLowerCase():value)
 @IsEmail() @MaxLength(254) email!:string;
 @ApiProperty({ description: 'Пароль облікового запису', example: 'ExamplePass123' })
 @IsString() @MinLength(1) @MaxLength(72) @Validate(BcryptBytes) password!:string;
}
export class RegisterDto extends LoginDto {
 @IsString() @MinLength(8) @MaxLength(72) @Validate(BcryptBytes)
 @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,{message:'Пароль має містити велику й малу латинські літери та цифру'})
 declare password:string;
}
