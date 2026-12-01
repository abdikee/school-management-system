import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard({} as Reflector);
  const context = {} as ExecutionContext;

  it('rejects an expired access token', () => {
    expect(() =>
      guard.handleRequest(null, null, new Error('jwt expired'), context),
    ).toThrow('Invalid or expired token');
  });

  it('returns the authenticated user when validation succeeds', () => {
    const user = { id: 'user-1' };

    expect(guard.handleRequest(null, user, null, context)).toBe(user);
  });
});
