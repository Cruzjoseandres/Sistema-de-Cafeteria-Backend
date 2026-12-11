import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
export class CreateUsuarioDto {
    @IsString() @IsNotEmpty()
    username: string;
    @IsString() @IsNotEmpty()
    password: string;
    @IsString() @IsNotEmpty()
    nombre: string;
    @IsString() @IsNotEmpty()
    apellido: string;
    @IsOptional() @IsString()
    telefono?: string;
    @IsOptional() @IsString()
    email?: string;
    @IsInt() @Min(1)
    id_rol: number;
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
}
