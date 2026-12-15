import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DetallePedido } from './entities/detalle-pedido.entity';
import { Producto } from '../producto/entities/producto.entity';
import { DetallePedidoService } from './detalle-pedido.service';
import { CuentaService } from '../cuenta/cuenta.service';
import { UpdateDetallePedidoDto } from './dto/update-detalle-pedido.dto';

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

  function deliveryManager() {
    const details = [1, 2].map((id) => ({
      id,
      cantidad: 2,
      cantidad_entregada: 0,
    }));
    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ cuentaId: 1 }),
      getRawMany: jest
        .fn()
        .mockResolvedValueOnce([
          { id: 1, cuentaId: 1 },
          { id: 2, cuentaId: 2 },
        ])
        .mockResolvedValue([
          { id: 1, estadoId: 3 },
          { id: 2, estadoId: 1 },
        ]),
    };
    const manager = {
      createQueryBuilder: jest.fn(() => qb),
      findOne: jest.fn(async (_entity, options) =>
        details.find((d) => d.id === options.where.id),
      ),
      save: jest.fn(),
      query: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(manager));
    return { manager, qb, details };
  }

  it('delivers a mixed paid and unpaid batch without financial writes', async () => {
    const { manager, details } = deliveryManager();
    await expect(
      service.bulkUpdateEntrega([
        { id: 1, cantidad_entregada: 1 },
        { id: 2, cantidad_entregada: 2 },
      ]),
    ).resolves.toEqual({ updated: 2 });
    expect(details.map((d) => d.cantidad_entregada)).toEqual([1, 2]);
    expect(manager.query).not.toHaveBeenCalled();
  });

  it('allows only delivery updates on a paid account', async () => {
    const { qb, manager, details } = deliveryManager();
    qb.getRawMany.mockReset().mockResolvedValue([{ id: 1, estadoId: 3 }]);
    await service.update(
      1,
      Object.assign(new UpdateDetallePedidoDto(), { cantidad_entregada: 1 }),
    );
    expect(details[0].cantidad_entregada).toBe(1);
    manager.save.mockClear();
    await expect(service.update(1, { cantidad: 5 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.update(1, { cantidad_entregada: 1, comentario: 'change' }),
    ).rejects.toThrow(BadRequestException);
    await expect(service.remove(1)).rejects.toThrow(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.query).not.toHaveBeenCalled();
  });

  it.each([-1, 3])(
    'rejects out of range delivery %s on paid accounts for both APIs',
    async (cantidad_entregada) => {
      const { qb, manager } = deliveryManager();
      await expect(
        service.bulkUpdateEntrega([{ id: 1, cantidad_entregada }]),
      ).rejects.toThrow(BadRequestException);
      qb.getRawMany.mockReset().mockResolvedValue([{ id: 1, estadoId: 3 }]);
      await expect(service.update(1, { cantidad_entregada })).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    },
  );

  it('requires active detail, account and order in both delivery queries', async () => {
    const { qb, manager } = deliveryManager();
    manager.findOne.mockResolvedValue(undefined);
    await expect(
      service.bulkUpdateEntrega([{ id: 1, cantidad_entregada: 1 }]),
    ).rejects.toThrow(NotFoundException);
    qb.getRawMany.mockReset().mockResolvedValue([{ id: 1, estadoId: 3 }]);
    await expect(service.update(1, { cantidad_entregada: 1 })).rejects.toThrow(
      NotFoundException,
    );
    expect(manager.findOne).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        where: {
          id: 1,
          D_E_L_E_T_E_D: false,
          cuenta: { D_E_L_E_T_E_D: false, pedido: { D_E_L_E_T_E_D: false } },
        },
      }),
    );
    expect(manager.save).not.toHaveBeenCalled();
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
