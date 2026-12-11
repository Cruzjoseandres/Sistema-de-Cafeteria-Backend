import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { DataSource } from 'typeorm';
import { Pedido } from './entities/pedido.entity';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';
import { Mesa } from '../mesa/entities/mesa.entity';
import { PedidoService } from './pedido.service';

describe('PedidoService', () => {
  let service: PedidoService;
  let transactionMock: jest.Mock;

  beforeEach(async () => {
    transactionMock = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PedidoService,
        { provide: getRepositoryToken(Pedido), useValue: {} },
        { provide: getRepositoryToken(Cuenta), useValue: {} },
        { provide: getRepositoryToken(DetallePedido), useValue: {} },
        { provide: getRepositoryToken(Mesa), useValue: {} },
        { provide: CloudinaryService, useValue: {} },
        { provide: DataSource, useValue: { transaction: transactionMock } },
      ],
    }).compile();

    service = module.get<PedidoService>(PedidoService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects removing a pedido when at least one cuenta is already paid', async () => {
    let qbCall = 0;
    const mockManager = {
      createQueryBuilder: jest.fn().mockImplementation(() => {
        qbCall += 1;
        if (qbCall === 1) {
          return {
            setLock: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getOne: jest.fn().mockResolvedValue({ id: 42 }),
          };
        }
        return {
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          setLock: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue([{ id: 1, estadoId: 3 }]),
        };
      }),
      update: jest.fn(),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(service.remove(42, 'error de prueba')).rejects.toThrow(BadRequestException);
    expect(mockManager.update).not.toHaveBeenCalled();
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('rejects closing a pedido when unpaid cuentas still exist', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 42 }),
      }),
      findOne: jest.fn().mockResolvedValue({ id: 42, estado: { id: 1 } }),
      find: jest.fn().mockResolvedValue([
        { id: 1, estado: { id: 3 } },
        { id: 2, estado: { id: 1 } },
      ]),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(service.update(42, { id_estado: 3 })).rejects.toThrow(BadRequestException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });
});
