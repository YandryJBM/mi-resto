import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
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

export class CobrarDto {
  @ApiProperty({ enum: METODOS })
  @IsIn(METODOS)
  metodo: Metodo;

  @ApiProperty({ required: false, example: 1000, description: 'Efectivo recibido en centavos' })
  @IsOptional()
  @IsInt()
  @Min(0)
  recibido?: number;
}
