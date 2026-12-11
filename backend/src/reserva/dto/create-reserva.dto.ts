import { IsDateString, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateReservaDto {
  @IsString() @IsNotEmpty() nombre_cliente: string;
  @IsString() @IsNotEmpty() telefono: string;
  @IsDateString() fecha_reserva: string;
  @IsInt() @Min(1) id_mesa: number;
  @IsInt() @Min(1) id_estado: number;
}
