import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  AssignmentWorkflowStatus,
  NotificationType,
  TimetableStatus,
  UserRole,
} from '@prisma/client';
import { AcademicService } from './academic.service';
import { TeacherTimetableService } from './teacher-timetable.service';

describe('Task 4 — Teacher Assignments & Timetable (T-0418, T-0419, T-0420)', () => {
  const makePrisma = () => ({
    class: { findUnique: jest.fn() },
    classSubject: { findUnique: jest.fn() },
    timetable: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    schoolDayConfig: { count: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), upsert: jest.fn() },
    period: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    classroom: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    timetableEntry: { findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    teacher: { findUnique: jest.fn() },
    student: { findUnique: jest.fn(), findFirst: jest.fn() },
    teacherAssignment: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    teacherAssignmentHistory: { create: jest.fn(), findMany: jest.fn() },
    notification: { create: jest.fn() },
    academicYear: { findUnique: jest.fn() },
    semester: { findUnique: jest.fn() },
    school: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  });

  // =========================================================================
  // T-0418: Teacher, class, classroom conflicts & break-period rejection
  // =========================================================================
  describe('T-0418 — Timetable conflict rejection', () => {
    it('rejects class time-slot conflict', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.class.findUnique.mockResolvedValue({ id: 'cls-1', gradeLevel: { schoolId: 'sch-1' } });
      prisma.classSubject.findUnique.mockResolvedValue({ id: 'cs-1' });
      prisma.schoolDayConfig.count.mockResolvedValue(0);
      prisma.timetableEntry.findFirst.mockResolvedValueOnce({ id: 'existing-class-slot' });

      await expect(
        service.createTimetableEntry({
          classId: 'cls-1',
          subjectId: 'sub-1',
          teacherId: 'tch-1',
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:45',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects teacher time-slot conflict', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.class.findUnique.mockResolvedValue({ id: 'cls-2', gradeLevel: { schoolId: 'sch-1' } });
      prisma.classSubject.findUnique.mockResolvedValue({ id: 'cs-2' });
      prisma.schoolDayConfig.count.mockResolvedValue(0);
      prisma.timetableEntry.findFirst
        .mockResolvedValueOnce(null) // no class conflict
        .mockResolvedValueOnce({ id: 'teacher-conflict' }); // teacher conflict

      await expect(
        service.createTimetableEntry({
          classId: 'cls-2',
          subjectId: 'sub-1',
          teacherId: 'tch-1',
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:45',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects classroom conflict on create and update', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.class.findUnique.mockResolvedValue({ id: 'cls-2', gradeLevel: { schoolId: 'sch-1' } });
      prisma.classSubject.findUnique.mockResolvedValue({ id: 'cs-2' });
      prisma.schoolDayConfig.count.mockResolvedValue(0);
      prisma.classroom.findUnique.mockResolvedValue({ id: 'room-101', name: 'Room 101', isActive: true });
      prisma.timetableEntry.findFirst
        .mockResolvedValueOnce(null) // no class conflict
        .mockResolvedValueOnce(null) // no teacher conflict
        .mockResolvedValueOnce({ id: 'room-conflict' }); // classroom conflict

      await expect(
        service.createTimetableEntry({
          classId: 'cls-2',
          subjectId: 'sub-1',
          teacherId: 'tch-2',
          classroomId: 'room-101',
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:45',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      // Update also checks classroom conflict
      prisma.timetableEntry.findUnique.mockResolvedValue({
        id: 'entry-1',
        classId: 'cls-2',
        subjectId: 'sub-1',
        teacherId: 'tch-2',
        timetableId: null,
        periodId: null,
        classroomId: 'room-101',
        semesterId: null,
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '08:45',
        room: 'Room 101',
      });
      prisma.timetableEntry.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'room-conflict-2' });

      await expect(
        service.updateTimetableEntry('entry-1', { classroomId: 'room-101' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects scheduling inside a break period or inactive school day', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.class.findUnique.mockResolvedValue({ id: 'cls-1', gradeLevel: { schoolId: 'sch-1' } });
      prisma.classSubject.findUnique.mockResolvedValue({ id: 'cs-1' });
      prisma.schoolDayConfig.count.mockResolvedValue(1);
      prisma.schoolDayConfig.findUnique.mockResolvedValue({ dayOfWeek: 0, isActive: false });

      await expect(
        service.createTimetableEntry({
          classId: 'cls-1',
          subjectId: 'sub-1',
          dayOfWeek: 0,
          startTime: '08:00',
          endTime: '08:45',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      prisma.schoolDayConfig.count.mockResolvedValue(0);
      prisma.period.findUnique.mockResolvedValue({
        id: 'break-1',
        startTime: '10:00',
        endTime: '10:20',
        isBreak: true,
        isActive: true,
      });

      await expect(
        service.createTimetableEntry({
          classId: 'cls-1',
          subjectId: 'sub-1',
          periodId: 'break-1',
          dayOfWeek: 1,
          startTime: '10:00',
          endTime: '10:20',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // =========================================================================
  // T-0419: Teacher assigned-scope & portal timetable scope access
  // =========================================================================
  describe('T-0419 — Teacher assigned-scope access', () => {
    it('prevents a teacher from querying another teacher assignments or assignment by ID', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);
      const ttService = new TeacherTimetableService(prisma as never);

      prisma.teacher.findUnique.mockResolvedValue({ id: 'tch-own' });

      await expect(
        service.getTeacherAssignments(
          { teacherId: 'tch-other' },
          { id: 'usr-tch-1', role: UserRole.TEACHER },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      prisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-2',
        teacher: { userId: 'usr-tch-2' },
      });

      await expect(
        service.getTeacherAssignmentById('assign-2', {
          id: 'usr-tch-1',
          role: UserRole.TEACHER,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        ttService.getAssignmentHistory('assign-2', {
          id: 'usr-tch-1',
          role: UserRole.TEACHER,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('prevents a teacher from viewing another teacher timetable and student from viewing another class timetable', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.teacher.findUnique.mockResolvedValue({ userId: 'usr-tch-2' });

      await expect(
        service.getTeacherTimetable('tch-2', {
          id: 'usr-tch-1',
          role: UserRole.TEACHER,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      prisma.student.findUnique.mockResolvedValue({ classId: 'cls-9a' });

      await expect(
        service.getTimetable('cls-9b', {
          id: 'usr-stu-1',
          role: UserRole.STUDENT,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('filters portal timetable queries to published versions only', async () => {
      const prisma = makePrisma();
      const service = new AcademicService(prisma as never);

      prisma.student.findUnique.mockResolvedValue({ classId: 'cls-9a' });
      prisma.timetableEntry.findMany.mockResolvedValue([]);

      await service.getTimetable('cls-9a', {
        id: 'usr-stu-1',
        role: UserRole.STUDENT,
      });

      expect(prisma.timetableEntry.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            classId: 'cls-9a',
            OR: [
              { timetableId: null },
              { timetable: { status: TimetableStatus.PUBLISHED } },
            ],
          }),
        }),
      );
    });
  });

  // =========================================================================
  // T-0420: Assignment workflow, history & timetable publication/versioning
  // =========================================================================
  describe('T-0420 — Assignment workflow, history & timetable publication', () => {
    it('executes propose -> approve -> publish workflow with history & teacher notification', async () => {
      const prisma = makePrisma();
      const ttService = new TeacherTimetableService(prisma as never);

      const txHistoryCreate = jest.fn();
      const txNotificationCreate = jest.fn();
      const txAssignmentUpdate = jest.fn();

      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
        fn({
          teacherAssignment: { update: txAssignmentUpdate },
          teacherAssignmentHistory: { create: txHistoryCreate },
          notification: { create: txNotificationCreate },
        }),
      );

      prisma.teacherAssignment.findUnique.mockResolvedValueOnce({
        id: 'assign-1',
        status: AssignmentWorkflowStatus.DRAFT,
      });
      txAssignmentUpdate.mockResolvedValueOnce({
        id: 'assign-1',
        teacherId: 'tch-1',
        departmentId: 'dep-1',
        subjectId: 'sub-1',
        academicYearId: 'ay-1',
        status: AssignmentWorkflowStatus.PROPOSED,
      });

      await ttService.proposeAssignment('assign-1', 'dept-head-1', 'Ready for review');
      expect(txHistoryCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            previousStatus: AssignmentWorkflowStatus.DRAFT,
            newStatus: AssignmentWorkflowStatus.PROPOSED,
          }),
        }),
      );

      prisma.teacherAssignment.findUnique.mockResolvedValueOnce({
        id: 'assign-1',
        status: AssignmentWorkflowStatus.APPROVED,
        academicYearId: 'ay-1',
        departmentId: 'dep-1',
        subjectId: 'sub-1',
        teacher: { userId: 'usr-tch-1' },
        department: { name: 'Mathematics' },
        subject: { name: 'Algebra' },
        academicYear: { name: '2026-2027' },
      });
      txAssignmentUpdate.mockResolvedValueOnce({
        id: 'assign-1',
        teacherId: 'tch-1',
        departmentId: 'dep-1',
        subjectId: 'sub-1',
        academicYearId: 'ay-1',
        status: AssignmentWorkflowStatus.PUBLISHED,
      });

      await ttService.publishAssignment('assign-1', 'director-1');
      expect(txNotificationCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'usr-tch-1',
            type: NotificationType.ASSIGNMENT_PUBLISHED,
          }),
        }),
      );
    });

    it('archives previous published timetable version when publishing a new draft', async () => {
      const prisma = makePrisma();
      const ttService = new TeacherTimetableService(prisma as never);

      prisma.timetable.findUnique.mockResolvedValue({
        id: 'tt-v2',
        schoolId: 'sch-1',
        academicYearId: 'ay-1',
        semesterId: 'sem-1',
        version: 2,
        status: TimetableStatus.DRAFT,
      });

      const txUpdateMany = jest.fn();
      const txUpdate = jest.fn().mockResolvedValue({
        id: 'tt-v2',
        version: 2,
        status: TimetableStatus.PUBLISHED,
      });
      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
        fn({
          timetable: {
            updateMany: txUpdateMany,
            update: txUpdate,
          },
        }),
      );

      const published = await ttService.publishTimetable('tt-v2', 'principal-1');
      expect(txUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            schoolId: 'sch-1',
            academicYearId: 'ay-1',
            semesterId: 'sem-1',
            status: TimetableStatus.PUBLISHED,
            id: { not: 'tt-v2' },
          }),
          data: { status: TimetableStatus.ARCHIVED },
        }),
      );
      expect(published.status).toBe(TimetableStatus.PUBLISHED);
    });

    it('rejects editing or deleting a published teacher assignment and blocks draft timetable access for students', async () => {
      const prisma = makePrisma();
      const academicService = new AcademicService(prisma as never);
      const ttService = new TeacherTimetableService(prisma as never);

      prisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-pub',
        status: AssignmentWorkflowStatus.PUBLISHED,
      });

      await expect(
        academicService.updateTeacherAssignment('assign-pub', { isActive: false }),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        academicService.deleteTeacherAssignment('assign-pub'),
      ).rejects.toBeInstanceOf(ConflictException);

      prisma.timetable.findUnique.mockResolvedValue({
        id: 'tt-draft',
        status: TimetableStatus.DRAFT,
        entries: [],
      });

      await expect(
        ttService.getTimetableById('tt-draft', {
          id: 'usr-stu-1',
          role: UserRole.STUDENT,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
