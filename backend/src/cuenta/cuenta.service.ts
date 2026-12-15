import {
  Injectable,
  NotFoundException,
  HttpException,
  HttpStatus,
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { Response } from 'express';
import { CreateCuentaDto } from './dto/create-cuenta.dto';
import { UpdateCuentaDto } from './dto/update-cuenta.dto';
import { CobrarTodoDto } from './dto/cobrar-todo.dto';
import { Cuenta } from './entities/cuenta.entity';
import { Pedido } from '../pedido/entities/pedido.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

const QR_FOLDER = 'cafeteria_qr';

@Injectable()
export class CuentaService {
  private currentQrUrl: string | null = null;
  private currentQrPublicId: string | null = null;
  private cachedAt: number | null = null;
  private qrRevision = 0;
  constructor(
    @InjectRepository(Cuenta)
    private cuentaRepository: Repository<Cuenta>,
    private cloudinaryService: CloudinaryService,
    private readonly dataSource: DataSource,
  ) {}

  async create(createCuentaDto: CreateCuentaDto) {
    const idPedido = Number(createCuentaDto.id_pedido);
    return this.dataSource.transaction(async (manager) => {
      const lockedPedido = await manager
        .createQueryBuilder(Pedido, 'pedido')
        .setLock('pessimistic_write')
        .where('pedido.id = :idPedido', { idPedido })
        .andWhere('pedido.D_E_L_E_T_E_D = false')
        .getOne();
      if (!lockedPedido) {
        throw new NotFoundException(`Pedido #${idPedido} no encontrado`);
      }
      const pedido = await manager.findOne(Pedido, {
        where: { id: idPedido, D_E_L_E_T_E_D: false },
        relations: ['estado'],
      });
      if (!pedido || pedido.estado?.id === 3) {
        throw new BadRequestException(
          'No se pueden agregar cuentas a un pedido cerrado',
        );
      }

      const cuenta = manager.create(Cuenta, {
        nombre_cliente: createCuentaDto.nombre_cliente,
        total: 0,
        pedido: { id: idPedido } as any,
        estado: { id: 1 } as any,
      });

      const cuentaCreada = await manager.save(cuenta);
      return manager.findOne(Cuenta, {
        where: { id: cuentaCreada.id, D_E_L_E_T_E_D: false },
        relations: ['pedido', 'estado'],
      });
    });
  }

  async findAll() {
    return this.cuentaRepository.find({
      where: { D_E_L_E_T_E_D: false },
      relations: ['pedido', 'estado'],
      order: { id: 'DESC' },
    });
  }

  async findByPedido(idPedido: number) {
    return this.cuentaRepository.find({
      where: { pedido: { id: idPedido }, D_E_L_E_T_E_D: false },
      relations: ['pedido', 'estado'],
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number) {
    const cuenta = await this.cuentaRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['pedido', 'estado'],
    });
    if (!cuenta) {
      throw new NotFoundException(`Cuenta #${id} no encontrada`);
    }
    return cuenta;
  }

  async update(
    id: number,
    updateCuentaDto: UpdateCuentaDto,
    idempotencyKey?: string,
  ) {
    const requestHash = createHash('sha256')
      .update(JSON.stringify(updateCuentaDto ?? {}))
      .digest('hex');
    return this.dataSource.transaction(async (manager) => {
      const cuentaRef = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .select('cuenta.id_pedido', 'pedidoId')
        .where('cuenta.id = :id', { id })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .getRawOne<{ pedidoId: number | null }>();
      if (!cuentaRef)
        throw new NotFoundException('Cuenta #' + id + ' no encontrada');
      if (cuentaRef.pedidoId) {
        const lockedPedido = await manager
          .createQueryBuilder(Pedido, 'pedido')
          .setLock('pessimistic_write')
          .where('pedido.id = :pedidoId', { pedidoId: cuentaRef.pedidoId })
          .andWhere('pedido.D_E_L_E_T_E_D = false')
          .getOne();
        if (!lockedPedido)
          throw new NotFoundException(
            'Pedido #' + cuentaRef.pedidoId + ' no encontrado',
          );
      }
      const locked = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .setLock('pessimistic_write')
        .where('cuenta.id = :id', { id })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .getOne();
      if (!locked)
        throw new NotFoundException('Cuenta #' + id + ' no encontrada');

      const scopedKey =
        idempotencyKey && Number(updateCuentaDto.id_estado) === 3
          ? `cuenta-pay:${id}:${String(idempotencyKey).slice(0, 180)}`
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
          if (
            existingKeyRows[0].request_hash &&
            existingKeyRows[0].request_hash !== requestHash
          ) {
            throw new ConflictException(
              'La clave de idempotencia ya fue utilizada con un contenido distinto',
            );
          }
          return existingKeyRows[0].response;
        }
      }

      const cuenta = await manager.findOneOrFail(Cuenta, {
        where: { id },
        relations: ['estado'],
      });
      if (
        updateCuentaDto.expected_total !== undefined &&
        updateCuentaDto.expected_total !== null &&
        Math.round(Number(updateCuentaDto.expected_total) * 100) !==
          Math.round(Number(cuenta.total) * 100)
      ) {
        throw new ConflictException(
          `El total de la cuenta cambió a Bs. ${Number(cuenta.total).toFixed(2)}. Confirme el importe actualizado antes de cobrar.`,
        );
      }
      const financialFields = [
        'tipo_pago',
        'monto_pagado',
        'monto_cambio',
        'monto_efectivo',
        'monto_qr',
        'comprobantes',
        'total',
        'id_estado',
      ];
      if (
        cuenta.estado?.id === 3 &&
        financialFields.some(
          (field) => (updateCuentaDto as any)[field] !== undefined,
        )
      ) {
        throw new BadRequestException(
          'La cuenta ya fue pagada y no admite cambios financieros ni de comprobantes',
        );
      }
      if (updateCuentaDto.nombre_cliente)
        cuenta.nombre_cliente = updateCuentaDto.nombre_cliente;
      if (updateCuentaDto.id_estado) {
        cuenta.estado = { id: Number(updateCuentaDto.id_estado) } as any;
      }
      if (updateCuentaDto.tipo_pago !== undefined) {
        cuenta.tipo_pago = updateCuentaDto.tipo_pago;
      }
      if (updateCuentaDto.monto_pagado !== undefined) {
        cuenta.monto_pagado = Number(updateCuentaDto.monto_pagado);
      }
      if (updateCuentaDto.monto_cambio !== undefined) {
        cuenta.monto_cambio = Number(updateCuentaDto.monto_cambio);
      }
      if (updateCuentaDto.monto_efectivo !== undefined) {
        cuenta.monto_efectivo = Number(updateCuentaDto.monto_efectivo);
      }
      if (updateCuentaDto.monto_qr !== undefined) {
        cuenta.monto_qr = Number(updateCuentaDto.monto_qr);
      }
      if (updateCuentaDto.comprobantes !== undefined) {
        cuenta.comprobantes = updateCuentaDto.comprobantes;
      }

      if (Number(updateCuentaDto.id_estado) === 3) {
        if (
          !['Efectivo', 'QR', 'Mixto', 'Tarjeta'].includes(
            cuenta.tipo_pago || '',
          )
        )
          throw new BadRequestException('Tipo de pago inválido');
        const cents = (value: unknown) => Math.round(Number(value || 0) * 100);
        const totalCents = cents(cuenta.total);
        if (cuenta.tipo_pago === 'Mixto') {
          const efReceivedCents = cents(
            updateCuentaDto.monto_efectivo ?? cuenta.monto_efectivo,
          );
          const qrCents = cents(updateCuentaDto.monto_qr ?? cuenta.monto_qr);
          if (
            efReceivedCents < 0 ||
            qrCents < 0 ||
            qrCents > totalCents ||
            efReceivedCents + qrCents < totalCents
          ) {
            throw new BadRequestException('Montos de pago mixto inválidos');
          }
          const netEfCents = totalCents - qrCents;
          const totalReceivedCents = efReceivedCents + qrCents;
          const cambioCents = totalReceivedCents - totalCents;
          cuenta.monto_qr = qrCents / 100;
          cuenta.monto_efectivo = netEfCents / 100;
          cuenta.monto_pagado = totalReceivedCents / 100;
          cuenta.monto_cambio = cambioCents / 100;
        } else if (cuenta.tipo_pago === 'Efectivo') {
          const paidCents =
            updateCuentaDto.monto_pagado !== undefined
              ? cents(updateCuentaDto.monto_pagado)
              : totalCents;
          if (paidCents < totalCents)
            throw new BadRequestException('El monto pagado no cubre el total');
          cuenta.monto_pagado = paidCents / 100;
          cuenta.monto_cambio = (paidCents - totalCents) / 100;
          cuenta.monto_efectivo = totalCents / 100;
          cuenta.monto_qr = 0;
        } else if (cuenta.tipo_pago === 'QR') {
          cuenta.monto_qr = totalCents / 100;
          cuenta.monto_efectivo = 0;
          cuenta.monto_pagado = totalCents / 100;
          cuenta.monto_cambio = 0;
        } else if (cuenta.tipo_pago === 'Tarjeta') {
          cuenta.monto_qr = 0;
          cuenta.monto_efectivo = 0;
          cuenta.monto_pagado = totalCents / 100;
          cuenta.monto_cambio = 0;
        }
        cuenta.fecha_pago = cuenta.fecha_pago ?? new Date();
      }

      await manager.save(cuenta);
      const updatedCuenta = await manager.findOne(Cuenta, {
        where: { id, D_E_L_E_T_E_D: false },
        relations: ['pedido', 'estado'],
      });
      if (scopedKey && updatedCuenta) {
        await manager.query(
          'INSERT INTO "idempotency_key" ("key", "response", "request_hash") VALUES ($1, $2::jsonb, $3) ON CONFLICT ("key") DO NOTHING',
          [scopedKey, JSON.stringify(updatedCuenta), requestHash],
        );
      }
      return updatedCuenta;
    });
  }

  async cobrarTodoPedido(
    idPedido: number,
    dto: CobrarTodoDto,
    idempotencyKey?: string,
  ) {
    if (!['Efectivo', 'QR', 'Mixto', 'Tarjeta'].includes(dto.tipo_pago || '')) {
      throw new BadRequestException('Tipo de pago inválido');
    }

    const requestHash = createHash('sha256')
      .update(JSON.stringify(dto ?? {}))
      .digest('hex');
    return this.dataSource.transaction(async (manager) => {
      const lockedPedido = await manager
        .createQueryBuilder(Pedido, 'pedido')
        .setLock('pessimistic_write')
        .where('pedido.id = :idPedido', { idPedido })
        .andWhere('pedido.D_E_L_E_T_E_D = false')
        .getOne();
      if (!lockedPedido) {
        throw new NotFoundException(`Pedido #${idPedido} no encontrado`);
      }

      const scopedKey = idempotencyKey
        ? `cobrar-todo:${idPedido}:${String(idempotencyKey).slice(0, 180)}`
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
          if (
            existingKeyRows[0].request_hash &&
            existingKeyRows[0].request_hash !== requestHash
          ) {
            throw new ConflictException(
              'La clave de idempotencia ya fue utilizada con un contenido distinto',
            );
          }
          return existingKeyRows[0].response;
        }
      }

      const cuentasPendientes = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .setLock('pessimistic_write')
        .where('cuenta.id_pedido = :idPedido', { idPedido })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .andWhere('(cuenta.id_estado IS NULL OR cuenta.id_estado != 3)')
        .orderBy('cuenta.id', 'ASC')
        .getMany();

      if (cuentasPendientes.length === 0) {
        throw new BadRequestException(
          'No hay cuentas pendientes de cobro para este pedido',
        );
      }

      const cents = (value: unknown) => Math.round(Number(value || 0) * 100);
      const totalCents = cuentasPendientes.reduce(
        (sum, c) => sum + cents(c.total),
        0,
      );

      if (
        dto.expected_total !== undefined &&
        cents(dto.expected_total) !== totalCents
      ) {
        throw new ConflictException(
          'El total de las cuentas cambió. Recargue antes de cobrar.',
        );
      }

      let remQrCents = 0;
      let cambioCents = 0;

      if (dto.tipo_pago === 'Mixto') {
        const efCents = cents(dto.monto_efectivo);
        const qrCents = cents(dto.monto_qr);
        if (
          efCents < 0 ||
          qrCents < 0 ||
          qrCents > totalCents ||
          efCents + qrCents < totalCents
        ) {
          throw new BadRequestException('Montos de pago mixto inválidos');
        }
        remQrCents = qrCents;
        cambioCents = efCents + qrCents - totalCents;
      } else if (dto.tipo_pago === 'Efectivo') {
        const paidCents =
          dto.monto_pagado !== undefined ? cents(dto.monto_pagado) : totalCents;
        if (paidCents < totalCents) {
          throw new BadRequestException('El monto pagado no cubre el total');
        }
        cambioCents = paidCents - totalCents;
      }

      const now = new Date();
      for (let i = 0; i < cuentasPendientes.length; i++) {
        const cuenta = cuentasPendientes[i];
        const isLast = i === cuentasPendientes.length - 1;
        const cTotalCents = cents(cuenta.total);

        cuenta.estado = { id: 3 } as any;
        cuenta.tipo_pago = dto.tipo_pago;
        cuenta.fecha_pago = cuenta.fecha_pago ?? now;
        if (dto.comprobantes !== undefined) {
          cuenta.comprobantes = dto.comprobantes;
        }

        if (dto.tipo_pago === 'Mixto') {
          const cQrCents = Math.min(remQrCents, cTotalCents);
          remQrCents -= cQrCents;
          const cEfCents = cTotalCents - cQrCents;
          cuenta.monto_qr = cQrCents / 100;
          cuenta.monto_efectivo = cEfCents / 100;
          cuenta.monto_cambio = isLast ? cambioCents / 100 : 0;
          cuenta.monto_pagado =
            (cTotalCents + (isLast ? cambioCents : 0)) / 100;
        } else if (dto.tipo_pago === 'Efectivo') {
          cuenta.monto_efectivo = cTotalCents / 100;
          cuenta.monto_qr = 0;
          cuenta.monto_cambio = isLast ? cambioCents / 100 : 0;
          cuenta.monto_pagado =
            (cTotalCents + (isLast ? cambioCents : 0)) / 100;
        } else if (dto.tipo_pago === 'QR') {
          cuenta.monto_qr = cTotalCents / 100;
          cuenta.monto_efectivo = 0;
          cuenta.monto_cambio = 0;
          cuenta.monto_pagado = cTotalCents / 100;
        } else {
          cuenta.monto_qr = 0;
          cuenta.monto_efectivo = 0;
          cuenta.monto_cambio = 0;
          cuenta.monto_pagado = cTotalCents / 100;
        }

        await manager.save(cuenta);
      }

      const result = await manager.find(Cuenta, {
        where: { pedido: { id: idPedido }, D_E_L_E_T_E_D: false },
        relations: ['pedido', 'estado'],
        order: { id: 'ASC' },
      });
      if (scopedKey) {
        await manager.query(
          'INSERT INTO "idempotency_key" ("key", "response", "request_hash") VALUES ($1, $2::jsonb, $3) ON CONFLICT ("key") DO NOTHING',
          [scopedKey, JSON.stringify(result), requestHash],
        );
      }
      return result;
    });
  }

  async updateTotal(id: number, total: number) {
    const cuenta = await this.findOne(id);
    cuenta.total = total;
    await this.cuentaRepository.save(cuenta);
    return this.findOne(id);
  }

  async remove(id: number) {
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager
        .createQueryBuilder(Cuenta, 'cuenta')
        .setLock('pessimistic_write')
        .where('cuenta.id = :id', { id })
        .andWhere('cuenta.D_E_L_E_T_E_D = false')
        .getOne();
      if (!locked) throw new NotFoundException(`Cuenta #${id} no encontrada`);
      const cuenta = await manager.findOneOrFail(Cuenta, {
        where: { id },
        relations: ['estado'],
      });
      if (cuenta.estado?.id === 3) {
        throw new BadRequestException(
          'No se puede eliminar una cuenta ya pagada',
        );
      }
      await manager.update(
        DetallePedido,
        { cuenta: { id }, D_E_L_E_T_E_D: false } as any,
        { D_E_L_E_T_E_D: true },
      );
      cuenta.D_E_L_E_T_E_D = true;
      await manager.save(cuenta);
      return { message: `Cuenta #${id} eliminada` };
    });
  }

  // ---- Lógica para Gestión del QR Oficial de Pagos (Cloudinary) ----

  async uploadQRToCloudinary(
    file: Express.Multer.File,
  ): Promise<{ message: string; url: string }> {
    if (!file) {
      throw new HttpException(
        'No se subió ningún archivo',
        HttpStatus.BAD_REQUEST,
      );
    }

    const previousPublicId = this.currentQrPublicId;

    // 1. Subir el nuevo QR primero; si falla, el QR vigente sigue intacto
    const url = await this.cloudinaryService.uploadImage(
      file.buffer,
      QR_FOLDER,
    );
    const publicId = this.cloudinaryService.extractPublicId(url);

    // 2. Confirmar la nueva referencia en memoria
    ++this.qrRevision;
    this.currentQrUrl = url;
    this.currentQrPublicId = publicId;
    this.cachedAt = Date.now();

    // 3. Retirar el QR anterior solo después de confirmar el reemplazo
    if (previousPublicId && previousPublicId !== publicId) {
      await this.cloudinaryService
        .deleteImage(previousPublicId)
        .catch(() => {});
    }

    return { message: 'QR actualizado con éxito', url };
  }

  async sendQRResponse(res: Response): Promise<void> {
    const configuredTtl = Number(process.env.QR_CACHE_TTL_MS ?? 30000);
    const ttl =
      Number.isFinite(configuredTtl) && configuredTtl >= 0
        ? configuredTtl
        : 30000;
    if (this.cachedAt === null || Date.now() - this.cachedAt >= ttl) {
      const revisionBefore = this.qrRevision;
      let url: string | null;
      try {
        url = await this.cloudinaryService.getLatestQRUrl();
      } catch {
        throw new ServiceUnavailableException(
          'No se pudo verificar el QR en este momento. Intenta nuevamente.',
        );
      }
      // A completed upload owns the cache over any older in-flight search.
      if (this.qrRevision === revisionBefore) {
        this.currentQrUrl = url;
        this.currentQrPublicId = url
          ? this.cloudinaryService.extractPublicId(url)
          : null;
        this.cachedAt = url ? Date.now() : null;
      }
    }
    if (this.currentQrUrl) {
      // Redirigir al cliente a la URL de Cloudinary
      res.redirect(this.currentQrUrl);
    } else {
      res.status(HttpStatus.NOT_FOUND).send('QR no configurado');
    }
  }

  // Métodos de compatibilidad (ya no necesarios con Cloudinary, pero los mantenemos por si el controlador los llama)
  clearAnteriorQR(): void {
    /* No-op: manejado en uploadQRToCloudinary */
  }
  saveQRFile(file: Express.Multer.File): Express.Multer.File {
    return file;
  }
  processUploadedQR(_file: Express.Multer.File): {
    message: string;
    filename: string;
  } {
    return { message: 'QR procesado', filename: this.currentQrUrl || '' };
  }
}
