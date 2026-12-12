import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { PersonaModule } from './persona/persona.module';
import { UsuarioModule } from './usuario/usuario.module';
import { RolModule } from './rol/rol.module';
import { MesaModule } from './mesa/mesa.module';
import { PedidoModule } from './pedido/pedido.module';
import { CuentaModule } from './cuenta/cuenta.module';
import { EstadoModule } from './estado/estado.module';
import { CategoriaModule } from './categoria/categoria.module';
import { ProductoModule } from './producto/producto.module';
import { ReservaModule } from './reserva/reserva.module';
import { DetallePedidoModule } from './detalle-pedido/detalle-pedido.module';
import { AuthModule } from './auth/auth.module';
import { PublicModule } from './public/public.module';
import { ReporteModule } from './reporte/reporte.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { CsrfGuard } from './common/guards/csrf.guard';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        host: process.env.DB_HOST,
        port: parseInt(process.env.DB_PORT || '5432', 10),
        username: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize:
          process.env.NODE_ENV !== 'production' &&
          process.env.TYPEORM_SYNCHRONIZE !== 'false',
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
      }),
    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads/',
    }),
    PersonaModule,
    UsuarioModule,
    RolModule,
    MesaModule,
    PedidoModule,
    CuentaModule,
    EstadoModule,
    CategoriaModule,
    ProductoModule,
    ReservaModule,
    DetallePedidoModule,
    AuthModule,
    PublicModule,
    ReporteModule,
    CloudinaryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
