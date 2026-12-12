import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard';

describe('CsrfGuard', () => {
  let guard: CsrfGuard;

  beforeEach(() => {
    guard = new CsrfGuard();
  });

  const makeCtx = (req: any): ExecutionContext =>
    ({
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  it('allows GET requests and non-cookie Bearer requests', () => {
    expect(
      guard.canActivate(
        makeCtx({
          method: 'GET',
          originalUrl: '/pedido',
          cookies: { cafeteria_token: 'jwt' },
        }),
      ),
    ).toBe(true);
    expect(
      guard.canActivate(
        makeCtx({
          method: 'POST',
          originalUrl: '/pedido',
          cookies: {},
          headers: {},
        }),
      ),
    ).toBe(true);
  });

  it('rejects cookie-authenticated mutations when CSRF header is missing or mismatched', () => {
    expect(() =>
      guard.canActivate(
        makeCtx({
          method: 'POST',
          originalUrl: '/pedido',
          cookies: { cafeteria_token: 'jwt', cafeteria_csrf: 'secret-csrf' },
          headers: {},
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(
        makeCtx({
          method: 'PATCH',
          originalUrl: '/cuenta/1',
          cookies: { cafeteria_token: 'jwt', cafeteria_csrf: 'secret-csrf' },
          headers: { 'x-csrf-token': 'wrong-csrf' },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows cookie-authenticated mutations when CSRF header matches cookie', () => {
    expect(
      guard.canActivate(
        makeCtx({
          method: 'POST',
          originalUrl: '/pedido',
          cookies: {
            cafeteria_token: 'jwt',
            cafeteria_csrf: 'secret-csrf-123',
          },
          headers: { 'x-csrf-token': 'secret-csrf-123' },
        }),
      ),
    ).toBe(true);
  });
});
