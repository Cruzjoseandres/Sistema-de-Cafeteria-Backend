import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { DataSource } from 'typeorm';
import { Cuenta } from './entities/cuenta.entity';
import { CuentaService } from './cuenta.service';

describe('CuentaService', () => {
  let service: CuentaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CuentaService,
        { provide: getRepositoryToken(Cuenta), useValue: {} },
        { provide: CloudinaryService, useValue: {} },
        { provide: DataSource, useValue: {} },
      ],
    }).compile();

    service = module.get<CuentaService>(CuentaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
