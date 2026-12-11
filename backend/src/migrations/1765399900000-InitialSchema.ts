import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1765399900000 implements MigrationInterface {
  name = 'InitialSchema1765399900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "estado" (
        "id" SERIAL PRIMARY KEY,
        "nombre" character varying NOT NULL,
        "ambito" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rol" (
        "id" SERIAL PRIMARY KEY,
        "nombre" character varying NOT NULL,
        "descripcion" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "persona" (
        "id" SERIAL PRIMARY KEY,
        "nombre" character varying NOT NULL,
        "apellido" character varying NOT NULL,
        "telefono" character varying,
        "email" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "usuario" (
        "id" SERIAL PRIMARY KEY,
        "username" character varying NOT NULL,
        "password" character varying NOT NULL,
        "id_persona" integer REFERENCES "persona"("id"),
        "id_rol" integer REFERENCES "rol"("id"),
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "categoria" (
        "id" SERIAL PRIMARY KEY,
        "nombre" character varying NOT NULL,
        "descripcion" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "producto" (
        "id" SERIAL PRIMARY KEY,
        "nombre" character varying NOT NULL,
        "precio" numeric(10,2) NOT NULL,
        "descripcion" character varying,
        "disponible" boolean NOT NULL DEFAULT true,
        "imagePaths" text,
        "id_categoria" integer REFERENCES "categoria"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "mesa" (
        "id" SERIAL PRIMARY KEY,
        "numero" integer NOT NULL,
        "capacidad" integer NOT NULL,
        "descripcion" character varying,
        "es_juntada" boolean NOT NULL DEFAULT false,
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "pedido" (
        "id" SERIAL PRIMARY KEY,
        "fecha_creacion" TIMESTAMP NOT NULL DEFAULT now(),
        "fecha_cierre" TIMESTAMP,
        "justificativo_eliminacion" character varying,
        "id_mesa" integer REFERENCES "mesa"("id"),
        "id_usuario" integer REFERENCES "usuario"("id"),
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "cuenta" (
        "id" SERIAL PRIMARY KEY,
        "nombre_cliente" character varying NOT NULL,
        "total" numeric(10,2) NOT NULL DEFAULT 0,
        "tipo_pago" character varying,
        "monto_pagado" numeric(10,2),
        "monto_cambio" numeric(10,2),
        "monto_efectivo" numeric(10,2),
        "monto_qr" numeric(10,2),
        "comprobantes" json,
        "fecha_pago" timestamptz,
        "id_pedido" integer REFERENCES "pedido"("id"),
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "detalle_pedido" (
        "id" SERIAL PRIMARY KEY,
        "cantidad" integer NOT NULL,
        "cantidad_entregada" integer NOT NULL DEFAULT 0,
        "precio_unitario" numeric(10,2),
        "subtotal" numeric(10,2) NOT NULL,
        "comentario" character varying,
        "id_cuenta" integer REFERENCES "cuenta"("id"),
        "id_producto" integer REFERENCES "producto"("id"),
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reserva" (
        "id" SERIAL PRIMARY KEY,
        "fecha_reserva" TIMESTAMP NOT NULL,
        "cantidad_personas" integer NOT NULL,
        "nombre_cliente" character varying NOT NULL,
        "telefono_cliente" character varying,
        "id_mesa" integer REFERENCES "mesa"("id"),
        "id_estado" integer REFERENCES "estado"("id"),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "D_E_L_E_T_E_D" boolean NOT NULL DEFAULT false
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "reserva"');
    await queryRunner.query('DROP TABLE IF EXISTS "detalle_pedido"');
    await queryRunner.query('DROP TABLE IF EXISTS "cuenta"');
    await queryRunner.query('DROP TABLE IF EXISTS "pedido"');
    await queryRunner.query('DROP TABLE IF EXISTS "mesa"');
    await queryRunner.query('DROP TABLE IF EXISTS "producto"');
    await queryRunner.query('DROP TABLE IF EXISTS "categoria"');
    await queryRunner.query('DROP TABLE IF EXISTS "usuario"');
    await queryRunner.query('DROP TABLE IF EXISTS "persona"');
    await queryRunner.query('DROP TABLE IF EXISTS "rol"');
    await queryRunner.query('DROP TABLE IF EXISTS "estado"');
  }
}
