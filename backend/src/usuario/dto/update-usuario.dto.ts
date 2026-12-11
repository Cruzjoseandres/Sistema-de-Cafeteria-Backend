import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
export class UpdateUsuarioDto {
    @IsOptional() @IsString() @IsNotEmpty()
    username?: string;
    @IsOptional() @IsString() @IsNotEmpty()
    password?: string;
    @IsOptional() @IsString() @IsNotEmpty()
    nombre?: string;
    @IsOptional() @IsString() @IsNotEmpty()
    apellido?: string;
    @IsOptional() @IsString()
    telefono?: string;
    @IsOptional() @IsString()
    email?: string;
    @IsOptional() @IsInt() @Min(1)
    id_rol?: number;
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
}
