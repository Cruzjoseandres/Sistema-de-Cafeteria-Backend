import 'reflect-metadata';
import 'tsconfig-paths/register';
import { DataSource } from 'typeorm';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [__dirname + '/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  ssl:
    process.env.DB_SSL === 'false'
      ? false
      : process.env.DB_SSL_CA
        ? {
            rejectUnauthorized: true,
            ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n'),
          }
        : process.env.NODE_ENV === 'production' &&
            process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
          ? { rejectUnauthorized: true }
          : { rejectUnauthorized: false },
  extra: {
    max: parseInt(process.env.DB_POOL_MAX || '10', 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    statement_timeout: 30000,
    idle_in_transaction_session_timeout: 30000,
  },
});
