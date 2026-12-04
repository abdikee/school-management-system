import { ConflictException, NotFoundException } from '@nestjs/common';
import { UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService.createManagedAccount', () => {
  const created = {
    id: 'user-1',
    email: 'staff@example.edu.et',
    firstName: 'Aster',
    lastName: 'Bekele',
    phone: null,
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
    schoolId: 'school-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const tx = {
    user: { create: jest.fn().mockResolvedValue(created) },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(null) },
    school: { findUnique: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  let service: UsersService;
  let hashSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.school.findUnique.mockResolvedValue({ id: 'school-1' });
    tx.user.create.mockResolvedValue(created);
    hashSpy = jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-password' as never);
    service = new UsersService(prisma as unknown as PrismaService);
  });

  afterEach(() => hashSpy.mockRestore());

  it('creates an admin account and audit event in the same transaction without returning a password hash', async () => {
    const result = await service.createManagedAccount('actor-1', {
      email: ' STAFF@EXAMPLE.EDU.ET ',
      password: 'a-secure-password',
      firstName: ' Aster ',
      lastName: ' Bekele ',
      role: 'ADMIN',
      schoolId: 'school-1',
    });

    expect(hashSpy).toHaveBeenCalledWith('a-secure-password', 12);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        email: 'staff@example.edu.et',
        passwordHash: 'hashed-password',
        firstName: 'Aster',
        lastName: 'Bekele',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      }),
    }));
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'actor-1',
        action: 'MANAGED_ACCOUNT_CREATED',
        entity: 'User',
        entityId: created.id,
      }),
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email before opening a transaction', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });
    await expect(service.createManagedAccount('actor-1', {
      email: 'staff@example.edu.et', password: 'a-secure-password', firstName: 'Aster',
      lastName: 'Bekele', role: 'REGISTRAR',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a school identifier that does not exist', async () => {
    prisma.school.findUnique.mockResolvedValue(null);
    await expect(service.createManagedAccount('actor-1', {
      email: 'staff@example.edu.et', password: 'a-secure-password', firstName: 'Aster',
      lastName: 'Bekele', role: 'REGISTRAR', schoolId: 'missing-school',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('treats a blank school identifier as no school assignment', async () => {
    await service.createManagedAccount('actor-1', {
      email: 'staff@example.edu.et', password: 'a-secure-password', firstName: 'Aster',
      lastName: 'Bekele', role: 'ADMIN', schoolId: '  ',
    });

    expect(prisma.school.findUnique).not.toHaveBeenCalled();
    expect(tx.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ schoolId: undefined }),
    }));
  });

  it('prevents deactivating a Super Administrator account', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'root-user', role: UserRole.SUPER_ADMIN });
    await expect(service.updateStatus('root-user', UserStatus.INACTIVE)).rejects.toThrow(
      'Super Administrator accounts cannot be deactivated through this endpoint',
    );
  });

  it('prevents deleting a Super Administrator account', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'root-user', role: UserRole.SUPER_ADMIN });
    await expect(service.delete('root-user')).rejects.toThrow(
      'Super Administrator accounts cannot be deleted',
    );
  });
});
