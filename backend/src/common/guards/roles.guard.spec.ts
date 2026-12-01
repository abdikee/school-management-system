import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  const context = (role: UserRole): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    }) as unknown as ExecutionContext;

  beforeEach(() => jest.clearAllMocks());

  it('denies a student from an admin-only endpoint', () => {
    reflector.getAllAndOverride = jest.fn().mockReturnValue([UserRole.SUPER_ADMIN]);

    expect(guard.canActivate(context(UserRole.STUDENT))).toBe(false);
  });

  it('allows an administrator to access an admin-only endpoint', () => {
    reflector.getAllAndOverride = jest.fn().mockReturnValue([UserRole.SUPER_ADMIN]);

    expect(guard.canActivate(context(UserRole.SUPER_ADMIN))).toBe(true);
  });

  it('allows endpoints without role metadata', () => {
    reflector.getAllAndOverride = jest.fn().mockReturnValue(undefined);

    expect(guard.canActivate(context(UserRole.STUDENT))).toBe(true);
  });
});
