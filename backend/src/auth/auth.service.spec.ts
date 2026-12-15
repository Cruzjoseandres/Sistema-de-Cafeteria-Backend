import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService role access', () => {
  it.each([null, { D_E_L_E_T_E_D: true }, { estado: { nombre: 'Inactivo' } }])(
    'rejects login and credential validation for a revoked role: %j',
    async (rol) => {
      const user = {
        id: 1,
        username: 'admin',
        rol,
        estado: { nombre: 'Activo' },
      };
      const jwt = { sign: jest.fn() };
      const service = new AuthService(
        { findByUsername: jest.fn().mockResolvedValue(user) } as any,
        jwt as any,
      );
      await expect(service.validateUser('admin', 'password')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login(user)).rejects.toThrow(UnauthorizedException);
      expect(jwt.sign).not.toHaveBeenCalled();
    },
  );
});
