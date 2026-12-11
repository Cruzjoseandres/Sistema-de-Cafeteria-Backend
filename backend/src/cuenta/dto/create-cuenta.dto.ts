import { IsInt, IsString, Min } from 'class-validator';
export class CreateCuentaDto {
    @IsInt() @Min(1)
    id_pedido: number;
    @IsString()
    nombre_cliente: string;
}
