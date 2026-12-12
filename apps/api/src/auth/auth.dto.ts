import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @ApiProperty({ example: 'Barbearia do Zé' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  businessName: string;

  @ApiProperty({
    example: 'barbearia-do-ze',
    description: 'Endereço público de agendamento',
  })
  @Transform(lower)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'use apenas letras minúsculas, números e hífens',
  })
  @Length(3, 60)
  slug: string;

  @ApiProperty({ example: 'José Almeida' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;

  @ApiProperty({ example: 'ze@barbearia.com' })
  @Transform(lower)
  @IsEmail()
  @MaxLength(160)
  email: string;

  @ApiProperty({ example: 'senhaForte123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}

export class LoginDto {
  @ApiProperty({ example: 'ze@barbearia.com' })
  @Transform(lower)
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'senhaForte123' })
  @IsString()
  password: string;
}
