import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateEstadoDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsString() @IsNotEmpty() ambito: string;
  @IsOptional() @IsString() descripcion?: string;
}
