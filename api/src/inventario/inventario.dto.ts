import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsString, Min, ValidateNested } from 'class-validator';
import { UNIDADES, type Unidad } from './inventario.entity.js';

export class CrearInsumoDto {
  @ApiProperty({ example: 'Albacora' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ enum: UNIDADES })
  @IsIn(UNIDADES)
  unidad: Unidad;

  @ApiProperty({ example: 2000 })
  @IsInt()
  @Min(0)
  minimo: number;
}

export class CrearProveedorDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty()
  @IsString()
  ruc: string;
}

export class CompraItemDto {
  @ApiProperty()
  @IsInt()
  insumoId: number;

  @ApiProperty({ example: 2, description: 'Cuántas unidades de compra (sacos, cajas…)' })
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiProperty({ example: 45000, description: 'Cuántos g, ml o u trae cada una' })
  @IsInt()
  @Min(1)
  contenido: number;

  @ApiProperty({ example: 9000, description: 'Total de la línea en centavos' })
  @IsInt()
  @Min(0)
  total: number;
}

export class CrearCompraDto {
  @ApiProperty()
  @IsInt()
  proveedorId: number;

  @ApiProperty({ example: '001-001-000000123' })
  @IsString()
  @IsNotEmpty()
  numero: string;

  @ApiProperty()
  @IsBoolean()
  pagada: boolean;

  @ApiProperty({ type: [CompraItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CompraItemDto)
  items: CompraItemDto[];
}

export class MermaDto {
  @ApiProperty()
  @IsInt()
  insumoId: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiProperty({ example: 'Se dañó por falta de frío' })
  @IsString()
  @IsNotEmpty()
  motivo: string;
}

export class TrasladoDto {
  @ApiProperty()
  @IsInt()
  insumoId: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiProperty({ description: 'Sucursal que recibe' })
  @IsInt()
  destinoId: number;
}

export class ConteoDto {
  @ApiProperty()
  @IsInt()
  insumoId: number;

  @ApiProperty({ description: 'Lo que hay de verdad en la bodega' })
  @IsInt()
  @Min(0)
  contado: number;
}
