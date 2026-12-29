import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  productoId: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  @Max(99)
  cantidad: number;

  @ApiProperty({ required: false, example: 'sin cebolla' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nota?: string;
}

export class CrearPedidoDto {
  @ApiProperty({ example: '3f0c8a52-6a0e-4a55-9d0c-0c6a1b7f2e11' })
  @IsUUID()
  clave: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  mesaId: number;

  @ApiProperty({ type: [ItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items: ItemDto[];
}
