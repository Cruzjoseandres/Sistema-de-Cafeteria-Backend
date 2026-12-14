import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ReporteService } from './reporte.service';
import { Pedido } from '../pedido/entities/pedido.entity';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';

describe('ReporteService audit history', () => {
  const query = {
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
