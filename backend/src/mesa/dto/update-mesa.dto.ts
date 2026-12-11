import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';
export class UpdateMesaDto {
    @IsOptional() @IsInt() @Min(1)
    numero?: number;
    @IsOptional() @IsInt() @Min(1)
    capacidad?: number;
    @IsOptional() @IsString()
    descripcion?: string;
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
    @IsOptional() @IsBoolean()
    es_juntada?: boolean;
}
