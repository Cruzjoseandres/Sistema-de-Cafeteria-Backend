import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
export class CreateProductoDto {
    @IsString() @MinLength(1)
    nombre: string;
    @IsNumber() @Min(0)
    precio: number;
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
    @IsInt() @Min(1)
    id_categoria: number;
    // imagePath se maneja por multer, no va en el DTO directamente
}
