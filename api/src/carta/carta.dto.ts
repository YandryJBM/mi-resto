import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { ESTACIONES, type Estacion } from './carta.entity.js';

export class CrearProductoDto {
  @ApiProperty({ example: 'Encebollado' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 'Platos' })
  @IsString()
  @IsNotEmpty()
  categoria: string;

  @ApiProperty({ example: 391, description: 'Centavos, sin IVA' })
  @IsInt()
  @Min(1)
  precio: number;

  @ApiProperty({ example: 15 })
  @IsIn([0, 15])
  iva: number;

  @ApiProperty({ enum: ESTACIONES })
  @IsIn(ESTACIONES)
  estacion: Estacion;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  disponible?: boolean;
}

export class EditarProductoDto extends PartialType(CrearProductoDto) {}

export class RecetaItemDto {
  @ApiProperty()
  @IsInt()
  insumoId: number;

  @ApiProperty({ example: 200 })
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiProperty({ example: 20, description: 'Porcentaje de merma' })
  @IsInt()
  @Min(0)
  @Max(95)
  merma: number;
}

export class GuardarRecetaDto {
  @ApiProperty({ type: [RecetaItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecetaItemDto)
  items: RecetaItemDto[];
}

export class CrearModificadorDto {
  @ApiProperty({ example: 'Porción grande' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 174 })
  @IsInt()
  @Min(0)
  precio: number;
}
