import { IsInt, IsOptional, IsString, Min } from 'class-validator';
export class UpdateDetallePedidoDto {
    @IsOptional() @IsInt() @Min(1)
    cantidad?: number;
    @IsOptional() @IsInt() @Min(0)
    cantidad_entregada?: number;
    @IsOptional() @IsString()
    comentario?: string;
}
