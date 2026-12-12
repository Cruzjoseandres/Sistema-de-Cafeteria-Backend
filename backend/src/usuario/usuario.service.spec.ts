import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Usuario } from './entities/usuario.entity';
import { Persona } from '../persona/entities/persona.entity';
import { UsuarioService } from './usuario.service';

describe('UsuarioService', () => {
  let service: UsuarioService;
  let transactionMock: jest.Mock;

  beforeEach(async () => {
    transactionMock = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsuarioService,
        { provide: getRepositoryToken(Usuario), useValue: {} },
        { provide: getRepositoryToken(Persona), useValue: {} },
        { provide: DataSource, useValue: { transaction: transactionMock } },
      ],
    }).compile();

    service = module.get<UsuarioService>(UsuarioService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('does not save persona changes when updating usuario fails due to duplicate username', async () => {
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 1,
          username: 'user1',
          persona: { id: 10, nombre: 'Original' },
          D_E_L_E_T_E_D: false,
        })
        .mockResolvedValueOnce({
          id: 2,
          username: 'taken',
          D_E_L_E_T_E_D: false,
        }),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(
      service.update(1, { nombre: 'NuevoNombre', username: 'taken' }),
    ).rejects.toThrow(ConflictException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });
});
