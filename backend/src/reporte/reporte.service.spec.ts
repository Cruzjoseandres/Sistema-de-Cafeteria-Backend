import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ReporteService } from './reporte.service';
import { Pedido } from '../pedido/entities/pedido.entity';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';

describe('ReporteService audit history', () => {
  const query = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({}),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };
  let service: ReporteService;
  const accountFind = jest.fn();
  const detailFind = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    accountFind.mockReset().mockResolvedValue([]);
    detailFind.mockReset().mockResolvedValue([]);
    const module = await Test.createTestingModule({
      providers: [
        ReporteService,
        {
          provide: getRepositoryToken(Pedido),
          useValue: {
            createQueryBuilder: jest.fn(() => query),
          },
        },
        {
          provide: getRepositoryToken(Cuenta),
          useValue: {
            createQueryBuilder: jest.fn(() => query),
            find: accountFind,
          },
        },
        {
          provide: getRepositoryToken(DetallePedido),
          useValue: {
            createQueryBuilder: jest.fn(() => query),
            find: detailFind,
          },
        },
      ],
    }).compile();
    service = module.get(ReporteService);
  });

  it('attributes deletions to the deleter and falls back to creator for historical rows', async () => {
    const creator = { persona: { nombre: 'Ana', apellido: 'Creadora' } };
    const deleter = { persona: { nombre: 'Luis', apellido: 'Administrador' } };
    query.getMany.mockResolvedValue([
      { id: 1, usuario: creator, eliminado_por: deleter },
      { id: 2, usuario: creator, eliminado_por: null },
      { id: 3, usuario: null, eliminado_por: null },
    ]);
    const result = await service.getPedidosEliminados();
    expect(result.map((row) => row.responsable)).toEqual([
      'Luis Administrador',
      'Ana Creadora',
      'Usuario Desconocido',
    ]);
    expect(query.leftJoinAndSelect).toHaveBeenCalledWith(
      'pedido.eliminado_por',
      'eliminado_por',
    );
  });

  it('returns all five Dec 14 payments before three Dec 13 orders, excluding Dec 12 deletions', async () => {
    query.getMany
      .mockResolvedValueOnce(
        Array.from({ length: 5 }, (_, i) => ({
          id: i + 1,
          total: 60,
          fecha_pago: new Date('2026-12-14T12:00:00Z'),
        })),
      )
      .mockResolvedValueOnce(
        Array.from({ length: 3 }, (_, i) => ({
          id: i + 6,
          estado: { nombre: 'ACTIVO' },
          created_at: new Date('2026-12-13T12:00:00Z'),
        })),
      )
      .mockResolvedValueOnce(
        Array.from({ length: 3 }, (_, i) => ({
          id: i + 9,
          updated_at: new Date('2026-12-12T12:00:00Z'),
        })),
      );
    const result = await service.getDashboardKpis();
    expect(result.recent_orders.map((row) => row.id)).toEqual([
      '#C0001',
      '#C0002',
      '#C0003',
      '#C0004',
      '#C0005',
      '#P0006',
      '#P0007',
      '#P0008',
    ]);
    expect(result.recent_orders.every((row) => !('date' in row))).toBe(true);
  });

  it('accepts stable open-state IDs and all seeded and legacy names in recent activity', async () => {
    query.getMany.mockResolvedValue([]);
    await service.getActividadReciente();
    expect(query.andWhere).toHaveBeenCalledWith(
      '(estado.id IN (:...activeStateIds) OR UPPER(estado.nombre) IN (:...estados))',
      {
        activeStateIds: [1, 2],
        estados: [
          'ACTIVO',
          'EN PROCESO',
          'PENDIENTE',
          'EN_PREPARACION',
          'LISTO',
        ],
      },
    );
  });

  it.each(['activity', 'dashboard'])(
    'includes canceled totals and products only in %s history, excluding them from sales',
    async (endpoint) => {
      const deletedOrder = {
        id: 9,
        D_E_L_E_T_E_D: true,
        updated_at: new Date('2026-12-15T12:00:00Z'),
      };
      const account = {
        id: 90,
        pedido: deletedOrder,
        total: 40,
        D_E_L_E_T_E_D: true,
      };
      const detail = {
        cuenta: account,
        cantidad: 2,
        producto: { nombre: 'Café' },
        D_E_L_E_T_E_D: true,
      };
      // Model TypeORM's OR predicates: a false-only query cannot return deleted rows.
      const matches = (where, row, relation) =>
        (Array.isArray(where) ? where : [where]).some(
          (clause) =>
            clause[relation].id.value.includes(row[relation].id) &&
            (clause.D_E_L_E_T_E_D === undefined ||
              clause.D_E_L_E_T_E_D === row.D_E_L_E_T_E_D),
        );
      accountFind.mockImplementation(async ({ where }) =>
        matches(where, account, 'pedido') ? [account] : [],
      );
      detailFind.mockImplementation(async ({ where }) =>
        matches(where, detail, 'cuenta') ? [detail] : [],
      );
      query.getMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([deletedOrder]);
      query.getRawOne.mockResolvedValue({});
      const result =
        endpoint === 'activity'
          ? await service.getActividadReciente()
          : await service.getDashboardKpis();
      const rows = Array.isArray(result) ? result : result.recent_orders;
      expect(rows).toEqual([
        expect.objectContaining({
          id: '#P0009',
          amount: 40,
          items: '[ELIMINADO] 2x Café',
          statusCode: 'ELIMINADO',
        }),
      ]);
      expect(accountFind.mock.calls[0][0].where[0].D_E_L_E_T_E_D).toBe(false);
      expect(detailFind.mock.calls[0][0].where[0].D_E_L_E_T_E_D).toBe(false);
      expect(query.where).toHaveBeenCalledWith('cuenta.D_E_L_E_T_E_D = false');
      expect(query.andWhere).toHaveBeenCalledWith(
        'pedido.D_E_L_E_T_E_D = false',
      );
      expect(query.andWhere).toHaveBeenCalledWith('cuenta.id_estado = 3');
      if (!Array.isArray(result)) {
        expect(result.total_sales_today).toBe(0);
        expect(result.orders_processed_today).toBe(0);
        expect(query.where).toHaveBeenCalledWith('dp.D_E_L_E_T_E_D = false');
      }
    },
  );

  it('labels both seeded active states as pending and paid accounts as paid', async () => {
    const date = new Date('2026-12-15T12:00:00Z');
    query.getMany
      .mockResolvedValueOnce([{ id: 30, total: 10, fecha_pago: date }])
      .mockResolvedValueOnce([
        { id: 1, estado: { id: 1, nombre: 'ACTIVO' }, created_at: date },
        { id: 2, estado: { id: 2, nombre: 'En Proceso' }, created_at: date },
      ])
      .mockResolvedValueOnce([]);
    const rows = await service.getActividadReciente();
    expect(rows.find((row) => row.id === '#P0001')?.statusCode).toBe(
      'PENDIENTE',
    );
    expect(rows.find((row) => row.id === '#P0002')?.statusCode).toBe(
      'PENDIENTE',
    );
    expect(rows.find((row) => row.id === '#C0030')?.statusCode).toBe('PAGADO');
  });
});
