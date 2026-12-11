import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
export class CreateProductoDto {
    @IsString() @MinLength(1)
    nombre: string;
    @IsNumber() @Min(0)
    precio: number;
    @IsOptional() @IsString()
    descripcion?: string;
    @IsOptional() @Transform(({ value }) => value === true || value === 'true') @IsBoolean()
    disponible?: boolean;
    @IsInt() @Min(1)
    id_categoria: number;
    // imagePath se maneja por multer, no va en el DTO directamente
}
