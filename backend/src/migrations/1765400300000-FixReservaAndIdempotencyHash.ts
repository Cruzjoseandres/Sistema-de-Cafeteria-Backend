import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixReservaAndIdempotencyHash1765400300000 implements MigrationInterface {
  name = 'FixReservaAndIdempotencyHash1765400300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "reserva" ADD COLUMN IF NOT EXISTS "cantidad_personas" integer DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva" ALTER COLUMN "cantidad_personas" SET DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva" ALTER COLUMN "cantidad_personas" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "idempotency_key" ADD COLUMN IF NOT EXISTS "request_hash" character varying(64)`,
    );
  }

  async down(_queryRunner: QueryRunner): Promise<void> {
    throw new Error(
      'Reversión bloqueada: FixReservaAndIdempotencyHash es una migración forward-only.',
    );
  }
}
