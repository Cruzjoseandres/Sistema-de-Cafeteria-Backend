import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateReservaDto {
  @IsString() @IsNotEmpty() nombre_cliente: string;
  @IsString() @IsNotEmpty() telefono: string;
  @IsDateString() fecha_reserva: string;
  @IsOptional() @IsInt() @Min(1) cantidad_personas?: number;
  @IsInt() @Min(1) id_mesa: number;
  @IsOptional() @IsInt() @Min(1) id_estado?: number;
}
