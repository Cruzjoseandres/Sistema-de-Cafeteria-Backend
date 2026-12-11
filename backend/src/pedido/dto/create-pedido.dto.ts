import { IsInt, IsOptional, Min, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreatePedidoDto {
    @IsOptional()
    @Transform(({ value }) => (value === null || value === '' ? null : Number(value)))
    @ValidateIf((_, value) => value !== null && value !== undefined)
    @IsInt()
    @Min(1)
    id_mesa?: number | null;

    @IsOptional()
    @IsInt()
    @Min(1)
    id_usuario?: number;
}
