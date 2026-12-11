import { IsInt, Min } from 'class-validator';

export class BulkEntregaItemDto {
  @IsInt()
  @Min(1)
  id: number;

  @IsInt()
  @Min(0)
  cantidad_entregada: number;
}
