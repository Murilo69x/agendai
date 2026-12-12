import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({ example: 'Corte masculino' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiProperty({
    example: 30,
    description: 'Duração em minutos (múltiplo de 5)',
  })
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes: number;

  @ApiProperty({ example: 4500, description: 'Preço em centavos' })
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  priceInCents: number;
}

export class UpdateServiceDto extends PartialType(CreateServiceDto) {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
