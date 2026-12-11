import { IsInt, IsOptional, IsString, Min } from 'class-validator';
export class CreateDetallePedidoDto {
    @IsInt() @Min(1)
    id_cuenta: number;
    @IsInt() @Min(1)
    id_producto: number;
    @IsInt() @Min(1)
    cantidad: number;
    @IsOptional() @IsString()
    comentario?: string;
}
