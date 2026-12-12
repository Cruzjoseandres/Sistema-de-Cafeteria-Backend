import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignSchemaAndIdempotency1765400200000 implements MigrationInterface {
  name = 'AlignSchemaAndIdempotency1765400200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Alinear pedido.fecha_apertura preservando valores existentes si la columna ya existía
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'pedido' AND column_name = 'fecha_apertura'
        ) THEN
          ALTER TABLE "pedido" ADD COLUMN "fecha_apertura" TIMESTAMP NOT NULL DEFAULT now();
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'pedido' AND column_name = 'fecha_creacion'
          ) THEN
            EXECUTE 'UPDATE "pedido" SET "fecha_apertura" = "fecha_creacion" WHERE "fecha_creacion" IS NOT NULL';
          END IF;
        END IF;
      END
      $$;
    `);

    // 2. Alinear estado.descripcion y relaciones con estado en rol y persona
    await queryRunner.query(
      `ALTER TABLE "estado" ADD COLUMN IF NOT EXISTS "descripcion" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "rol" ADD COLUMN IF NOT EXISTS "id_estado" integer REFERENCES "estado"("id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "persona" ADD COLUMN IF NOT EXISTS "id_estado" integer REFERENCES "estado"("id")`,
    );

    // 3. Alinear reserva.telefono preservando datos si existía telefono_cliente
    await queryRunner.query(
      `ALTER TABLE "reserva" ADD COLUMN IF NOT EXISTS "telefono" character varying NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'reserva' AND column_name = 'telefono_cliente'
        ) THEN
          UPDATE "reserva" SET "telefono" = COALESCE("telefono_cliente", '') WHERE "telefono" = '' AND "telefono_cliente" IS NOT NULL;
        END IF;
      END
      $$;
    `);

    // 4. Tabla persistente de idempotencia transaccional (sobrevive reinicios y TTLs cortos)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "idempotency_key" (
        "key" character varying(255) PRIMARY KEY,
        "response" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "idempotency_key"`);
  }
}
