import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CrearProductoDto {
  @ApiProperty({ example: 'Encebollado' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 'Platos' })
  @IsString()
  @IsNotEmpty()
  categoria: string;

  @ApiProperty({ example: 450, description: 'Precio en centavos' })
  @IsInt()
  @Min(1)
  precio: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  disponible?: boolean;
}

export class EditarProductoDto extends PartialType(CrearProductoDto) {}
