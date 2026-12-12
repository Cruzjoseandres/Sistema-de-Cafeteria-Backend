import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class DraftNewCuentaDto {
  @IsInt()
  tempId: number;

  @IsString()
  nombre_cliente: string;
}

export class DraftNewDetalleDto {
  @IsInt()
  id_cuenta: number;

  @IsInt()
  id_producto: number;

  @IsInt()
  @Min(1)
  cantidad: number;

  @IsOptional()
  @IsString()
  comentario?: string;
}

export class DraftUpdateDetalleDto {
  @IsInt()
  id: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  cantidad?: number;

  @IsOptional()
  @IsString()
  comentario?: string;
}

export class SyncDraftDto {
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  deletedCuentaIds?: number[];

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  deletedDetalleIds?: number[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftNewCuentaDto)
  newCuentas?: DraftNewCuentaDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftNewDetalleDto)
  newDetalles?: DraftNewDetalleDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftUpdateDetalleDto)
  updatedDetalles?: DraftUpdateDetalleDto[];
}
