import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { TIPOS, type Tipo } from './pedido.entity.js';

export class ItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  productoId: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  @Max(99)
  cantidad: number;

  @ApiProperty({ type: [Number], required: false })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  modificadores?: number[];

  @ApiProperty({ required: false, example: 'bien caliente' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nota?: string;
}

export class CrearPedidoDto {
  @ApiProperty({ example: '3f0c8a52-6a0e-4a55-9d0c-0c6a1b7f2e11' })
  @IsUUID()
  clave: string;

  @ApiProperty({ enum: TIPOS })
  @IsIn(TIPOS)
  tipo: Tipo;

  @ApiProperty({ required: false, description: 'Obligatoria si el tipo es mesa' })
  @IsOptional()
  @IsInt()
  mesaId?: number;

  @ApiProperty({ required: false, description: 'Obligatorio para llevar y domicilio' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cliente?: string;

  @ApiProperty({ type: [ItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items: ItemDto[];
}

export class AnularDto {
  @ApiProperty({ example: 'El cliente se fue' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  motivo: string;

  @ApiProperty({ required: false, description: 'Obligatorio si ya se empezó a preparar' })
  @IsOptional()
  @IsString()
  pin?: string;
}
