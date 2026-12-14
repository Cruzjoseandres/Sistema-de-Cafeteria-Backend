import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPedidoEliminadoPor1765400400000 implements MigrationInterface {
  name = 'AddPedidoEliminadoPor1765400400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "pedido" ADD COLUMN IF NOT EXISTS "eliminado_por_id" integer
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'FK_pedido_eliminado_por'
            AND conrelid = 'pedido'::regclass
        ) THEN
          ALTER TABLE "pedido" ADD CONSTRAINT "FK_pedido_eliminado_por"
            FOREIGN KEY ("eliminado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL;
        END IF;
      END $$
    `);
  }

  async down(_queryRunner: QueryRunner): Promise<void> {
    throw new Error(
      'Reversión bloqueada: AddPedidoEliminadoPor preserva el historial de auditoría.',
    );
  }
}
