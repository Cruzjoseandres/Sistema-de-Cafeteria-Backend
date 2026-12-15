import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreateDetallePedidoDto } from './dto/create-detalle-pedido.dto';
import { UpdateDetallePedidoDto } from './dto/update-detalle-pedido.dto';
import { DetallePedido } from './entities/detalle-pedido.entity';
import { Producto } from '../producto/entities/producto.entity';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { CuentaService } from '../cuenta/cuenta.service';

@Injectable()
export class DetallePedidoService {
  constructor(
    @InjectRepository(DetallePedido)
    private detalleRepository: Repository<DetallePedido>,
    @InjectRepository(Producto)
    private productoRepository: Repository<Producto>,
    private cuentaService: CuentaService,
    private readonly dataSource: DataSource,
  ) {}

  private lockAccounts(manager: EntityManager, ids: number[]) {
    return manager
      .createQueryBuilder(Cuenta, 'cuenta')
      .select('cuenta.id', 'id')
      .addSelect('cuenta.id_estado', 'estadoId')
      .where({ id: In(ids), D_E_L_E_T_E_D: false })
      .orderBy('cuenta.id', 'ASC')
      .setLock('pessimistic_write')
      .getRawMany<{ id: number; estadoId: number | null }>();
  }

  async create(createDetallePedidoDto: CreateDetallePedidoDto) {
    return this.dataSource.transaction(async (manager) => {
      const cantidad = Number(createDetallePedidoDto.cantidad);
      if (cantidad < 1)
        throw new BadRequestException('La cantidad debe ser al menos 1');
      const [cuenta] = await this.lockAccounts(manager, [
        Number(createDetallePedidoDto.id_cuenta),
      ]);
      if (!cuenta) throw new NotFoundException('Cuenta no encontrada');
      if (cuenta.estadoId === 3)
        throw new BadRequestException('La cuenta ya fue pagada');
      const producto = await manager.findOne(Producto, {
        where: {
          id: Number(createDetallePedidoDto.id_producto),
          D_E_L_E_T_E_D: false,
          disponible: true,
        },
      });
      if (!producto)
        throw new BadRequestException(
          `Producto #${createDetallePedidoDto.id_producto} no está disponible`,
        );
      const detalle = await manager.save(
        DetallePedido,
        manager.create(DetallePedido, {
          cantidad,
          precio_unitario: Number(producto.precio),
          subtotal: Number(producto.precio) * cantidad,
          comentario: createDetallePedidoDto.comentario || '',
          cuenta: { id: cuenta.id } as any,
          producto: { id: producto.id } as any,
          estado: { id: 1 } as any,
        }),
      );
      await manager.query(
        'UPDATE cuenta SET total = COALESCE((SELECT SUM(subtotal) FROM detalle_pedido WHERE id_cuenta = $1 AND "D_E_L_E_T_E_D" = false), 0) WHERE id = $1',
        [cuenta.id],
      );
      return manager.findOne(DetallePedido, {
        where: { id: detalle.id, D_E_L_E_T_E_D: false },
        relations: ['producto', 'cuenta', 'estado'],
      });
    });
  }

  async createBulk(createDetallePedidoDtoArray: CreateDetallePedidoDto[]) {
    if (
      !createDetallePedidoDtoArray ||
      createDetallePedidoDtoArray.length === 0
    )
      return [];

    return this.dataSource.transaction(async (manager) => {
      const productIds = Array.from(
        new Set(createDetallePedidoDtoArray.map((d) => Number(d.id_producto))),
      );
      // Cargar productos en memoria para obviar múltiples queries
      const productos = await manager.find(Producto, {
        where: { id: In(productIds), D_E_L_E_T_E_D: false, disponible: true },
      });
      const productosMap = new Map(productos.map((p) => [p.id, p]));

      const detallesToInsert = createDetallePedidoDtoArray.map((dto) => {
        const producto = productosMap.get(Number(dto.id_producto));
        if (!producto) {
          throw new BadRequestException(
            `Producto #${dto.id_producto} no está disponible`,
          );
        }
        if (Number(dto.cantidad) < 1)
          throw new BadRequestException('La cantidad debe ser al menos 1');
        return {
          cantidad: Number(dto.cantidad),
          precio_unitario: Number(producto.precio),
          subtotal: Number(producto.precio) * Number(dto.cantidad),
          comentario: dto.comentario || '',
          cuenta: { id: Number(dto.id_cuenta) } as any,
          producto: { id: producto.id } as any,
          estado: { id: 1 } as any, // ACTIVO
        };
      });

      const cuentasIds = Array.from(
        new Set(createDetallePedidoDtoArray.map((d) => Number(d.id_cuenta))),
      );
      const cuentas = await this.lockAccounts(manager, cuentasIds);
      if (cuentas.length !== cuentasIds.length)
        throw new NotFoundException('Una o más cuentas no existen');
      if (cuentas.some((c) => c.estadoId === 3))
        throw new BadRequestException('La cuenta ya fue pagada');
      const detallesCreados = await manager.save(
        DetallePedido,
        detallesToInsert,
      );

      // Recalcular total de las cuentas involucradas solo una vez
      for (const cuentaId of cuentasIds) {
        await manager.query(
          'UPDATE cuenta SET total = COALESCE((SELECT SUM(subtotal) FROM detalle_pedido WHERE id_cuenta = $1 AND "D_E_L_E_T_E_D" = false), 0) WHERE id = $1',
          [cuentaId],
        );
      }

      return detallesCreados;
    });
  }

  async findByCuenta(idCuenta: number) {
    return this.detalleRepository.find({
      where: { cuenta: { id: idCuenta }, D_E_L_E_T_E_D: false },
      relations: ['producto', 'cuenta', 'estado'],
      order: { id: 'ASC' },
    });
  }

  async findAll() {
    return this.detalleRepository.find({
      where: { D_E_L_E_T_E_D: false },
      relations: ['producto', 'cuenta', 'estado'],
      order: { id: 'DESC' },
    });
  }

  async findOne(id: number) {
    const detalle = await this.detalleRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['producto', 'cuenta', 'estado'],
    });
    if (!detalle) {
      throw new NotFoundException(`Detalle #${id} no encontrado`);
    }
    return detalle;
  }

  async update(id: number, updateDetallePedidoDto: UpdateDetallePedidoDto) {
    const deliveryOnly =
      updateDetallePedidoDto.cantidad_entregada !== undefined &&
      Object.keys(updateDetallePedidoDto).every(
        (key) =>
          key === 'cantidad_entregada' ||
          updateDetallePedidoDto[key] === undefined,
      );
    return this.dataSource.transaction(async (manager) => {
      const ref = await manager
        .createQueryBuilder(DetallePedido, 'dp')
        .select('dp.id_cuenta', 'cuentaId')
        .where('dp.id = :id', { id })
        .andWhere('dp.D_E_L_E_T_E_D = false')
        .getRawOne<{ cuentaId: number }>();
      if (!ref?.cuentaId)
        throw new NotFoundException(`Detalle #${id} no encontrado`);
      const [cuenta] = await this.lockAccounts(manager, [Number(ref.cuentaId)]);
      if (!cuenta) throw new NotFoundException('Cuenta no encontrada');
      if (cuenta.estadoId === 3 && !deliveryOnly)
        throw new BadRequestException('La cuenta ya fue pagada');

      // Re-leer el detalle DESPUÉS de adquirir el bloqueo sobre la cuenta
      const detalle = await manager.findOne(DetallePedido, {
        where: {
          id,
          D_E_L_E_T_E_D: false,
          ...(deliveryOnly && {
            cuenta: { D_E_L_E_T_E_D: false, pedido: { D_E_L_E_T_E_D: false } },
          }),
        },
        relations: ['producto', 'cuenta'],
      });
      if (!detalle) throw new NotFoundException(`Detalle #${id} no encontrado`);

      const quantityChanged = updateDetallePedidoDto.cantidad !== undefined;
      const finalCantidad = quantityChanged
        ? Number(updateDetallePedidoDto.cantidad)
        : Number(detalle.cantidad);
      if (finalCantidad < 1)
        throw new BadRequestException('La cantidad debe ser al menos 1');

      const finalEntregada =
        updateDetallePedidoDto.cantidad_entregada !== undefined
          ? Number(updateDetallePedidoDto.cantidad_entregada)
          : Number(detalle.cantidad_entregada || 0);
      if (
        !Number.isInteger(finalEntregada) ||
        finalEntregada < 0 ||
        finalEntregada > finalCantidad
      ) {
        throw new BadRequestException(
          'La cantidad entregada debe estar entre 0 y la cantidad solicitada',
        );
      }

      if (quantityChanged) {
        detalle.cantidad = finalCantidad;
        detalle.subtotal =
          Number(detalle.precio_unitario ?? Number(detalle.producto.precio)) *
          detalle.cantidad;
      }
      if (updateDetallePedidoDto.comentario !== undefined)
        detalle.comentario = updateDetallePedidoDto.comentario;
      if (updateDetallePedidoDto.cantidad_entregada !== undefined) {
        detalle.cantidad_entregada = finalEntregada;
      }
      await manager.save(detalle);
      if (quantityChanged)
        await manager.query(
          'UPDATE cuenta SET total = COALESCE((SELECT SUM(subtotal) FROM detalle_pedido WHERE id_cuenta = $1 AND "D_E_L_E_T_E_D" = false), 0) WHERE id = $1',
          [cuenta.id],
        );
      return manager.findOne(DetallePedido, {
        where: { id },
        relations: ['producto', 'cuenta', 'estado'],
      });
    });
  }

  async bulkUpdateEntrega(items: { id: number; cantidad_entregada: number }[]) {
    if (!items || items.length === 0) return { updated: 0 };
    return this.dataSource.transaction(async (manager) => {
      const detailIds = Array.from(new Set(items.map((i) => Number(i.id))));
      const refs = await manager
        .createQueryBuilder(DetallePedido, 'dp')
        .select('dp.id', 'id')
        .addSelect('dp.id_cuenta', 'cuentaId')
        .where('dp.id IN (:...detailIds)', { detailIds })
        .andWhere('dp.D_E_L_E_T_E_D = false')
        .getRawMany<{ id: number; cuentaId: number }>();

      const refMap = new Map(
        refs.map((r) => [Number(r.id), Number(r.cuentaId)]),
      );
      for (const id of detailIds) {
        if (!refMap.has(id))
          throw new NotFoundException(`Detalle #${id} no encontrado`);
      }

      // Bloquear TODAS las cuentas involucradas en orden ascendente ANTES de leer detalles
      const uniqueCuentaIds = Array.from(
        new Set(refs.map((r) => Number(r.cuentaId))),
      ).sort((a, b) => a - b);
      const lockedAccounts = await this.lockAccounts(manager, uniqueCuentaIds);
      const accountEstadoMap = new Map(
        lockedAccounts.map((c) => [Number(c.id), Number(c.estadoId)]),
      );

      for (const { id, cantidad_entregada } of items) {
        const cuentaId = refMap.get(Number(id))!;
        if (!accountEstadoMap.has(cuentaId))
          throw new NotFoundException('Cuenta no encontrada');
        const detalle = await manager.findOne(DetallePedido, {
          where: {
            id: Number(id),
            D_E_L_E_T_E_D: false,
            cuenta: { D_E_L_E_T_E_D: false, pedido: { D_E_L_E_T_E_D: false } },
          },
        });
        if (!detalle)
          throw new NotFoundException(`Detalle #${id} no encontrado`);
        const delivered = Number(cantidad_entregada);
        if (
          !Number.isInteger(delivered) ||
          delivered < 0 ||
          delivered > detalle.cantidad
        )
          throw new BadRequestException(
            'La cantidad entregada debe estar entre 0 y la cantidad solicitada',
          );
        detalle.cantidad_entregada = delivered;
        await manager.save(detalle);
      }
      return { updated: items.length };
    });
  }

  async remove(id: number) {
    return this.dataSource.transaction(async (manager) => {
      const ref = await manager
        .createQueryBuilder(DetallePedido, 'dp')
        .select('dp.id_cuenta', 'cuentaId')
        .where('dp.id = :id', { id })
        .andWhere('dp.D_E_L_E_T_E_D = false')
        .getRawOne<{ cuentaId: number }>();
      if (!ref?.cuentaId)
        throw new NotFoundException(`Detalle #${id} no encontrado`);
      const [cuenta] = await this.lockAccounts(manager, [Number(ref.cuentaId)]);
      if (!cuenta) throw new NotFoundException('Cuenta no encontrada');
      if (cuenta.estadoId === 3)
        throw new BadRequestException('La cuenta ya fue pagada');

      const detalle = await manager.findOne(DetallePedido, {
        where: { id, D_E_L_E_T_E_D: false },
      });
      if (!detalle) throw new NotFoundException(`Detalle #${id} no encontrado`);
      detalle.D_E_L_E_T_E_D = true;
      await manager.save(detalle);
      await manager.query(
        'UPDATE cuenta SET total = COALESCE((SELECT SUM(subtotal) FROM detalle_pedido WHERE id_cuenta = $1 AND "D_E_L_E_T_E_D" = false), 0) WHERE id = $1',
        [cuenta.id],
      );
      return { message: `Detalle #${id} eliminado` };
    });
  }

  private async recalcularTotalCuenta(idCuenta: number) {
    const detalles = await this.detalleRepository.find({
      where: { cuenta: { id: idCuenta }, D_E_L_E_T_E_D: false },
    });
    const total = detalles.reduce((sum, d) => sum + Number(d.subtotal), 0);
    await this.cuentaService.updateTotal(idCuenta, total);
  }
}
