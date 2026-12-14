import { Test, TestingModule } from '@nestjs/testing';
import { PedidoController } from './pedido.controller';
import { PedidoService } from './pedido.service';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PedidoController', () => {
  let controller: PedidoController;
  let app: INestApplication;
  const service = { remove: jest.fn().mockResolvedValue({ id: 42 }) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PedidoController],
      providers: [{ provide: PedidoService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = { userId: 7 };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PedidoController>(PedidoController);
    service.remove.mockClear();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it.each([
    {},
    { justificativo: '' },
    { justificativo: '   ' },
    { justificativo: ' a ' },
    { justificativo: 'x'.repeat(501) },
    { justificativo: 123 },
    { justificativo: null },
    { justificativo: [] },
  ])('rejects invalid deletion body %j with HTTP 400', async (body) => {
    await request(app.getHttpServer())
      .delete('/pedido/42')
      .send(body)
      .expect(400);
    expect(service.remove).not.toHaveBeenCalled();
  });

  it('trims the reason and passes the authenticated deleter', async () => {
    await request(app.getHttpServer())
      .delete('/pedido/42')
      .send({ justificativo: '  Pedido duplicado  ' })
      .expect(200);
    expect(service.remove).toHaveBeenCalledWith(42, 'Pedido duplicado', 7);
  });
});
