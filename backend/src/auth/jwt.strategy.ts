import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsuarioService } from '../usuario/usuario.service';
import { hasActiveRole } from './role-access';

const INACTIVE_STATES = new Set([
  'inactivo',
  'bloqueado',
  'deshabilitado',
  'inactive',
  'blocked',
]);

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usuarioService: UsuarioService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: any) => req?.cookies?.cafeteria_token ?? null,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    if (!payload?.sub) {
      throw new UnauthorizedException('Token inválido');
    }
    let user: any;
    try {
      user = await this.usuarioService.findOne(Number(payload.sub));
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw new UnauthorizedException('Usuario no encontrado o eliminado');
      }
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new ServiceUnavailableException(
        'Servicio temporalmente no disponible. Intenta nuevamente.',
      );
    }
    const estadoNombre = String(user?.estado?.nombre ?? '')
      .trim()
      .toLowerCase();
    const estadoAmbito = String(user?.estado?.ambito ?? '')
      .trim()
      .toLowerCase();
    const isInactive =
      Boolean(user?.estado) &&
      (INACTIVE_STATES.has(estadoNombre) ||
        INACTIVE_STATES.has(estadoAmbito) ||
        user?.estado?.D_E_L_E_T_E_D === true);
    if (!user || user.D_E_L_E_T_E_D || isInactive || !hasActiveRole(user.rol)) {
      throw new UnauthorizedException('Usuario inactivo o bloqueado');
    }
    const currentRol = user.rol?.nombre;
    if (payload.rol && currentRol !== payload.rol) {
      throw new UnauthorizedException(
        'Los permisos del usuario cambiaron. Inicie sesión nuevamente.',
      );
    }
    return { userId: user.id, username: user.username, rol: currentRol };
  }
}
