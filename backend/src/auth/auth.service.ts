import { Injectable, UnauthorizedException } from '@nestjs/common';
import { hasActiveRole } from './role-access';
import { UsuarioService } from '../usuario/usuario.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private usuarioService: UsuarioService,
    private jwtService: JwtService,
  ) {}

  async validateUser(username: string, pass: string): Promise<any> {
    const user = await this.usuarioService.findByUsername(username);
    if (user && !hasActiveRole(user.rol)) {
      throw new UnauthorizedException('Rol inactivo o eliminado');
    }
    const estadoNombre = String(user?.estado?.nombre ?? '')
      .trim()
      .toLowerCase();
    const estadoAmbito = String(user?.estado?.ambito ?? '')
      .trim()
      .toLowerCase();
    const inactiveStates = new Set([
      'inactivo',
      'bloqueado',
      'deshabilitado',
      'inactive',
      'blocked',
    ]);
    const isInactive =
      Boolean(user?.estado) &&
      (inactiveStates.has(estadoNombre) ||
        inactiveStates.has(estadoAmbito) ||
        user?.estado?.D_E_L_E_T_E_D === true);
    if (user && !isInactive && (await bcrypt.compare(pass, user.password))) {
      const { password: _password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any) {
    if (!hasActiveRole(user?.rol)) {
      throw new UnauthorizedException('Rol inactivo o eliminado');
    }
    // Injectamos el rol para que el Frontend lo pueda leer sin necesidad de pedirlo.
    const payload = {
      username: user.username,
      sub: user.id,
      rol: user.rol?.nombre, // Guardamos el rol en el token Payload
    };

    return {
      access_token: this.jwtService.sign(payload),
      usuario: {
        id: user.id,
        username: user.username,
        rol: user.rol?.nombre,
        persona: user.persona,
      },
    };
  }
}
