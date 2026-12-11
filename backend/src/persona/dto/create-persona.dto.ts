import { IsInt, IsOptional, IsString, Min } from 'class-validator';
export class CreatePersonaDto {
    @IsString()
    nombre: string;
    @IsString()
    apellido: string;
    @IsOptional() @IsString()
    telefono?: string;
    @IsOptional() @IsString()
    email?: string;
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
}
