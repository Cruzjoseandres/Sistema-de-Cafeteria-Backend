import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Not, Repository } from 'typeorm';
import { Pedido } from './entities/pedido.entity';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';
import { Mesa } from '../mesa/entities/mesa.entity';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { UpdatePedidoDto } from './dto/update-pedido.dto';
import { SyncDraftDto } from './dto/sync-draft.dto';
import { Producto } from '../producto/entities/producto.entity';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
/* eslint-disable @typescript-eslint/no-require-imports */
const PdfPrinter = require('pdfmake/js/Printer').default;
const virtualfs = require('pdfmake/js/virtual-fs').default;
const URLResolver = require('pdfmake/js/URLResolver').default;
/* eslint-enable @typescript-eslint/no-require-imports */

@Injectable()
export class PedidoService {
  constructor(
    @InjectRepository(Pedido)
    private readonly pedidoRepository: Repository<Pedido>,
    @InjectRepository(Cuenta)
    private readonly cuentaRepository: Repository<Cuenta>,
    @InjectRepository(DetallePedido)
    private readonly detallePedidoRepository: Repository<DetallePedido>,
    @InjectRepository(Mesa)
    private readonly mesaRepository: Repository<Mesa>,
    private readonly cloudinaryService: CloudinaryService,
    private readonly dataSource: DataSource,
  ) {}

  async create(createPedidoDto: CreatePedidoDto) {
    return this.dataSource.transaction(async (manager) => {
      const mesaId = Number(createPedidoDto.id_mesa);
      if (
        createPedidoDto.id_mesa !== undefined &&
        createPedidoDto.id_mesa !== null &&
        mesaId !== 0
      ) {
        const mesa = await manager
          .createQueryBuilder(Mesa, 'mesa')
          .setLock('pessimistic_write')
          .where('mesa.id = :id', { id: mesaId })
          .andWhere('mesa.D_E_L_E_T_E_D = false')
          .getOne();
        if (!mesa)
          throw new NotFoundException(`Mesa con ID ${mesaId} no encontrada`);
        if (!mesa.es_juntada) {
          const occupied = await manager.findOne(Pedido, {
            where: {
              D_E_L_E_T_E_D: false,
              mesa: { id: mesaId },
              estado: { id: Not(3) },
            },
          });
          if (occupied)
            throw new ConflictException(
              `La Mesa ${mesa.numero} ya está ocupada por el Pedido #${occupied.id}`,
            );
        }
      }
      const nuevoPedido = manager.create(Pedido, {
        mesa:
          createPedidoDto.id_mesa && mesaId !== 0
            ? ({ id: mesaId } as any)
            : null,
        usuario: { id: createPedidoDto.id_usuario } as any,
        estado: { id: 1 } as any,
        fecha_apertura: new Date(),
      });
      return manager.save(nuevoPedido);
    });
  }

  async findAll(soloActivos = false) {
    const query = this.pedidoRepository
      .createQueryBuilder('pedido')
      .leftJoinAndSelect('pedido.mesa', 'mesa')
      .leftJoinAndSelect('pedido.usuario', 'usuario')
      .leftJoinAndSelect('usuario.persona', 'persona')
      .leftJoinAndSelect('pedido.estado', 'estado')
      .leftJoinAndSelect(
        'pedido.cuentas',
        'cuentas',
        'cuentas.D_E_L_E_T_E_D = false',
      )
      .where('pedido.D_E_L_E_T_E_D = false');
    if (soloActivos) {
      query.andWhere('pedido.id_estado IN (:...activeStateIds)', {
        activeStateIds: [1, 2],
      });
    }
    const pedidos = await query.orderBy('pedido.created_at', 'DESC').getMany();
    return this.attachDeliverySummary(pedidos);
  }

  async findMisPedidos(userId: number) {
    const pedidos = await this.pedidoRepository
      .createQueryBuilder('pedido')
      .leftJoinAndSelect('pedido.mesa', 'mesa')
      .leftJoinAndSelect('pedido.usuario', 'usuario')
      .leftJoinAndSelect('usuario.persona', 'persona')
      .leftJoinAndSelect('pedido.estado', 'estado')
      .leftJoinAndSelect(
        'pedido.cuentas',
        'cuentas',
        'cuentas.D_E_L_E_T_E_D = false',
      )
      .where('pedido.D_E_L_E_T_E_D = false')
      .andWhere('usuario.id = :userId', { userId })
      .orderBy('pedido.created_at', 'DESC')
      .getMany();
    return this.attachDeliverySummary(pedidos);
  }

  private async attachDeliverySummary(pedidos: Pedido[]) {
    if (!pedidos.length) return pedidos;

    const summaries = await this.detallePedidoRepository
      .createQueryBuilder('detalle')
      .innerJoin('detalle.cuenta', 'cuenta')
      .select('cuenta.id_pedido', 'pedido_id')
      .addSelect('COALESCE(SUM(detalle.cantidad), 0)', 'total_items')
      .addSelect(
        'COALESCE(SUM(GREATEST(detalle.cantidad - COALESCE(detalle.cantidad_entregada, 0), 0)), 0)',
        'items_pendientes_entrega',
      )
      .addSelect(
        'MIN(CASE WHEN detalle.cantidad > COALESCE(detalle.cantidad_entregada, 0) THEN CASE WHEN COALESCE(detalle.cantidad_entregada, 0) > 0 THEN GREATEST(detalle.created_at, COALESCE(detalle.updated_at, detalle.created_at)) ELSE detalle.created_at END END)',
        'primera_entrega_pendiente_at',
      )
      .where('cuenta.id_pedido IN (:...pedidoIds)', {
        pedidoIds: pedidos.map((pedido) => pedido.id),
      })
      .andWhere('cuenta.D_E_L_E_T_E_D = false')
      .andWhere('detalle.D_E_L_E_T_E_D = false')
      .groupBy('cuenta.id_pedido')
      .getRawMany<{
        pedido_id: number | string;
        total_items: number | string;
        items_pendientes_entrega: number | string;
        primera_entrega_pendiente_at: Date | string | null;
      }>();
    const byPedido = new Map(
      summaries.map((row) => [Number(row.pedido_id), row]),
    );
    for (const pedido of pedidos) {
      const summary = byPedido.get(pedido.id);
      const pending = Number(summary?.items_pendientes_entrega ?? 0);
      Object.assign(pedido, {
        total_items: Number(summary?.total_items ?? 0),
        items_pendientes_entrega: pending,
        tiene_entrega_pendiente: pending > 0,
        primera_entrega_pendiente_at:
          pending > 0 && summary?.primera_entrega_pendiente_at
            ? new Date(summary.primera_entrega_pendiente_at).toISOString()
            : null,
      });
    }
    return pedidos;
  }

  async findByMesa(idMesa: number) {
    return await this.pedidoRepository.find({
      relations: ['mesa', 'usuario', 'usuario.persona', 'estado'],
      where: { D_E_L_E_T_E_D: false, mesa: { id: idMesa } },
      order: { created_at: 'DESC' },
    });
  }

  async findActiveByMesa(idMesa: number) {
    return await this.pedidoRepository.find({
      relations: ['mesa', 'usuario', 'usuario.persona', 'estado'],
      where: [
        { D_E_L_E_T_E_D: false, mesa: { id: idMesa }, estado: { id: 1 } },
        { D_E_L_E_T_E_D: false, mesa: { id: idMesa }, estado: { id: 2 } },
      ],
      order: { created_at: 'DESC' },
    });
  }

  async findOne(id: number) {
    const pedido = await this.pedidoRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['mesa', 'usuario', 'usuario.persona', 'estado'],
    });
    if (!pedido) {
      throw new NotFoundException(`Pedido con ID ${id} no encontrado`);
    }
    return pedido;
  }

  async update(id: number, updatePedidoDto: UpdatePedidoDto) {
    return await this.dataSource.transaction(async (manager) => {
      const lockedPedido = await manager
        .createQueryBuilder(Pedido, 'pedido')
        .setLock('pessimistic_write')
        .where('pedido.id = :id', { id })
        .andWhere('pedido.D_E_L_E_T_E_D = false')
        .getOne();
      if (!lockedPedido) {
        throw new NotFoundException(`Pedido con ID ${id} no encontrado`);
      }

      const pedido = await manager.findOne(Pedido, {
        where: { id, D_E_L_E_T_E_D: false },
        relations: ['mesa', 'usuario', 'usuario.persona', 'estado'],
      });
      if (!pedido) {
        throw new NotFoundException(`Pedido con ID ${id} no encontrado`);
      }

      if (pedido.estado?.id === 3) {
        if (
          updatePedidoDto.id_estado !== undefined &&
          Number(updatePedidoDto.id_estado) !== 3
        ) {
          throw new BadRequestException('Un pedido cerrado no puede reabrirse');
        }
        if (updatePedidoDto.id_mesa !== undefined) {
          throw new BadRequestException(
            'No se puede cambiar la mesa de un pedido cerrado',
          );
        }
      }

      if (updatePedidoDto.id_estado) {
        if (Number(updatePedidoDto.id_estado) === 3) {
          const cuentasActivas = await manager.find(Cuenta, {
            where: { pedido: { id }, D_E_L_E_T_E_D: false },
            relations: ['estado'],
          });
          const cuentasPendientes = cuentasActivas.filter(
            (c) => c.estado?.id !== 3,
          );
          if (cuentasPendientes.length > 0) {
            throw new BadRequestException(
              'No se puede cerrar el pedido mientras existan cuentas pendientes de pago',
            );
          }
        }
        pedido.estado = { id: updatePedidoDto.id_estado } as any;
        if (Number(updatePedidoDto.id_estado) === 3 && !pedido.fecha_cierre)
          pedido.fecha_cierre = new Date();
      }

      if (updatePedidoDto.id_mesa !== undefined) {
        if (updatePedidoDto.id_mesa === null) {
          pedido.mesa = null as any;
        } else {
          const mesa = await manager.findOne(Mesa, {
            where: { id: updatePedidoDto.id_mesa, D_E_L_E_T_E_D: false },
            lock: { mode: 'pessimistic_write' },
          });
          if (!mesa) {
            throw new NotFoundException(
              `Mesa con ID ${updatePedidoDto.id_mesa} no encontrada`,
            );
          }

          if (!mesa.es_juntada) {
            const pedidosActivos = await manager.find(Pedido, {
              where: [
                {
                  D_E_L_E_T_E_D: false,
                  mesa: { id: mesa.id },
                  estado: { id: 1 },
                },
                {
                  D_E_L_E_T_E_D: false,
                  mesa: { id: mesa.id },
                  estado: { id: 2 },
                },
              ],
            });
            const otrosPedidos = pedidosActivos.filter((p) => p.id !== id);
            if (otrosPedidos.length > 0) {
              throw new BadRequestException(
                `La Mesa ${mesa.numero} ya está ocupada por el Pedido #${otrosPedidos[0].id}`,
              );
            }
          }
          pedido.mesa = mesa;
        }
      }

      await manager.save(pedido);
      return await manager.findOne(Pedido, {
        where: { id },
        relations: ['mesa', 'usuario', 'usuario.persona', 'estado'],
      });
    });
  }

  async remove(id: number, justificativo: string, userId: number) {
    if (
      typeof justificativo !== 'string' ||
      justificativo.trim().length < 3 ||
      justificativo.trim().length > 500
    ) {
      throw new BadRequestException(
        'El justificativo debe tener entre 3 y 500 caracteres',
      );
    }
    return this.dataSource.transaction(async (manager) => {
      const pedido = await manager
        .createQueryBuilder(Pedido, 'pedido')
        .setLock('pessimistic_write')
        .where('pedido.id = :id', { id })
        .andWhere('pedido.D_E_L_E_T_E_D = false')
        .getOne();
      if (!pedido)
        throw new NotFoundException(`Pedido con ID ${id} no encontrado`);

      // Bloquear TODAS las cuentas activas en el mismo orden que cobro (Pedido -> Cuenta ASC)
      const lockedCuentas = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .select('cuenta.id', 'id')
        .addSelect('cuenta.id_estado', 'estadoId')
        .setLock('pessimistic_write')
        .where('cuenta.id_pedido = :id', { id })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .orderBy('cuenta.id', 'ASC')
        .getRawMany<{ id: number; estadoId: number | null }>();

      if (lockedCuentas.some((c) => Number(c.estadoId) === 3)) {
        throw new BadRequestException(
          'No se puede eliminar un pedido que ya tiene cuentas pagadas',
        );
      }

      const ids = lockedCuentas.map((c) => Number(c.id));
      if (ids.length)
        await manager.update(
          DetallePedido,
          { cuenta: { id: In(ids) } } as any,
          { D_E_L_E_T_E_D: true },
        );
      await manager.update(
        Cuenta,
        { pedido: { id }, D_E_L_E_T_E_D: false },
        { D_E_L_E_T_E_D: true },
      );
      pedido.D_E_L_E_T_E_D = true;
      pedido.justificativo_eliminacion = justificativo.trim();
      pedido.eliminado_por = { id: userId } as Pedido['usuario'];
      return manager.save(pedido);
    });
  }

  async syncDraft(
    idPedido: number,
    dto: SyncDraftDto,
    userRole?: string,
    idempotencyKey?: string,
  ) {
    if (
      (dto.deletedCuentaIds?.length ?? 0) > 0 &&
      userRole !== 'ADMINISTRADOR'
    ) {
      throw new ForbiddenException(
        'Solo un ADMINISTRADOR puede eliminar cuentas existentes',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const lockedPedido = await manager
        .createQueryBuilder(Pedido, 'pedido')
        .setLock('pessimistic_write')
        .where('pedido.id = :idPedido', { idPedido })
        .andWhere('pedido.D_E_L_E_T_E_D = false')
        .getOne();
      if (!lockedPedido)
        throw new NotFoundException(`Pedido con ID ${idPedido} no encontrado`);

      const scopedKey = idempotencyKey
        ? `sync-draft:${idPedido}:${String(idempotencyKey).slice(0, 180)}`
        : null;
      const requestHash = scopedKey
        ? createHash('sha256').update(JSON.stringify(dto)).digest('hex')
        : null;
      if (scopedKey) {
        const existingKeyRows = await manager.query(
          'SELECT "response", "request_hash" FROM "idempotency_key" WHERE "key" = $1',
          [scopedKey],
        );
        if (
          Array.isArray(existingKeyRows) &&
          existingKeyRows.length > 0 &&
          existingKeyRows[0]?.response
        ) {
          const existingRow = existingKeyRows[0];
          if (
            existingRow.request_hash &&
            existingRow.request_hash !== requestHash
          ) {
            throw new ConflictException(
              'La clave de idempotencia ya fue utilizada con un contenido distinto',
            );
          }
          return existingRow.response;
        }
      }

      const pedidoFull = await manager.findOne(Pedido, {
        where: { id: idPedido, D_E_L_E_T_E_D: false },
        relations: ['estado'],
      });
      if (!pedidoFull || pedidoFull.estado?.id === 3) {
        throw new BadRequestException(
          'No se puede modificar un pedido cerrado',
        );
      }

      const lockedCuentas = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .select('cuenta.id', 'id')
        .addSelect('cuenta.id_estado', 'estadoId')
        .setLock('pessimistic_write')
        .where('cuenta.id_pedido = :idPedido', { idPedido })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .orderBy('cuenta.id', 'ASC')
        .getRawMany<{ id: number; estadoId: number | null }>();

      const cuentaEstadoMap = new Map<number, number | null>(
        lockedCuentas.map((c) => [
          Number(c.id),
          c.estadoId !== null ? Number(c.estadoId) : null,
        ]),
      );

      // 1. Eliminar cuentas
      for (const cuentaId of dto.deletedCuentaIds ?? []) {
        if (!cuentaEstadoMap.has(cuentaId)) continue;
        if (cuentaEstadoMap.get(cuentaId) === 3) {
          throw new BadRequestException(
            `No se puede eliminar la cuenta pagada #${cuentaId}`,
          );
        }
        await manager.update(
          DetallePedido,
          { cuenta: { id: cuentaId }, D_E_L_E_T_E_D: false } as any,
          { D_E_L_E_T_E_D: true },
        );
        await manager.update(Cuenta, { id: cuentaId }, { D_E_L_E_T_E_D: true });
        cuentaEstadoMap.delete(cuentaId);
      }

      // 2. Crear nuevas cuentas
      const cuentaIdMap: Record<number, number> = {};
      for (const nc of dto.newCuentas ?? []) {
        const created = manager.create(Cuenta, {
          nombre_cliente: nc.nombre_cliente,
          total: 0,
          pedido: { id: idPedido } as any,
          estado: { id: 1 } as any,
        });
        const saved = await manager.save(created);
        cuentaIdMap[nc.tempId] = saved.id;
        cuentaEstadoMap.set(saved.id, 1);
      }

      const affectedCuentaIds = new Set<number>();

      // 3. Eliminar detalles
      for (const detalleId of dto.deletedDetalleIds ?? []) {
        const det = await manager.findOne(DetallePedido, {
          where: { id: detalleId, D_E_L_E_T_E_D: false },
          relations: ['cuenta'],
        });
        if (!det) continue;
        const cId = det.cuenta?.id;
        if (!cId || !cuentaEstadoMap.has(cId)) continue;
        if (cuentaEstadoMap.get(cId) === 3) {
          throw new BadRequestException(
            'No se pueden eliminar productos de una cuenta pagada',
          );
        }
        det.D_E_L_E_T_E_D = true;
        await manager.save(det);
        affectedCuentaIds.add(cId);
      }

      // 4. Crear nuevos detalles
      const newDetalles = dto.newDetalles ?? [];
      if (newDetalles.length > 0) {
        const productIds = Array.from(
          new Set(newDetalles.map((d) => Number(d.id_producto))),
        );
        const productos = await manager.find(Producto, {
          where: { id: In(productIds), D_E_L_E_T_E_D: false, disponible: true },
        });
        const prodMap = new Map(productos.map((p) => [p.id, p]));

        for (const item of newDetalles) {
          const realCuentaId = cuentaIdMap[item.id_cuenta] ?? item.id_cuenta;
          if (!cuentaEstadoMap.has(realCuentaId)) {
            throw new BadRequestException(
              `Cuenta #${realCuentaId} no pertenece al pedido #${idPedido}`,
            );
          }
          if (cuentaEstadoMap.get(realCuentaId) === 3) {
            throw new BadRequestException(
              'No se pueden agregar productos a una cuenta pagada',
            );
          }
          const prod = prodMap.get(Number(item.id_producto));
          if (!prod) {
            throw new BadRequestException(
              `Producto #${item.id_producto} no disponible`,
            );
          }
          const qty = Number(item.cantidad);
          if (qty < 1)
            throw new BadRequestException('La cantidad debe ser al menos 1');
          const unitPrice = Number(prod.precio);
          const detalle = manager.create(DetallePedido, {
            cantidad: qty,
            cantidad_entregada: 0,
            precio_unitario: unitPrice,
            subtotal: unitPrice * qty,
            comentario: item.comentario || '',
            cuenta: { id: realCuentaId } as any,
            producto: { id: prod.id } as any,
            estado: { id: 1 } as any,
          });
          await manager.save(detalle);
          affectedCuentaIds.add(realCuentaId);
        }
      }

      // 5. Actualizar detalles existentes
      for (const upd of dto.updatedDetalles ?? []) {
        const det = await manager.findOne(DetallePedido, {
          where: { id: upd.id, D_E_L_E_T_E_D: false },
          relations: ['cuenta', 'producto'],
        });
        if (!det) continue;
        const cId = det.cuenta?.id;
        if (!cId || !cuentaEstadoMap.has(cId)) continue;
        if (cuentaEstadoMap.get(cId) === 3) {
          throw new BadRequestException(
            'No se pueden modificar productos de una cuenta pagada',
          );
        }
        const finalCantidad =
          upd.cantidad !== undefined
            ? Number(upd.cantidad)
            : Number(det.cantidad);
        if (finalCantidad < 1)
          throw new BadRequestException('La cantidad debe ser al menos 1');
        if (Number(det.cantidad_entregada || 0) > finalCantidad) {
          throw new BadRequestException(
            'La cantidad solicitada no puede ser menor a la cantidad ya entregada',
          );
        }
        if (upd.cantidad !== undefined) {
          det.cantidad = finalCantidad;
          det.subtotal =
            Number(det.precio_unitario ?? Number(det.producto.precio)) *
            finalCantidad;
          affectedCuentaIds.add(cId);
        }
        if (upd.comentario !== undefined) {
          det.comentario = upd.comentario;
        }
        await manager.save(det);
      }

      // 6. Recalcular totales atómicamente en SQL
      for (const cId of affectedCuentaIds) {
        await manager.query(
          'UPDATE cuenta SET total = COALESCE((SELECT SUM(subtotal) FROM detalle_pedido WHERE id_cuenta = $1 AND "D_E_L_E_T_E_D" = false), 0) WHERE id = $1',
          [cId],
        );
      }

      const cuentas = await manager.find(Cuenta, {
        where: { pedido: { id: idPedido }, D_E_L_E_T_E_D: false },
        relations: ['pedido', 'estado'],
        order: { id: 'ASC' },
      });

      const activeIds = cuentas.map((c) => c.id);
      const allDetalles = activeIds.length
        ? await manager.find(DetallePedido, {
            where: { cuenta: { id: In(activeIds) }, D_E_L_E_T_E_D: false },
            relations: ['producto', 'cuenta', 'estado'],
            order: { id: 'ASC' },
          })
        : [];

      const detallesPorCuenta: Record<number, DetallePedido[]> = {};
      for (const c of cuentas) detallesPorCuenta[c.id] = [];
      for (const d of allDetalles) {
        const cId = d.cuenta?.id;
        if (cId && detallesPorCuenta[cId]) detallesPorCuenta[cId].push(d);
      }

      const response = { cuentaIdMap, cuentas, detallesPorCuenta };
      if (scopedKey) {
        await manager.query(
          'INSERT INTO "idempotency_key" ("key", "response", "request_hash") VALUES ($1, $2::jsonb, $3) ON CONFLICT ("key") DO NOTHING',
          [scopedKey, JSON.stringify(response), requestHash],
        );
      }

      return response;
    });
  }

  async generateWhatsAppPdf(id: number) {
    const pedido = await this.findOne(id);
    const cuentas = await this.cuentaRepository.find({
      where: { pedido: { id }, D_E_L_E_T_E_D: false },
    });
    const cuentaIds = cuentas.map((c) => c.id);
    const allDetalles = cuentaIds.length
      ? await this.detallePedidoRepository.find({
          where: { cuenta: { id: In(cuentaIds) }, D_E_L_E_T_E_D: false },
          relations: ['producto', 'cuenta'],
        })
      : [];
    const detallesPorCuenta = new Map<number, DetallePedido[]>();
    for (const detalle of allDetalles) {
      const key = detalle.cuenta?.id;
      if (key == null) continue;
      detallesPorCuenta.set(key, [
        ...(detallesPorCuenta.get(key) || []),
        detalle,
      ]);
    }

    let totalPedido = 0;
    const itemsTableBody: any[] = [
      [
        { text: 'Cant.', style: 'tableHeader' },
        { text: 'Producto', style: 'tableHeader' },
        { text: 'Subtotal', style: 'tableHeader' },
      ],
    ];

    for (const cuenta of cuentas) {
      const detalles = detallesPorCuenta.get(cuenta.id) || [];

      if (detalles.length > 0) {
        itemsTableBody.push([
          {
            text: `Cuenta: ${cuenta.nombre_cliente}`,
            colSpan: 3,
            style: 'cuentaHeader',
          },
          {},
          {},
        ]);
      }

      let subtotalCuenta = 0;
      for (const det of detalles) {
        itemsTableBody.push([
          { text: det.cantidad.toString(), style: 'tableCell' },
          { text: det.producto?.nombre || 'Producto', style: 'tableCell' },
          {
            text: `Bs. ${Number(det.subtotal).toFixed(2)}`,
            style: 'tableCell',
          },
        ]);
        subtotalCuenta += Number(det.subtotal);
        totalPedido += Number(det.subtotal);
      }

      if (detalles.length > 0) {
        itemsTableBody.push([
          {
            text: `Subtotal ${cuenta.nombre_cliente}`,
            colSpan: 2,
            style: 'cuentaSubtotal',
          },
          {},
          {
            text: `Bs. ${subtotalCuenta.toFixed(2)}`,
            style: 'cuentaSubtotalValue',
          },
        ]);
      }
    }

    const fonts = {
      Helvetica: {
        normal: 'Helvetica',
        bold: 'Helvetica-Bold',
        italics: 'Helvetica-Oblique',
        bolditalics: 'Helvetica-BoldOblique',
      },
    };

    const urlResolver = new URLResolver(virtualfs);
    const printer = new PdfPrinter(fonts, virtualfs, urlResolver);

    const docDefinition = {
      defaultStyle: { font: 'Helvetica' },
      content: [
        { text: 'Cafetería - Detalle de Pedido', style: 'header' },
        { text: `Pedido #${pedido.id}`, style: 'subheader' },
        { text: `Mesa: ${pedido.mesa?.numero || 'N/A'}`, margin: [0, 5, 0, 5] },
        {
          text: `Fecha: ${new Date().toLocaleString()}`,
          margin: [0, 0, 0, 10],
        },
        {
          table: {
            headerRows: 1,
            widths: ['auto', '*', 'auto'],
            body: itemsTableBody,
          },
          layout: 'lightHorizontalLines',
        },
        {
          text: `Total a Pagar: Bs. ${totalPedido.toFixed(2)}`,
          style: 'totalInfo',
        },
      ],
      styles: {
        header: {
          fontSize: 18,
          bold: true,
          alignment: 'center',
          margin: [0, 0, 0, 10],
        },
        subheader: {
          fontSize: 14,
          bold: true,
          alignment: 'center',
          margin: [0, 0, 0, 10],
        },
        tableHeader: { bold: true, fontSize: 13, color: 'black' },
        tableCell: { margin: [0, 5, 0, 5] },
        cuentaHeader: {
          bold: true,
          fontSize: 12,
          margin: [0, 8, 0, 4],
          color: '#333333',
          fillColor: '#f2f2f2',
        },
        cuentaSubtotal: {
          bold: true,
          fontSize: 11,
          alignment: 'right',
          margin: [0, 5, 5, 5],
          color: '#555555',
        },
        cuentaSubtotalValue: {
          bold: true,
          fontSize: 11,
          margin: [0, 5, 0, 5],
          color: '#555555',
        },
        totalInfo: {
          fontSize: 16,
          bold: true,
          alignment: 'right',
          margin: [0, 15, 0, 0],
        },
      },
    };

    const pdfDoc = await printer.createPdfKitDocument(docDefinition as any);

    // Collect PDF into a buffer
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdfDoc.on('end', () => resolve());
      pdfDoc.on('error', reject);
      pdfDoc.end();
    });
    const pdfBuffer = Buffer.concat(chunks);

    // Forzar descarga directa con fl_attachment para evitar problemas de CORS/iframe
    const publicId = `pedido_${pedido.id}_${Date.now()}`;
    const pdfUrl = await this.cloudinaryService.uploadPdf(pdfBuffer, publicId);

    // Devolvemos la URL directa para que el navegador lo visualice (inline) en vez de forzar descarga
    return pdfUrl;
  }
}
