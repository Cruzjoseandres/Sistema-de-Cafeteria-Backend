import { ConflictException, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;

  beforeEach(() => {
    interceptor = new IdempotencyInterceptor();
    (IdempotencyInterceptor as any).store.clear();
  });

  const makeContext = (body: any, key?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          originalUrl: '/pedido/1/sync-draft',
          headers: { 'x-idempotency-key': key },
          user: { userId: 1 },
          body,
        }),
        getResponse: () => ({ setHeader: jest.fn() }),
      }),
    }) as unknown as ExecutionContext;

  it('replays identical payload and throws ConflictException on changed payload with same key', async () => {
    const first = await lastValueFrom(
      interceptor.intercept(
        makeContext(
          { newCuentas: [{ tempId: -1, nombre_cliente: 'A' }] },
          'k-same',
        ),
        {
          handle: () => of({ ok: true, id: 10 }),
        },
      ),
    );
    expect(first).toEqual({ ok: true, id: 10 });

    const replay = await lastValueFrom(
      interceptor.intercept(
        makeContext(
          { newCuentas: [{ tempId: -1, nombre_cliente: 'A' }] },
          'k-same',
        ),
        {
          handle: () => of({ ok: true, id: 99 }),
        },
      ),
    );
    expect(replay).toEqual({ ok: true, id: 10 });

    expect(() =>
      interceptor.intercept(
        makeContext(
          { newCuentas: [{ tempId: -1, nombre_cliente: 'B' }] },
          'k-same',
        ),
        {
          handle: () => of({ ok: true, id: 99 }),
        },
      ),
    ).toThrow(ConflictException);
  });

  it('executes identical consecutive POSTs without an explicit key', async () => {
    const handler = { handle: jest.fn(() => of({ ok: true })) };
    const context = makeContext({ id_producto: 1, cantidad: 1 });
    await lastValueFrom(interceptor.intercept(context, handler));
    await lastValueFrom(interceptor.intercept(context, handler));
    expect(handler.handle).toHaveBeenCalledTimes(2);
  });
});
