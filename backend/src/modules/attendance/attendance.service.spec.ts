import {
  AttendanceSessionStatus,
  AttendanceStatus,
  CorrectionStatus,
  UserRole,
} from '@prisma/client';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AttendanceService } from './attendance.service';

describe('AttendanceService', () => {
  const makePrisma = () => ({
    class: { findFirst: jest.fn(), findUnique: jest.fn() },
    classSubject: { findMany: jest.fn(), findUnique: jest.fn() },
    attendance: { findMany: jest.fn(), findUnique: jest.fn() },
    attendanceSession: { findUnique: jest.fn() },
    attendanceCorrection: { findUnique: jest.fn() },
    attendanceSetting: { findUnique: jest.fn() },
    student: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
    parentStudent: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  });

  it('only loads the roster for a teacher assigned to the class', async () => {
    const prisma = makePrisma();
    prisma.class.findFirst.mockResolvedValue({ id: 'class-1' });
    prisma.classSubject.findMany.mockResolvedValue([]);
    prisma.attendance.findMany.mockResolvedValue([]);
    prisma.student.findMany.mockResolvedValue([
      { id: 'student-1', studentId: 'S-1', user: { id: 'user-1', firstName: 'A', lastName: 'B' } },
    ]);

    const service = new AttendanceService(prisma as unknown as PrismaService);
    const roster = await service.getTodaysAttendance(
      'class-1',
      undefined,
      UserRole.HOMEROOM_TEACHER,
      'teacher-1',
    );

    expect(roster).toHaveLength(1);
    expect(prisma.student.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { classId: 'class-1', status: 'ACTIVE' } }),
    );
  });

  it('rejects roster access for an unassigned teacher', async () => {
    const prisma = makePrisma();
    prisma.class.findFirst.mockResolvedValue(null);
    prisma.classSubject.findMany.mockResolvedValue([]);
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await expect(
      service.getTodaysAttendance('class-2', undefined, UserRole.TEACHER, 'teacher-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student.findMany).not.toHaveBeenCalled();
  });

  it('does not overwrite attendance when a bulk submission is repeated', async () => {
    const prisma = makePrisma();
    prisma.class.findUnique.mockResolvedValue({ students: [{ id: 'student-1' }] });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
    prisma.attendance.findMany.mockResolvedValue([{ studentId: 'student-1' }]);
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await expect(
      service.bulkRecordAttendance({
        classId: 'class-1',
        date: new Date('2026-12-01T00:00:00.000Z'),
        records: [{ studentId: 'student-1', status: AttendanceStatus.ABSENT }],
        recordedById: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate student rows in one bulk submission', async () => {
    const prisma = makePrisma();
    prisma.class.findUnique.mockResolvedValue({ students: [{ id: 'student-1' }] });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await expect(
      service.bulkRecordAttendance({
        classId: 'class-1',
        date: new Date('2026-12-01T00:00:00.000Z'),
        records: [
          { studentId: 'student-1', status: AttendanceStatus.PRESENT },
          { studentId: 'student-1', status: AttendanceStatus.ABSENT },
        ],
        recordedById: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.attendance.findMany).not.toHaveBeenCalled();
  });

  it('keeps excused records out of the attendance-rate denominator', async () => {
    const prisma = makePrisma();
    prisma.student.findMany.mockResolvedValue([
      { id: 'student-1', studentId: 'S-1', user: { id: 'user-1', firstName: 'A', lastName: 'B' } },
    ]);
    prisma.attendance.findMany.mockResolvedValue([
      { studentId: 'student-1', status: AttendanceStatus.PRESENT, date: new Date('2026-12-01T00:00:00.000Z') },
      { studentId: 'student-1', status: AttendanceStatus.ABSENT, date: new Date('2026-12-02T00:00:00.000Z') },
      { studentId: 'student-1', status: AttendanceStatus.EXCUSED, date: new Date('2026-12-03T00:00:00.000Z') },
    ]);
    const service = new AttendanceService(prisma as unknown as PrismaService);

    const report = await service.getClassAttendanceReport('class-1');

    expect(report.summary.attendanceRate).toBe(50);
    expect(report.studentSummaries[0].attendanceRate).toBe(50);
  });

  it('prevents a closed session from accepting attendance', async () => {
    const prisma = makePrisma();
    prisma.student.findUnique.mockResolvedValue({ id: 'student-1', classId: 'class-1' });
    prisma.class.findUnique.mockResolvedValue({ id: 'class-1' });
    prisma.attendanceSession.findUnique.mockResolvedValue({
      id: 'session-1',
      classId: 'class-1',
      subjectId: null,
      date: new Date('2026-12-01T00:00:00.000Z'),
      status: AttendanceSessionStatus.CLOSED,
      isLocked: true,
    });
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await expect(
      service.recordAttendance({
        studentId: 'student-1',
        classId: 'class-1',
        sessionId: 'session-1',
        date: new Date('2026-12-01T00:00:00.000Z'),
        status: AttendanceStatus.PRESENT,
        recordedById: 'user-1',
      }),
    ).rejects.toThrow('Cannot record attendance for a closed session');
  });

  it('does not allow a correction requester to approve their own request', async () => {
    const prisma = makePrisma();
    prisma.attendanceCorrection.findUnique.mockResolvedValue({
      id: 'correction-1',
      status: CorrectionStatus.PENDING,
      requestedById: 'user-1',
      attendanceId: 'attendance-1',
      previousStatus: AttendanceStatus.ABSENT,
    });
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await expect(
      service.reviewCorrection('correction-1', {
        status: CorrectionStatus.APPROVED,
        reviewedById: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records approval history and applies an approved attendance correction atomically', async () => {
    const correction = {
      id: 'correction-1',
      status: CorrectionStatus.PENDING,
      requestedById: 'requester-1',
      attendanceId: 'attendance-1',
      previousStatus: AttendanceStatus.ABSENT,
      requestedStatus: AttendanceStatus.PRESENT,
    };
    const tx = {
      attendance: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'attendance-1',
          status: AttendanceStatus.ABSENT,
          session: null,
        }),
        update: jest.fn().mockResolvedValue({ id: 'attendance-1', status: AttendanceStatus.PRESENT }),
      },
      attendanceCorrection: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({
          ...correction,
          status: CorrectionStatus.APPROVED,
          reviewedById: 'reviewer-1',
        }),
      },
    };
    const prisma = makePrisma();
    prisma.attendanceCorrection.findUnique.mockResolvedValue(correction);
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    );
    const service = new AttendanceService(prisma as unknown as PrismaService);

    await service.reviewCorrection('correction-1', {
      status: CorrectionStatus.APPROVED,
      reviewedById: 'reviewer-1',
      reviewNotes: 'Verified against the class register',
    });

    expect(tx.attendanceCorrection.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'correction-1', status: CorrectionStatus.PENDING },
        data: expect.objectContaining({
          status: CorrectionStatus.APPROVED,
          reviewedById: 'reviewer-1',
          reviewNotes: 'Verified against the class register',
        }),
      }),
    );
    expect(tx.attendance.update).toHaveBeenCalledWith({
      where: { id: 'attendance-1' },
      data: { status: AttendanceStatus.PRESENT },
    });
  });
});
