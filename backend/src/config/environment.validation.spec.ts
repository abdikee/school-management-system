import { validateEnvironment } from './environment.validation';

describe('validateEnvironment', () => {
  const validConfig = {
    DATABASE_URL: 'postgresql://user:password@localhost:5432/school_management?schema=public',
    JWT_SECRET: 'a'.repeat(48),
    JWT_REFRESH_SECRET: 'b'.repeat(48),
  };

  it('accepts a PostgreSQL URL and distinct strong secrets', () => {
    expect(validateEnvironment(validConfig)).toBe(validConfig);
  });

  it('rejects missing database configuration', () => {
    expect(() => validateEnvironment({ ...validConfig, DATABASE_URL: '' }))
      .toThrow('DATABASE_URL is required');
  });

  it('rejects short or reused JWT secrets', () => {
    expect(() => validateEnvironment({ ...validConfig, JWT_SECRET: 'short' }))
      .toThrow('JWT_SECRET must contain at least 32 characters');
    expect(() => validateEnvironment({
      ...validConfig,
      JWT_REFRESH_SECRET: validConfig.JWT_SECRET,
    })).toThrow('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  });
});
