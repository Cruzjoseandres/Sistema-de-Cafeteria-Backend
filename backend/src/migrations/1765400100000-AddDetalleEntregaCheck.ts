import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDetalleEntregaCheck1765400100000 implements MigrationInterface {
  name = 'AddDetalleEntregaCheck1765400100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Normalizar cualquier fila histórica inconsistente antes de aplicar la restricción
    await queryRunner.query(`
      UPDATE "detalle_pedido"
      SET "cantidad_entregada" = LEAST(GREATEST("cantidad_entregada", 0), "cantidad")
      WHERE "cantidad_entregada" < 0 OR "cantidad_entregada" > "cantidad"
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        ALTER TABLE "detalle_pedido"
          ADD CONSTRAINT "CHK_detalle_pedido_entrega_bounds"
          CHECK ("cantidad_entregada" >= 0 AND "cantidad_entregada" <= "cantidad");
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END
      $$;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "detalle_pedido" DROP CONSTRAINT IF EXISTS "CHK_detalle_pedido_entrega_bounds"',
    );
  }
}
