import { IsInt, Min } from 'class-validator';
export class CreatePedidoDto {
    id_mesa?: number | null;
    @IsInt() @Min(1)
    id_usuario: number;
}
