import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = ['/auth/login', '/auth/logout'];

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req || !req.method) return true;

    const method = String(req.method).toUpperCase();
    if (SAFE_METHODS.has(method)) return true;

    const path = String(req.originalUrl || req.url || '').split('?')[0];
    if (
      EXEMPT_PATHS.some(
        (exempt) => path === exempt || path.startsWith(`${exempt}/`),
      )
    ) {
      return true;
    }

    // Solo exigir CSRF en sesiones autenticadas por cookie HttpOnly
    if (!req.cookies?.cafeteria_token) return true;

    const cookieToken = String(req.cookies?.cafeteria_csrf || '');
    const headerToken = String(req.headers?.['x-csrf-token'] || '');
    if (!cookieToken || !headerToken) {
      throw new ForbiddenException('Token CSRF inválido o ausente');
    }

    const a = Buffer.from(cookieToken);
    const b = Buffer.from(headerToken);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ForbiddenException('Token CSRF inválido o ausente');
    }

    return true;
  }
}
