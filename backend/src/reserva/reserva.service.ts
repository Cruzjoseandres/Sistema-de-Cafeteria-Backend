import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateReservaDto } from './dto/create-reserva.dto';
import { UpdateReservaDto } from './dto/update-reserva.dto';
import { Reserva } from './entities/reserva.entity';

@Injectable()
export class ReservaService {
  constructor(
    @InjectRepository(Reserva)
    private readonly reservaRepository: Repository<Reserva>,
  ) {}

  async create(createReservaDto: CreateReservaDto) {
    const reserva = this.reservaRepository.create({
      nombre_cliente: createReservaDto.nombre_cliente,
      telefono: createReservaDto.telefono,
      fecha_reserva: new Date(createReservaDto.fecha_reserva),
      cantidad_personas: createReservaDto.cantidad_personas ?? 1,
      mesa: { id: createReservaDto.id_mesa } as any,
      estado: { id: createReservaDto.id_estado ?? 1 } as any,
    });
    const saved = await this.reservaRepository.save(reserva);
    return this.findOne(saved.id);
  }

  async findAll() {
    return this.reservaRepository.find({
      where: { D_E_L_E_T_E_D: false },
      relations: ['mesa', 'estado'],
      order: { fecha_reserva: 'ASC' },
    });
  }

  async findOne(id: number) {
    const reserva = await this.reservaRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['mesa', 'estado'],
    });
    if (!reserva) {
      throw new NotFoundException(`Reserva #${id} no encontrada`);
    }
    return reserva;
  }

  async update(id: number, updateReservaDto: UpdateReservaDto) {
    const reserva = await this.findOne(id);
    if (updateReservaDto.nombre_cliente !== undefined) {
      reserva.nombre_cliente = updateReservaDto.nombre_cliente;
    }
    if (updateReservaDto.telefono !== undefined) {
      reserva.telefono = updateReservaDto.telefono;
    }
    if (updateReservaDto.fecha_reserva !== undefined) {
      reserva.fecha_reserva = new Date(updateReservaDto.fecha_reserva);
    }
    if (updateReservaDto.cantidad_personas !== undefined) {
      reserva.cantidad_personas = updateReservaDto.cantidad_personas;
    }
    if (updateReservaDto.id_mesa !== undefined) {
      reserva.mesa = { id: updateReservaDto.id_mesa } as any;
    }
    if (updateReservaDto.id_estado !== undefined) {
      reserva.estado = { id: updateReservaDto.id_estado } as any;
    }
    await this.reservaRepository.save(reserva);
    return this.findOne(id);
  }

  async remove(id: number) {
    const reserva = await this.findOne(id);
    reserva.D_E_L_E_T_E_D = true;
    await this.reservaRepository.save(reserva);
    return { message: `Reserva #${id} eliminada` };
  }
}
