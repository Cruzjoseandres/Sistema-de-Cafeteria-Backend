import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DetallePedido } from './entities/detalle-pedido.entity';
import { Producto } from '../producto/entities/producto.entity';
import { DetallePedidoService } from './detalle-pedido.service';
import { CuentaService } from '../cuenta/cuenta.service';

describe('DetallePedidoService', () => {
  let service: DetallePedidoService;
  let transactionMock: jest.Mock;

  beforeEach(async () => {
    transactionMock = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DetallePedidoService,
        { provide: getRepositoryToken(DetallePedido), useValue: {} },
        { provide: getRepositoryToken(Producto), useValue: {} },
        { provide: CuentaService, useValue: {} },
        { provide: DataSource, useValue: { transaction: transactionMock } },
      ],
    }).compile();

    service = module.get<DetallePedidoService>(DetallePedidoService);
  });

  it('rejects reducing cantidad below already-delivered cantidad_entregada', async () => {
    let qbCall = 0;
    const mockManager = {
      findOne: jest.fn().mockResolvedValue({
        id: 5,
        cantidad: 3,
        cantidad_entregada: 3,
        precio_unitario: 10,
        producto: { precio: 10 },
        cuenta: { id: 1 },
      }),
      createQueryBuilder: jest.fn().mockImplementation(() => {
        qbCall += 1;
        if (qbCall === 1) {
          return {
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getRawOne: jest.fn().mockResolvedValue({ cuentaId: 1 }),
          };
        }
        return {
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          setLock: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue([{ id: 1, estadoId: 1 }]),
        };
      }),
      query: jest.fn().mockResolvedValue([{ id: 1, estadoId: 1 }]),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(service.update(5, { cantidad: 2 })).rejects.toThrow(
      BadRequestException,
    );
    expect(mockManager.save).not.toHaveBeenCalled();
  });
});
