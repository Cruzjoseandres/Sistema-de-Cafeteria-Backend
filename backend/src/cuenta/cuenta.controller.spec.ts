import { Test, TestingModule } from '@nestjs/testing';
import { CuentaController } from './cuenta.controller';
import { CuentaService } from './cuenta.service';

describe('CuentaController', () => {
  let controller: CuentaController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CuentaController],
      providers: [{ provide: CuentaService, useValue: {} }],
    }).compile();

    controller = module.get<CuentaController>(CuentaController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
