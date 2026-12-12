import 'reflect-metadata';
import 'tsconfig-paths/register';
import * as bcrypt from 'bcrypt';
import dataSource from './data-source';

export async function runSeed(): Promise<void> {
  const initializedHere = !dataSource.isInitialized;
  if (initializedHere) {
    await dataSource.initialize();
  }

  try {
    await dataSource.transaction(async (manager) => {
      // 1. Asegurar estados base con IDs explícitos (1, 2, 3) y sincronizar secuencia
      await manager.query(`
        INSERT INTO "estado" ("id", "nombre", "ambito", "descripcion")
        VALUES
          (1, 'Activo', 'GENERAL', 'Estado inicial / abierto / activo'),
          (2, 'En Proceso', 'GENERAL', 'En preparación o curso'),
          (3, 'Cerrado', 'GENERAL', 'Pagado / finalizado')
        ON CONFLICT ("id") DO NOTHING
      `);
      await manager.query(`
        SELECT setval(
          pg_get_serial_sequence('estado', 'id'),
          GREATEST((SELECT COALESCE(MAX("id"), 1) FROM "estado"), 3)
        )
      `);

      // 2. Asegurar roles base (ADMINISTRADOR y MESERO)
      for (const roleName of ['ADMINISTRADOR', 'MESERO']) {
        const existingRole = await manager.query(
          `SELECT "id" FROM "rol" WHERE LOWER("nombre") = LOWER($1) AND "D_E_L_E_T_E_D" = false LIMIT 1`,
          [roleName],
        );
        if (!existingRole.length) {
          await manager.query(
            `INSERT INTO "rol" ("nombre", "id_estado") VALUES ($1, 1)`,
            [roleName],
          );
        }
      }

      // 3. Asegurar mesa especial PARA LLEVAR (numero = 0)
      const existingMesa = await manager.query(
        `SELECT "id" FROM "mesa" WHERE "numero" = 0 AND "D_E_L_E_T_E_D" = false LIMIT 1`,
      );
      if (!existingMesa.length) {
        await manager.query(
          `INSERT INTO "mesa" ("numero", "capacidad", "descripcion", "es_juntada", "id_estado")
           VALUES (0, 99, 'PARA LLEVAR', true, 1)`,
        );
      }

      // 4. Asegurar usuario ADMINISTRADOR inicial si no existe ninguno activo
      const existingAdmin = await manager.query(`
        SELECT u."id"
        FROM "usuario" u
        INNER JOIN "rol" r ON r."id" = u."id_rol"
        WHERE u."D_E_L_E_T_E_D" = false
          AND r."D_E_L_E_T_E_D" = false
          AND LOWER(r."nombre") = 'administrador'
        LIMIT 1
      `);

      if (!existingAdmin.length) {
        const adminUsername = (process.env.SEED_ADMIN_USERNAME || '').trim();
        const adminPassword = (process.env.SEED_ADMIN_PASSWORD || '').trim();

        if (!adminUsername || !adminPassword) {
          const msg =
            'Omitiendo creación de administrador inicial: defina SEED_ADMIN_USERNAME y SEED_ADMIN_PASSWORD explícitamente.';
          if (process.env.NODE_ENV === 'production') {
            throw new Error(msg);
          }
          console.warn(msg);
          return;
        }

        if (adminPassword.length < 10) {
          throw new Error(
            'SEED_ADMIN_PASSWORD debe tener al menos 10 caracteres.',
          );
        }

        const adminRoles = await manager.query(
          `SELECT "id" FROM "rol" WHERE LOWER("nombre") = 'administrador' AND "D_E_L_E_T_E_D" = false ORDER BY "id" ASC LIMIT 1`,
        );
        if (!adminRoles.length) {
          throw new Error(
            'No se pudo resolver el rol ADMINISTRADOR durante el seed',
          );
        }

        const hashedPassword = await bcrypt.hash(adminPassword, 10);

        const insertedPersona = await manager.query(
          `INSERT INTO "persona" ("nombre", "apellido", "telefono", "email", "id_estado")
           VALUES ($1, $2, $3, $4, 1)
           RETURNING "id"`,
          ['Administrador', 'Sistema', '', 'admin@cafeteria.local'],
        );

        await manager.query(
          `INSERT INTO "usuario" ("username", "password", "id_persona", "id_rol", "id_estado")
           VALUES ($1, $2, $3, $4, 1)`,
          [
            adminUsername,
            hashedPassword,
            insertedPersona[0].id,
            adminRoles[0].id,
          ],
        );
      }
    });

    console.log('Seed completado de forma idempotente.');
  } finally {
    if (initializedHere && dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('Error al ejecutar seed:', err);
    process.exit(1);
  });
}
