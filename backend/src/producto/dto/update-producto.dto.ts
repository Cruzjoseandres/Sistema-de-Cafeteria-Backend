import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
export class UpdateProductoDto {
    @IsOptional() @IsString() @MinLength(1)
    nombre?: string;
    @IsOptional() @IsNumber() @Min(0)
    precio?: number;
    @IsOptional() @IsString()
    descripcion?: string;
    @IsOptional()
    @Transform(({ obj, key }) => {
        const raw = obj?.[key];
        if (raw === true || raw === 'true') return true;
        if (raw === false || raw === 'false') return false;
        return raw;
    })
    @IsBoolean()
    disponible?: boolean;
    @IsOptional() @IsInt() @Min(1)
    id_categoria?: number;
    @IsOptional() @IsString()
    imagePaths?: string; // JSON string of existing image URLs to keep
}
