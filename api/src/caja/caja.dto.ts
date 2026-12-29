import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsIn, IsInt, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { METODOS, type Metodo } from './caja.entity.js';

export class AbrirCajaDto {
  @ApiProperty({ example: 5000, description: 'Efectivo inicial en centavos' })
  @IsInt()
  @Min(0)
  inicial: number;
}

export class CerrarCajaDto {
  @ApiProperty({ example: 12350, description: 'Efectivo contado en centavos' })
  @IsInt()
  @Min(0)
  contado: number;
}

export class PagoDto {
  @ApiProperty({ enum: METODOS })
  @IsIn(METODOS)
  metodo: Metodo;

  @ApiProperty({ example: 1000 })
  @IsInt()
  @Min(1)
  monto: number;
}

export class CobrarDto {
  @ApiProperty({ type: [PagoDto], description: 'Lo que entrega el cliente. El efectivo puede dar vuelto.' })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => PagoDto)
  pagos: PagoDto[];

  @ApiProperty({ example: 0 })
  @IsInt()
  @Min(0)
  propina: number;

  @ApiProperty({ example: 0, description: 'Porcentaje. Más de 0 necesita PIN.' })
  @IsInt()
  @Min(0)
  @Max(100)
  descuento: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  pin?: string;
}
