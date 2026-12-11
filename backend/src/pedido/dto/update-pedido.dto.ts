import { IsInt, IsOptional, Min } from 'class-validator';
export class UpdatePedidoDto {
    @IsOptional() @IsInt() @Min(1)
    id_estado?: number;
    id_mesa?: number | null;
}
