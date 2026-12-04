import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignmentsService } from './assignments.service';

function createPrismaMock() {
  return {
    student: { findUnique: jest.fn() },
    studentAssignment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    studentAssignmentSubmission: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

describe('AssignmentsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: AssignmentsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new AssignmentsService(
      prisma as unknown as PrismaService,
      { get: jest.fn().mockReturnValue(5 * 1024 * 1024) } as unknown as ConfigService,
    );
  });

  it('limits student assignment queries to published work for the student class', async () => {
    prisma.student.findUnique.mockResolvedValue({ id: 'student-1', classId: 'class-1' });
    prisma.studentAssignment.findMany.mockResolvedValue([]);

    await service.getStudentAssignments('user-1');

    expect(prisma.studentAssignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'PUBLISHED',
          classSubject: { classId: 'class-1' },
        },
        include: expect.objectContaining({
          submissions: expect.objectContaining({ where: { studentId: 'student-1' } }),
        }),
      }),
    );
  });

  it('creates in-app notifications for active students when an assignment is published', async () => {
    prisma.studentAssignment.findFirst.mockResolvedValue({ id: 'assignment-1', status: 'DRAFT' });
    const published = {
      id: 'assignment-1',
      title: 'Algebra practice',
      status: 'PUBLISHED',
      classSubject: { classId: 'class-1' },
    };
    const tx = {
      studentAssignment: { update: jest.fn().mockResolvedValue(published) },
      auditLog: { create: jest.fn() },
      student: { findMany: jest.fn().mockResolvedValue([{ userId: 'student-user-1' }]) },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'student-user-1', notificationPreference: null },
        ]),
      },
      notification: { createMany: jest.fn() },
    };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));

    await service.publishAssignment('teacher-user', 'assignment-1');

    expect(tx.student.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { classId: 'class-1', user: { status: 'ACTIVE' } } }),
    );
    expect(tx.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: 'student-user-1',
          type: 'ASSIGNMENT_PUBLISHED',
          data: { assignmentId: 'assignment-1' },
        }),
      ],
    });
  });

  it('accepts and flags work submitted after the deadline', async () => {
    prisma.student.findUnique.mockResolvedValue({ id: 'student-1', classId: 'class-1' });
    prisma.studentAssignment.findFirst.mockResolvedValue({
      id: 'assignment-1',
      dueAt: new Date('2020-01-01T00:00:00.000Z'),
      maxPoints: 10,
    });
    const tx = {
      studentAssignmentSubmission: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'submission-1' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));

    const result = await service.submitAssignment('user-1', 'assignment-1', { content: 'My answer' });

    expect(tx.studentAssignmentSubmission.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        assignmentId: 'assignment-1',
        studentId: 'student-1',
        content: 'My answer',
        isLate: true,
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ newData: expect.objectContaining({ isLate: true }) }) }),
    );
    expect(result).toMatchObject({ id: 'submission-1', attachments: [] });
  });

  it('does not let a student change a graded submission', async () => {
    prisma.student.findUnique.mockResolvedValue({ id: 'student-1', classId: 'class-1' });
    prisma.studentAssignment.findFirst.mockResolvedValue({
      id: 'assignment-1',
      dueAt: new Date('2035-01-01T00:00:00.000Z'),
      maxPoints: 10,
    });
    const tx = {
      studentAssignmentSubmission: {
        findUnique: jest.fn().mockResolvedValue({ id: 'submission-1', status: 'GRADED' }),
        create: jest.fn(),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));

    await expect(
      service.submitAssignment('user-1', 'assignment-1', { content: 'Changed answer' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.studentAssignmentSubmission.update).not.toHaveBeenCalled();
  });
});
