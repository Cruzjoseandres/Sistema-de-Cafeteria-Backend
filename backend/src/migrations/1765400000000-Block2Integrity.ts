import { MigrationInterface, QueryRunner } from 'typeorm';

export class Block2Integrity1765400000000 implements MigrationInterface {
  name = 'Block2Integrity1765400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "cuenta" ADD COLUMN IF NOT EXISTS "fecha_pago" timestamptz');
    await queryRunner.query('ALTER TABLE "detalle_pedido" ADD COLUMN IF NOT EXISTS "precio_unitario" numeric(10,2)');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UQ_usuario_username_active" ON "usuario" ("username") WHERE "D_E_L_E_T_E_D" = false');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UQ_mesa_numero_active" ON "mesa" ("numero") WHERE "D_E_L_E_T_E_D" = false');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_cuenta_pedido" ON "cuenta" ("id_pedido")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_detalle_cuenta" ON "detalle_pedido" ("id_cuenta")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_detalle_producto" ON "detalle_pedido" ("id_producto")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_pedido_mesa" ON "pedido" ("id_mesa")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_pedido_usuario" ON "pedido" ("id_usuario")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_producto_categoria" ON "producto" ("id_categoria")');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_reserva_mesa" ON "reserva" ("id_mesa")');
    await queryRunner.query(`DO $$ BEGIN ALTER TABLE "detalle_pedido" ADD CONSTRAINT "CHK_detalle_pedido_entrega_bounds" CHECK ("cantidad_entregada" >= 0 AND "cantidad_entregada" <= "cantidad"); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "detalle_pedido" DROP CONSTRAINT IF EXISTS "CHK_detalle_pedido_entrega_bounds"');
    for (const index of ['IDX_reserva_mesa', 'IDX_producto_categoria', 'IDX_pedido_usuario', 'IDX_pedido_mesa', 'IDX_detalle_producto', 'IDX_detalle_cuenta', 'IDX_cuenta_pedido', 'UQ_mesa_numero_active', 'UQ_usuario_username_active']) {
      await queryRunner.query(`DROP INDEX IF EXISTS "${index}"`);
    }
    await queryRunner.query('ALTER TABLE "detalle_pedido" DROP COLUMN IF EXISTS "precio_unitario"');
    await queryRunner.query('ALTER TABLE "cuenta" DROP COLUMN IF EXISTS "fecha_pago"');
  }
}
