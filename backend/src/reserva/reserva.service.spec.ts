import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { ReservaService } from './reserva.service';
import { Reserva } from './entities/reserva.entity';

describe('ReservaService', () => {
  let service: ReservaService;
  let repoMock: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
  };

  beforeEach(async () => {
    repoMock = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservaService,
        { provide: getRepositoryToken(Reserva), useValue: repoMock },
      ],
    }).compile();

    service = module.get<ReservaService>(ReservaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates and persists a reserva with defaults and returns hydrated entity', async () => {
    const dto = {
      nombre_cliente: 'María López',
      telefono: '70012345',
      fecha_reserva: '2026-12-20T19:00:00.000Z',
      id_mesa: 3,
    };
    const draft = {
      nombre_cliente: dto.nombre_cliente,
      telefono: dto.telefono,
      fecha_reserva: new Date(dto.fecha_reserva),
      cantidad_personas: 1,
      mesa: { id: 3 },
      estado: { id: 1 },
    };
    const hydrated = { id: 10, ...draft, D_E_L_E_T_E_D: false };

    repoMock.create.mockReturnValue(draft);
    repoMock.save.mockResolvedValue({ id: 10, ...draft });
    repoMock.findOne.mockResolvedValue(hydrated);

    const result = await service.create(dto);

    expect(repoMock.create).toHaveBeenCalledWith(draft);
    expect(repoMock.save).toHaveBeenCalledWith(draft);
    expect(repoMock.findOne).toHaveBeenCalledWith({
      where: { id: 10, D_E_L_E_T_E_D: false },
      relations: ['mesa', 'estado'],
    });
    expect(result).toEqual(hydrated);
  });

  it('returns an existing reserva in findOne and throws NotFoundException when missing', async () => {
    const existing = { id: 5, nombre_cliente: 'Carlos', D_E_L_E_T_E_D: false };
    repoMock.findOne
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(null);

    await expect(service.findOne(5)).resolves.toEqual(existing);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('soft-deletes a reserva in remove', async () => {
    const existing = { id: 7, nombre_cliente: 'Ana', D_E_L_E_T_E_D: false };
    repoMock.findOne.mockResolvedValue(existing);
    repoMock.save.mockResolvedValue({ ...existing, D_E_L_E_T_E_D: true });

    const res = await service.remove(7);

    expect(existing.D_E_L_E_T_E_D).toBe(true);
    expect(repoMock.save).toHaveBeenCalledWith(existing);
    expect(res).toEqual({ message: 'Reserva #7 eliminada' });
  });
});
