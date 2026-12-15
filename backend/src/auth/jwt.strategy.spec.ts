import {
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usuarioServiceMock: { findOne: jest.Mock };

  beforeEach(() => {
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('test-jwt-secret'),
    } as unknown as ConfigService;

    usuarioServiceMock = {
      findOne: jest.fn(),
    };

    strategy = new JwtStrategy(configService, usuarioServiceMock as any);
  });

  it('rejects a missing user with 401', async () => {
    usuarioServiceMock.findOne.mockRejectedValue(new NotFoundException());

    const request = strategy.validate({ sub: 7 });
    await expect(request).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(request).rejects.toMatchObject({
      status: 401,
      message: 'Usuario no encontrado o eliminado',
    });
  });

  it('rejects a database connection failure with 503 instead of 401', async () => {
    usuarioServiceMock.findOne.mockRejectedValue(
      Object.assign(new Error('connection failure'), { code: '08006' }),
    );

    const request = strategy.validate({ sub: 7 });
    await expect(request).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(request).rejects.not.toBeInstanceOf(UnauthorizedException);
    await expect(request).rejects.toMatchObject({
      status: 503,
      message: 'Servicio temporalmente no disponible. Intenta nuevamente.',
    });
  });

  it('preserves an explicit unauthorized rejection from the user service', async () => {
    const error = new UnauthorizedException('Usuario bloqueado');
    usuarioServiceMock.findOne.mockRejectedValue(error);

    await expect(strategy.validate({ sub: 7 })).rejects.toBe(error);
  });

  it('allows an active user whose role matches the JWT', async () => {
    usuarioServiceMock.findOne.mockResolvedValue({
      id: 7,
      username: 'admin1',
      D_E_L_E_T_E_D: false,
      rol: { nombre: 'ADMINISTRADOR' },
      estado: { nombre: 'Activo', D_E_L_E_T_E_D: false },
    });

    const result = await strategy.validate({
      sub: 7,
      username: 'admin1',
      rol: 'ADMINISTRADOR',
    });
    expect(result).toEqual({
      userId: 7,
      username: 'admin1',
      rol: 'ADMINISTRADOR',
    });
  });

  it.each([
    null,
    { nombre: 'ADMINISTRADOR', D_E_L_E_T_E_D: true },
    { nombre: 'ADMINISTRADOR', estado: { nombre: 'Inactivo' } },
  ])('rejects a missing, deleted or inactive role: %j', async (rol) => {
    usuarioServiceMock.findOne.mockResolvedValue({
      id: 7,
      rol,
      estado: { nombre: 'Activo' },
    });
    await expect(strategy.validate({ sub: 7 })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an already-open session immediately when the user is blocked/inactive', async () => {
    usuarioServiceMock.findOne.mockResolvedValue({
      id: 7,
      username: 'admin1',
      D_E_L_E_T_E_D: false,
      rol: { nombre: 'ADMINISTRADOR' },
      estado: { nombre: 'Bloqueado', D_E_L_E_T_E_D: false },
    });

    await expect(
      strategy.validate({ sub: 7, username: 'admin1', rol: 'ADMINISTRADOR' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an already-open session immediately when the user role changed', async () => {
    usuarioServiceMock.findOne.mockResolvedValue({
      id: 7,
      username: 'admin1',
      D_E_L_E_T_E_D: false,
      rol: { nombre: 'MESERO' },
      estado: { nombre: 'Activo', D_E_L_E_T_E_D: false },
    });

    await expect(
      strategy.validate({ sub: 7, username: 'admin1', rol: 'ADMINISTRADOR' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
