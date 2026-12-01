import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, firstValueFrom } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

describe('AuditInterceptor', () => {
  const prisma = {
    auditLog: { create: jest.fn() },
  };
  const interceptor = new AuditInterceptor(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('audits mutations without recording sensitive fields', async () => {
    const request = {
      method: 'POST',
      path: '/users',
      originalUrl: '/api/users',
      url: '/api/users',
      body: {
        email: 'user@example.test',
        password: 'do-not-store',
        refreshToken: 'do-not-store',
      },
      ip: '127.0.0.1',
      get: jest.fn().mockReturnValue('test-agent'),
      user: { id: 'admin-1' },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const next = { handle: () => of({ id: 'created-1' }) } as CallHandler;

    await firstValueFrom(interceptor.intercept(context, next));
    await new Promise((resolve) => setImmediate(resolve));

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'admin-1',
        action: 'POST /users',
        oldData: { email: 'user@example.test' },
        newData: {
          statusCode: 200,
          response: { id: 'created-1' },
        },
      }),
    });
  });

  it('does not create an audit record for unauthenticated requests', async () => {
    const request = {
      method: 'POST',
      path: '/auth/login',
      originalUrl: '/api/auth/login',
      url: '/api/auth/login',
      user: undefined,
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const next = { handle: () => of({ ok: true }) } as CallHandler;

    await firstValueFrom(interceptor.intercept(context, next));

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
});
