import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ReceiptService } from './receipt.service';

describe('ReceiptService access scope', () => {
  const createPrismaMock = () => ({
    receipt: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    student: { findUnique: jest.fn() },
    parent: { findUnique: jest.fn() },
    parentStudent: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
  });

  it('rejects a parent from viewing a receipt for an unverified child', async () => {
    const prisma = createPrismaMock();
    prisma.receipt.findUnique.mockResolvedValue({ id: 'receipt-1', studentId: 'student-1' });
    prisma.parent.findUnique.mockResolvedValue({ id: 'parent-1' });
    prisma.parentStudent.findFirst.mockResolvedValue(null);
    const service = new ReceiptService(prisma as unknown as PrismaService);

    await expect(
      service.getReceiptById('receipt-1', 'parent-user', UserRole.PARENT),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.parentStudent.findFirst).toHaveBeenCalledWith({
      where: { parentId: 'parent-1', studentId: 'student-1', isVerified: true },
    });
  });

  it('rejects student receipt queries for another student', async () => {
    const prisma = createPrismaMock();
    prisma.student.findUnique.mockResolvedValue({ id: 'student-1' });
    const service = new ReceiptService(prisma as unknown as PrismaService);

    await expect(
      service.getReceipts('student-user', UserRole.STUDENT, { studentId: 'student-2' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.receipt.findMany).not.toHaveBeenCalled();
  });

  it('filters parent receipt history to verified child links', async () => {
    const prisma = createPrismaMock();
    prisma.parent.findUnique.mockResolvedValue({ id: 'parent-1' });
    prisma.parentStudent.findMany.mockResolvedValue([{ studentId: 'verified-student' }]);
    const service = new ReceiptService(prisma as unknown as PrismaService);

    await service.getReceipts('parent-user', UserRole.PARENT);

    expect(prisma.parentStudent.findMany).toHaveBeenCalledWith({
      where: { parentId: 'parent-1', isVerified: true },
      select: { studentId: true },
    });
    expect(prisma.receipt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { studentId: { in: ['verified-student'] } } }),
    );
  });
});
