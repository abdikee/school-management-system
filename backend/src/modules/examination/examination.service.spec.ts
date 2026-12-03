import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MarkEntryStatus, MarkStatus, ExaminationStatus } from '@prisma/client';
import { ExaminationService } from './examination.service';

describe('ExaminationService marks workflow', () => {
  let service: ExaminationService;
  let prisma: any;
  const schedule = {
    id: 'schedule-1',
    examinationId: 'exam-1',
    classSubjectId: 'class-subject-1',
    subjectId: 'subject-1',
    date: new Date('2026-01-10'),
    maxMark: 50,
    weight: 30,
    classSubject: { classId: 'class-1', class: { id: 'class-1' }, subject: { id: 'subject-1' } },
  };
  const examination = { id: 'exam-1', createdById: 'admin-1', status: ExaminationStatus.IN_PROGRESS, schedules: [schedule] };

  beforeEach(() => {
    prisma = {
      examination: { findUnique: jest.fn().mockResolvedValue(examination) },
      teacher: { findUnique: jest.fn().mockResolvedValue({ id: 'teacher-1' }) },
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'PRINCIPAL' }) },
      classSubject: { findUnique: jest.fn().mockResolvedValue({ teacherId: 'teacher-1' }) },
      student: { findUnique: jest.fn().mockResolvedValue({ id: 'student-1', classId: 'class-1' }) },
      examAttendance: { findUnique: jest.fn().mockResolvedValue({ status: MarkEntryStatus.PRESENT }) },
      assessment: { findFirst: jest.fn().mockResolvedValue({ id: 'assessment-1' }) },
      grade: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), findMany: jest.fn() },
      examSchedule: { findUnique: jest.fn(), findMany: jest.fn() },
      $transaction: jest.fn((callback: (transaction: any) => any) => callback(prisma)),
      markHistory: { create: jest.fn() },
    };
    service = new ExaminationService(prisma);
  });

  it('rejects a score above the schedule maximum', async () => {
    await expect(service.enterMark({
      examinationId: 'exam-1', scheduleId: 'schedule-1', studentId: 'student-1', score: 51,
      status: MarkEntryStatus.PRESENT, teacherId: 'teacher-user-1',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.grade.create).not.toHaveBeenCalled();
  });

  it('denies a teacher who is not assigned to the scheduled class subject', async () => {
    prisma.classSubject.findUnique.mockResolvedValue({ teacherId: 'another-teacher' });
    await expect(service.enterMark({
      examinationId: 'exam-1', scheduleId: 'schedule-1', studentId: 'student-1', score: 20,
      status: MarkEntryStatus.PRESENT, teacherId: 'teacher-user-1',
    })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not convert an incomplete attendance record into a zero mark', async () => {
    prisma.examAttendance.findUnique.mockResolvedValue({ status: MarkEntryStatus.INCOMPLETE });
    const result = await service.enterMark({
      examinationId: 'exam-1', scheduleId: 'schedule-1', studentId: 'student-1', score: undefined,
      status: MarkEntryStatus.INCOMPLETE, teacherId: 'teacher-user-1',
    });
    expect(result).toMatchObject({ recorded: false, status: MarkEntryStatus.INCOMPLETE });
    expect(prisma.grade.create).not.toHaveBeenCalled();
  });

  it('prevents a reviewer from approving their own submitted mark', async () => {
    prisma.examination.findUnique.mockResolvedValue({ id: 'exam-1' });
    prisma.examSchedule.findUnique.mockResolvedValue({ ...schedule, classSubject: { teacher: { id: 'teacher-1' } } });
    prisma.grade.findMany.mockResolvedValue([{
      id: 'grade-1', studentId: 'student-1', score: 20, gradedBy: { userId: 'reviewer-user-1' },
    }]);
    await expect(service.reviewMarks({
      examinationId: 'exam-1', scheduleId: 'schedule-1', reviewerId: 'reviewer-user-1', action: 'APPROVE',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grade.update).not.toHaveBeenCalled();
  });

  it('approves submitted marks and records the review transition atomically', async () => {
    prisma.examination.findUnique.mockResolvedValue({ id: 'exam-1' });
    prisma.examSchedule.findUnique.mockResolvedValue({ ...schedule, classSubject: { teacher: { id: 'teacher-1' } } });
    prisma.grade.findMany.mockResolvedValue([{
      id: 'grade-1', studentId: 'student-1', score: 20, markStatus: MarkStatus.SUBMITTED,
      gradedBy: { userId: 'teacher-user-1' },
    }]);
    await service.reviewMarks({
      examinationId: 'exam-1', scheduleId: 'schedule-1', reviewerId: 'reviewer-user-1', action: 'APPROVE',
    });
    expect(prisma.grade.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'grade-1' }, data: { markStatus: MarkStatus.APPROVED, isPublished: false },
    }));
    expect(prisma.markHistory.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ studentId: 'student-1', previousStatus: MarkStatus.SUBMITTED, newStatus: MarkStatus.APPROVED }),
    }));
  });

  it('records published-mark correction requests and keeps them pending approval', async () => {
    prisma.examination.findUnique.mockResolvedValue({ id: 'exam-1', status: ExaminationStatus.COMPLETED });
    prisma.examSchedule.findUnique.mockResolvedValue(schedule);
    prisma.grade.findUnique.mockResolvedValue({ id: 'grade-1', score: 20, isPublished: true, markStatus: MarkStatus.APPROVED });
    const result = await service.requestMarkCorrection({
      examinationId: 'exam-1', scheduleId: 'schedule-1', studentId: 'student-1', newScore: 25,
      reason: 'Scoring transcription error', requestedById: 'principal-1',
    });
    expect(result).toMatchObject({ previousScore: 20, newScore: 25 });
    expect(prisma.grade.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'grade-1' }, data: { markStatus: MarkStatus.CORRECTED },
    }));
    expect(prisma.markHistory.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ previousScore: 20, newScore: 25, newStatus: MarkStatus.CORRECTED }),
    }));
  });

  it('publishes only approved marks in a separately audited transition', async () => {
    prisma.examSchedule.findUnique.mockResolvedValue(schedule);
    prisma.grade.findMany.mockResolvedValue([{
      id: 'grade-1', studentId: 'student-1', score: 20, gradedBy: { userId: 'teacher-user-1' },
    }]);
    await service.publishMarks({ examinationId: 'exam-1', scheduleId: 'schedule-1', publisherId: 'principal-1' });
    expect(prisma.grade.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'grade-1' }, data: { markStatus: MarkStatus.PUBLISHED, isPublished: true },
    }));
    expect(prisma.markHistory.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ previousStatus: MarkStatus.APPROVED, newStatus: MarkStatus.PUBLISHED }),
    }));
  });
});
