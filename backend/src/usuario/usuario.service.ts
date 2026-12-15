import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { Usuario } from './entities/usuario.entity';
import { Persona } from '../persona/entities/persona.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsuarioService {
  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
    @InjectRepository(Persona)
    private personaRepository: Repository<Persona>,
    private readonly dataSource: DataSource,
  ) {}

  async create(createUsuarioDto: CreateUsuarioDto) {
    return this.dataSource.transaction(async (manager) => {
      const duplicate = await manager.findOne(Usuario, {
        where: { username: createUsuarioDto.username, D_E_L_E_T_E_D: false },
      });
      if (duplicate)
        throw new ConflictException('El nombre de usuario ya está en uso');
      // Crear persona primero
      const persona = this.personaRepository.create({
        nombre: createUsuarioDto.nombre,
        apellido: createUsuarioDto.apellido,
        telefono: createUsuarioDto.telefono || '',
        email: createUsuarioDto.email || '',
      });
      const savedPersona = await manager.save(persona);

      // Hash password
      const hashedPassword = await bcrypt.hash(createUsuarioDto.password, 10);

      // Crear usuario
      const usuario = this.usuarioRepository.create({
        username: createUsuarioDto.username,
        password: hashedPassword,
        persona: savedPersona,
        rol: { id: createUsuarioDto.id_rol } as any,
        estado: createUsuarioDto.id_estado
          ? ({ id: createUsuarioDto.id_estado } as any)
          : undefined,
      });

      const saved = await manager.save(usuario);
      const result = await manager.findOne(Usuario, {
        where: { id: saved.id },
        relations: ['rol', 'persona', 'estado'],
      });
      if (!result)
        throw new NotFoundException(`Usuario #${saved.id} no encontrado`);
      const { password: _password, ...safeResult } = result;
      return safeResult;
    });
  }

  async findByUsername(username: string): Promise<Usuario | null> {
    return this.usuarioRepository
      .createQueryBuilder('usuario')
      .leftJoinAndSelect('usuario.rol', 'rol')
      .leftJoinAndSelect('rol.estado', 'rol_estado')
      .leftJoinAndSelect('usuario.persona', 'persona')
      .leftJoinAndSelect('usuario.estado', 'estado')
      .addSelect('usuario.password')
      .where('usuario.username = :username', { username })
      .andWhere('usuario.D_E_L_E_T_E_D = :deleted', { deleted: false })
      .getOne();
  }

  async findAll() {
    return this.usuarioRepository.find({
      where: { D_E_L_E_T_E_D: false },
      relations: ['rol', 'persona', 'estado'],
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['rol', 'rol.estado', 'persona', 'estado'],
    });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    return usuario;
  }

  async update(id: number, updateUsuarioDto: UpdateUsuarioDto) {
    return this.dataSource.transaction(async (manager) => {
      const usuario = await manager.findOne(Usuario, {
        where: { id, D_E_L_E_T_E_D: false },
        relations: ['rol', 'persona', 'estado'],
      });
      if (!usuario) {
        throw new NotFoundException(`Usuario #${id} no encontrado`);
      }

      if (
        updateUsuarioDto.username &&
        updateUsuarioDto.username !== usuario.username
      ) {
        const duplicate = await manager.findOne(Usuario, {
          where: { username: updateUsuarioDto.username, D_E_L_E_T_E_D: false },
        });
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException('El nombre de usuario ya está en uso');
        }
      }

      // Actualizar persona dentro de la misma transacción
      if (
        usuario.persona &&
        (updateUsuarioDto.nombre !== undefined ||
          updateUsuarioDto.apellido !== undefined ||
          updateUsuarioDto.telefono !== undefined ||
          updateUsuarioDto.email !== undefined)
      ) {
        if (updateUsuarioDto.nombre)
          usuario.persona.nombre = updateUsuarioDto.nombre;
        if (updateUsuarioDto.apellido)
          usuario.persona.apellido = updateUsuarioDto.apellido;
        if (updateUsuarioDto.telefono !== undefined)
          usuario.persona.telefono = updateUsuarioDto.telefono;
        if (updateUsuarioDto.email !== undefined)
          usuario.persona.email = updateUsuarioDto.email;
        await manager.save(usuario.persona);
      }

      // Actualizar usuario
      if (updateUsuarioDto.username)
        usuario.username = updateUsuarioDto.username;
      if (updateUsuarioDto.password) {
        usuario.password = await bcrypt.hash(updateUsuarioDto.password, 10);
      }
      if (updateUsuarioDto.id_rol) {
        usuario.rol = { id: updateUsuarioDto.id_rol } as any;
      }
      if (updateUsuarioDto.id_estado) {
        usuario.estado = { id: updateUsuarioDto.id_estado } as any;
      }

      await manager.save(usuario);
      const result = await manager.findOne(Usuario, {
        where: { id, D_E_L_E_T_E_D: false },
        relations: ['rol', 'persona', 'estado'],
      });
      if (!result) throw new NotFoundException(`Usuario #${id} no encontrado`);
      const { password: _password, ...safeResult } = result;
      return safeResult;
    });
  }

  async remove(id: number) {
    const usuario = await this.findOne(id);
    usuario.D_E_L_E_T_E_D = true;
    await this.usuarioRepository.save(usuario);
    return { message: `Usuario #${id} eliminado` };
  }
}
