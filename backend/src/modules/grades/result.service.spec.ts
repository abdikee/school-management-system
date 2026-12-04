import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ResultService } from './result.service';

describe('ResultService publication notifications', () => {
  it('notifies the student and verified parents when a semester result is published', async () => {
    const updatedResult = { id: 'result-1', studentId: 'student-1', status: 'PUBLISHED' };
    const tx = {
      semesterResult: { update: jest.fn().mockResolvedValue(updatedResult) },
      auditLog: { create: jest.fn() },
      student: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'student-user-1',
          parentRelations: [{ parent: { userId: 'parent-user-1' } }],
        }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'student-user-1', notificationPreference: null },
          { id: 'parent-user-1', notificationPreference: null },
        ]),
      },
      notification: { createMany: jest.fn() },
    };
    const prisma = {
      semesterResult: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'result-1',
          studentId: 'student-1',
          status: 'APPROVED',
        }),
      },
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    };
    const service = new ResultService(prisma as unknown as PrismaService);

    await service.publishSemesterResult('result-1', 'principal-user', UserRole.PRINCIPAL);

    expect(tx.student.findUnique).toHaveBeenCalledWith({
      where: { id: 'student-1' },
      select: {
        userId: true,
        parentRelations: {
          where: { isVerified: true },
          select: { parent: { select: { userId: true } } },
        },
      },
    });
    expect(tx.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ userId: 'student-user-1', type: 'RESULT_PUBLISHED' }),
        expect.objectContaining({ userId: 'parent-user-1', type: 'RESULT_PUBLISHED' }),
      ],
    });
  });
});
