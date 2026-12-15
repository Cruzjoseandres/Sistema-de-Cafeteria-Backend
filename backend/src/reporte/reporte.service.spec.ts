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

  beforeEach(async () => {
    jest.clearAllMocks();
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
            find: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: getRepositoryToken(DetallePedido),
          useValue: {
            createQueryBuilder: jest.fn(() => query),
            find: jest.fn().mockResolvedValue([]),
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
});
