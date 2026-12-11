import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateEstadoDto {
  @IsOptional() @IsString() @IsNotEmpty() nombre?: string;
  @IsOptional() @IsString() @IsNotEmpty() ambito?: string;
  @IsOptional() @IsString() descripcion?: string;
}
