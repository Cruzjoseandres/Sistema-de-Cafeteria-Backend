import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpdateReservaDto {
  @IsOptional() @IsString() @IsNotEmpty() nombre_cliente?: string;
  @IsOptional() @IsString() @IsNotEmpty() telefono?: string;
  @IsOptional() @IsDateString() fecha_reserva?: string;
  @IsOptional() @IsInt() @Min(1) cantidad_personas?: number;
  @IsOptional() @IsInt() @Min(1) id_mesa?: number;
  @IsOptional() @IsInt() @Min(1) id_estado?: number;
}
