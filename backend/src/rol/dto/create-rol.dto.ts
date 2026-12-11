import { IsInt, IsOptional, IsString, Min } from 'class-validator';
export class CreateRolDto {
    @IsString()
    nombre: string;
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
}
