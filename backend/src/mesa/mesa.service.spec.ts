import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Mesa } from './entities/mesa.entity';
import { MesaService } from './mesa.service';

describe('MesaService', () => {
  let service: MesaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MesaService,
        { provide: getRepositoryToken(Mesa), useValue: {} },
      ],
    }).compile();

    service = module.get<MesaService>(MesaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
