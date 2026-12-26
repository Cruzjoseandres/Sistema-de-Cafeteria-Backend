import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { UpdatePedidoDto } from './dto/update-pedido.dto';
import { createHash } from 'crypto';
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
  let pedidoRepository: { createQueryBuilder: jest.Mock };
  let detalleRepository: { createQueryBuilder: jest.Mock };
  let summaryQuery: Record<string, jest.Mock>;

  beforeEach(async () => {
    transactionMock = jest.fn();
    pedidoRepository = { createQueryBuilder: jest.fn() };
    summaryQuery = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    detalleRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(summaryQuery),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PedidoService,
        { provide: getRepositoryToken(Pedido), useValue: pedidoRepository },
        { provide: getRepositoryToken(Cuenta), useValue: {} },
        {
          provide: getRepositoryToken(DetallePedido),
          useValue: detalleRepository,
        },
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

  describe.each(['findAll', 'findMisPedidos'] as const)(
    '%s delivery summary',
    (method) => {
      const list = (service: PedidoService) =>
        method === 'findAll'
          ? service.findAll(true)
          : service.findMisPedidos(7);

      const mockOrders = (pedidos: unknown[]) => {
        pedidoRepository.createQueryBuilder.mockReturnValue({
          leftJoinAndSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue(pedidos),
        });
      };

      it('skips the aggregation for an empty listing', async () => {
        mockOrders([]);
        expect(await list(service)).toEqual([]);
        expect(detalleRepository.createQueryBuilder).not.toHaveBeenCalled();
      });

      it('attaches numeric counts for partial, fully delivered and empty orders in one batch', async () => {
        const pedidos = [
          { id: 10, cuentas: [{ id: 1 }], estado: { id: 1 } },
          { id: 11, cuentas: [{ id: 2 }] },
          { id: 12, cuentas: [] },
        ];
        mockOrders(pedidos);
        summaryQuery.getRawMany.mockResolvedValue([
          {
            pedido_id: '10',
            total_items: '8',
            items_pendientes_entrega: '3',
            primera_entrega_pendiente_at: new Date('2026-12-26T10:25:00Z'),
          },
          {
            pedido_id: '11',
            total_items: '4',
            items_pendientes_entrega: '0',
            primera_entrega_pendiente_at: null,
          },
        ]);

        const result = await list(service);
        expect(result).toBe(pedidos);
        expect(result).toEqual([
          {
            id: 10,
            cuentas: [{ id: 1 }],
            estado: { id: 1 },
            total_items: 8,
            items_pendientes_entrega: 3,
            tiene_entrega_pendiente: true,
            primera_entrega_pendiente_at: '2026-12-26T10:25:00.000Z',
          },
          {
            id: 11,
            cuentas: [{ id: 2 }],
            total_items: 4,
            items_pendientes_entrega: 0,
            tiene_entrega_pendiente: false,
            primera_entrega_pendiente_at: null,
          },
          {
            id: 12,
            cuentas: [],
            total_items: 0,
            items_pendientes_entrega: 0,
            tiene_entrega_pendiente: false,
            primera_entrega_pendiente_at: null,
          },
        ]);
        expect(detalleRepository.createQueryBuilder).toHaveBeenCalledTimes(1);
        expect(summaryQuery.getRawMany).toHaveBeenCalledTimes(1);
        expect(summaryQuery.innerJoin).toHaveBeenCalledWith(
          'detalle.cuenta',
          'cuenta',
        );
        expect(summaryQuery.where).toHaveBeenCalledWith(
          'cuenta.id_pedido IN (:...pedidoIds)',
          { pedidoIds: [10, 11, 12] },
        );
        expect(summaryQuery.andWhere).toHaveBeenCalledWith(
          'cuenta.D_E_L_E_T_E_D = false',
        );
        expect(summaryQuery.andWhere).toHaveBeenCalledWith(
          'detalle.D_E_L_E_T_E_D = false',
        );
        expect(summaryQuery.groupBy).toHaveBeenCalledWith('cuenta.id_pedido');
        expect(summaryQuery.addSelect).toHaveBeenCalledWith(
          'COALESCE(SUM(detalle.cantidad), 0)',
          'total_items',
        );
        expect(summaryQuery.addSelect).toHaveBeenCalledWith(
          'COALESCE(SUM(GREATEST(detalle.cantidad - COALESCE(detalle.cantidad_entregada, 0), 0)), 0)',
          'items_pendientes_entrega',
        );
        expect(summaryQuery.addSelect).toHaveBeenCalledWith(
          'MIN(CASE WHEN detalle.cantidad > COALESCE(detalle.cantidad_entregada, 0) THEN CASE WHEN COALESCE(detalle.cantidad_entregada, 0) > 0 THEN GREATEST(detalle.created_at, COALESCE(detalle.updated_at, detalle.created_at)) ELSE detalle.created_at END END)',
          'primera_entrega_pendiente_at',
        );
      });
    },
  );

  it('limits the opt-in listing to active orders', async () => {
    const query = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    pedidoRepository.createQueryBuilder.mockReturnValue(query);
    await service.findAll(true);
    expect(query.andWhere).toHaveBeenCalledWith(
      'pedido.id_estado IN (:...activeStateIds)',
      { activeStateIds: [1, 2] },
    );
  });

  it('records a deleter different from the creator in the deletion transaction', async () => {
    const pedido = { id: 42, usuario: { id: 1 } };
    const query = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(pedido),
      getRawMany: jest.fn().mockResolvedValue([{ id: 5, estadoId: 1 }]),
    };
    const manager = {
      createQueryBuilder: jest.fn().mockReturnValue(query),
      update: jest.fn(),
      save: jest.fn((entity) => entity),
    };
    transactionMock.mockImplementation(async (cb) => cb(manager));
    const result = await service.remove(42, '  Duplicado  ', 7);
    expect(result).toEqual(
      expect.objectContaining({
        usuario: { id: 1 },
        eliminado_por: { id: 7 },
        D_E_L_E_T_E_D: true,
        justificativo_eliminacion: 'Duplicado',
      }),
    );
    expect(manager.save).toHaveBeenCalledWith(pedido);
    expect(manager.update).toHaveBeenCalledTimes(2);
  });

  it.each(['findAll', 'findMisPedidos'] as const)(
    '%s excludes deleted cuentas in the left join while preserving pedido filters and relations',
    async (method) => {
      const pedidos = [{ id: 42, cuentas: [] }];
      const queryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(pedidos),
      };
      pedidoRepository.createQueryBuilder.mockReturnValue(queryBuilder);

      const result = await (method === 'findAll'
        ? service.findAll()
        : service.findMisPedidos(7));

      expect(pedidoRepository.createQueryBuilder).toHaveBeenCalledWith(
        'pedido',
      );
      expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'pedido.cuentas',
        'cuentas',
        'cuentas.D_E_L_E_T_E_D = false',
      );
      for (const [relation, alias] of [
        ['pedido.mesa', 'mesa'],
        ['pedido.usuario', 'usuario'],
        ['usuario.persona', 'persona'],
        ['pedido.estado', 'estado'],
      ]) {
        expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
          relation,
          alias,
        );
      }
      expect(queryBuilder.where).toHaveBeenCalledTimes(1);
      expect(queryBuilder.where).toHaveBeenCalledWith(
        'pedido.D_E_L_E_T_E_D = false',
      );
      if (method === 'findMisPedidos') {
        expect(queryBuilder.andWhere).toHaveBeenCalledTimes(1);
        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'usuario.id = :userId',
          { userId: 7 },
        );
      } else {
        expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      }
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'pedido.created_at',
        'DESC',
      );
      expect(queryBuilder.getMany).toHaveBeenCalledTimes(1);
      expect(result).toBe(pedidos);
    },
  );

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

    await expect(service.remove(42, 'error de prueba', 7)).rejects.toThrow(
      BadRequestException,
    );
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

    await expect(service.update(42, { id_estado: 3 })).rejects.toThrow(
      BadRequestException,
    );
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('rejects reopening a closed pedido', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 42 }),
      }),
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 42, estado: { id: 3 }, mesa: { id: 7 } }),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(service.update(42, { id_estado: 1 })).rejects.toThrow(
      BadRequestException,
    );
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('preserves id_mesa (number and null) through global ValidationPipe on CreatePedidoDto and UpdatePedidoDto', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    });

    const created = await pipe.transform(
      { id_mesa: 7, id_usuario: 1 },
      { type: 'body', metatype: CreatePedidoDto },
    );
    expect(created).toEqual({ id_mesa: 7, id_usuario: 1 });

    const createdNull = await pipe.transform(
      { id_mesa: null, id_usuario: 1 },
      { type: 'body', metatype: CreatePedidoDto },
    );
    expect(createdNull).toEqual({ id_mesa: null, id_usuario: 1 });

    const moved = await pipe.transform(
      { id_mesa: 8 },
      { type: 'body', metatype: UpdatePedidoDto },
    );
    expect(moved).toEqual({ id_mesa: 8 });

    await expect(
      pipe.transform(
        { id_mesa: 1.5 },
        { type: 'body', metatype: UpdatePedidoDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects syncDraft when MESERO tries to delete an existing cuenta', async () => {
    await expect(
      service.syncDraft(42, { deletedCuentaIds: [5] }, 'MESERO', 'key-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('returns persisted idempotency_key response on syncDraft retry with matching request_hash', async () => {
    const dto = { newCuentas: [{ tempId: -1, nombre_cliente: 'Cliente A' }] };
    const matchingHash = createHash('sha256')
      .update(JSON.stringify(dto))
      .digest('hex');
    const persisted = {
      cuentaIdMap: { [-1]: 77 },
      cuentas: [{ id: 77 }],
      detallesPorCuenta: { 77: [] },
    };
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 42 }),
      }),
      query: jest
        .fn()
        .mockResolvedValue([
          { response: persisted, request_hash: matchingHash },
        ]),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    const res = await service.syncDraft(42, dto, 'MESERO', 'retry-key-123');
    expect(res).toEqual(persisted);
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('throws ConflictException on syncDraft when idempotency_key is reused with different payload', async () => {
    const originalDto = {
      newCuentas: [{ tempId: -1, nombre_cliente: 'Cliente A' }],
    };
    const differentDto = {
      newCuentas: [{ tempId: -1, nombre_cliente: 'Cliente B' }],
    };
    const originalHash = createHash('sha256')
      .update(JSON.stringify(originalDto))
      .digest('hex');
    const persisted = {
      cuentaIdMap: { [-1]: 77 },
      cuentas: [{ id: 77 }],
      detallesPorCuenta: { 77: [] },
    };
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 42 }),
      }),
      query: jest
        .fn()
        .mockResolvedValue([
          { response: persisted, request_hash: originalHash },
        ]),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(
      service.syncDraft(42, differentDto, 'MESERO', 'retry-key-123'),
    ).rejects.toThrow(ConflictException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });
});
