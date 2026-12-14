import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class DeletePedidoDto {
  // Read the original input to prevent implicit conversion of numbers to strings.
  @Transform(({ obj }: { obj: { justificativo?: unknown } }) =>
    typeof obj.justificativo === 'string'
      ? obj.justificativo.trim()
      : obj.justificativo,
  )
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(500)
  justificativo: string;
}
