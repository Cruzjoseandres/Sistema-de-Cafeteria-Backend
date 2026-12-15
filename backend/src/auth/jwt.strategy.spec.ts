import { UnauthorizedException } from '@nestjs/common';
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
