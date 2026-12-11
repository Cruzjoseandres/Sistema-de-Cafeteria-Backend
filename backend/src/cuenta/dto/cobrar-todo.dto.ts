import { IsIn, IsNumber, IsOptional, Min } from 'class-validator';

export class CobrarTodoDto {
  @IsIn(['Efectivo', 'QR', 'Mixto', 'Tarjeta'])
  tipo_pago: string;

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
  @IsNumber()
  @Min(0)
  expected_total?: number;

  @IsOptional()
  comprobantes?: any;
}
