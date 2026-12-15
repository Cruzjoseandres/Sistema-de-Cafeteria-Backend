import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
export class UpdateCuentaDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  expected_total?: number;
  @IsOptional()
  @IsString()
  nombre_cliente?: string;
  @IsOptional()
  @IsInt()
  @Min(1)
  id_estado?: number;
  @IsOptional()
  @IsIn(['Efectivo', 'QR', 'Mixto', 'Tarjeta'])
  tipo_pago?: string;
  @IsOptional()
  @IsNumber()
  @Min(0)
  monto_pagado?: number;
  @IsOptional()
  @IsNumber()
  @Min(0)
  monto_cambio?: number;
  @IsOptional()
  @IsNumber()
  @Min(0)
  monto_efectivo?: number;
  @IsOptional()
  @IsNumber()
  @Min(0)
  monto_qr?: number;
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  comprobantes?: string[];
}
