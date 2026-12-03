import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignmentsService } from '../assignments/assignments.service';
import { ReportsService } from './reports.service';

const countDelegate = () => ({ count: jest.fn().mockResolvedValue(0) });

function createPrismaMock() {
  return {
    user: {
      ...countDelegate(),
      findUnique: jest.fn(),
    },
    academicYear: { findFirst: jest.fn() },
    semester: { findFirst: jest.fn() },
    student: {
      ...countDelegate(),
      groupBy: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
    },
    teacher: { ...countDelegate(), findUnique: jest.fn() },
    employee: countDelegate(),
    gradeLevel: { findMany: jest.fn().mockResolvedValue([]) },
    class: countDelegate(),
    attendance: { groupBy: jest.fn().mockResolvedValue([]) },
    attendanceSession: {
      ...countDelegate(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    assessment: { findMany: jest.fn().mockResolvedValue([]) },
    examSchedule: { findMany: jest.fn().mockResolvedValue([]) },
    timetableEntry: { findMany: jest.fn().mockResolvedValue([]) },
    grade: {
      ...countDelegate(),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    staffAttendance: { groupBy: jest.fn().mockResolvedValue([]) },
    semesterResult: {
      ...countDelegate(),
      findMany: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn().mockResolvedValue({ _avg: { overallScore: null }, _count: { _all: 0 } }),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    annualResult: {
      ...countDelegate(),
      findMany: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn().mockResolvedValue({ _avg: { overallScore: null }, _count: { _all: 0 } }),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    reportCard: { findMany: jest.fn().mockResolvedValue([]) },
    announcement: { findMany: jest.fn().mockResolvedValue([]) },
    admissionApplication: {
      ...countDelegate(),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    promotionRecord: countDelegate(),
    transferRequest: countDelegate(),
    withdrawalRequest: countDelegate(),
    refund: countDelegate(),
    attendanceCorrection: countDelegate(),
    leaveRequest: countDelegate(),
    teacherAssignment: countDelegate(),
    auditLog: { findMany: jest.fn().mockResolvedValue([]) },
    notification: countDelegate(),
    invoice: {
      count: jest.fn().mockResolvedValue(0),
      aggregate: jest.fn()
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } })
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } })
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } }),
    },
    payment: {
      aggregate: jest.fn()
        .mockResolvedValueOnce({ _sum: { amount: 0 } })
        .mockResolvedValueOnce({ _sum: { amount: 0 } })
        .mockResolvedValueOnce({ _sum: { amount: 0 } }),
    },
  };
}

describe('ReportsService principal dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('rejects principal accounts that are not assigned to a school', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'PRINCIPAL',
      schoolId: null,
      school: null,
    });

    await expect(service.getPrincipalDashboard('principal-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.academicYear.findFirst).not.toHaveBeenCalled();
    expect(prisma.student.count).not.toHaveBeenCalled();
  });

  it('returns school-scoped metrics and derives attendance, finance, and support summaries', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'PRINCIPAL',
      schoolId: 'school-1',
      school: { id: 'school-1', name: 'Example School' },
    });
    prisma.academicYear.findFirst.mockResolvedValue({
      id: 'year-1',
      name: '2026-2027',
      status: 'ACTIVE',
    });
    prisma.semester.findFirst.mockResolvedValue({
      id: 'semester-1',
      name: 'SEMESTER_1',
      status: 'ACTIVE',
    });
    prisma.student.count.mockResolvedValue(20);
    prisma.teacher.count.mockResolvedValue(5);
    prisma.user.count.mockResolvedValue(12);
    prisma.employee.count.mockResolvedValue(7);
    prisma.class.count.mockResolvedValue(4);
    prisma.student.groupBy.mockResolvedValue([
      { gradeLevelId: 'grade-9', _count: { _all: 20 } },
    ]);
    prisma.gradeLevel.findMany.mockResolvedValue([
      { id: 'grade-9', name: 'Grade 9' },
    ]);
    prisma.attendance.groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 18 } },
      { status: 'ABSENT', _count: { _all: 2 } },
    ]);
    prisma.staffAttendance.groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 5 } },
      { status: 'LATE', _count: { _all: 1 } },
    ]);
    prisma.semesterResult.aggregate.mockResolvedValue({
      _avg: { overallScore: 76.5 },
      _count: { _all: 20 },
    });
    prisma.annualResult.aggregate.mockResolvedValue({
      _avg: { overallScore: 79 },
      _count: { _all: 18 },
    });
    prisma.semesterResult.groupBy.mockResolvedValue([{ studentId: 'student-1' }]);
    prisma.annualResult.groupBy.mockResolvedValue([
      { studentId: 'student-1' },
      { studentId: 'student-2' },
    ]);
    prisma.admissionApplication.groupBy.mockResolvedValue([
      { status: 'SUBMITTED', _count: { _all: 3 } },
    ]);
    prisma.admissionApplication.count.mockResolvedValue(3);
    prisma.semesterResult.count.mockResolvedValue(1);
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'activity-1',
        action: 'CREATE',
        entity: 'AdmissionApplication',
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        user: { firstName: 'School', lastName: 'Admin', role: 'REGISTRAR' },
      },
    ]);
    prisma.notification.count.mockResolvedValue(2);
    prisma.invoice.aggregate
      .mockReset()
      .mockResolvedValueOnce({ _sum: { totalAmount: 10000 } })
      .mockResolvedValueOnce({ _sum: { totalAmount: 5000 } })
      .mockResolvedValueOnce({ _sum: { totalAmount: 2500 } });
    prisma.payment.aggregate
      .mockReset()
      .mockResolvedValueOnce({ _sum: { amount: 4000 } })
      .mockResolvedValueOnce({ _sum: { amount: 1500 } })
      .mockResolvedValueOnce({ _sum: { amount: 1000 } });

    const result = await service.getPrincipalDashboard('principal-1');

    expect(result.school).toEqual({ id: 'school-1', name: 'Example School' });
    expect(result.counts).toEqual({
      activeStudents: 20,
      activeTeachers: 5,
      activeUsers: 12,
      activeEmployees: 7,
      classes: 4,
    });
    expect(result.studentsByGrade).toEqual([
      { gradeLevelId: 'grade-9', gradeLevelName: 'Grade 9', count: 20 },
    ]);
    expect(result.attendance.student).toEqual({
      total: 20,
      present: 18,
      absent: 2,
      late: 0,
      excused: 0,
    });
    expect(result.academic).toEqual({
      semesterPerformance: { averageScore: 76.5, resultCount: 20 },
      annualPerformance: { averageScore: 79, resultCount: 18 },
      studentsRequiringSupport: 2,
    });
    expect(result.finance).toEqual({
      totalBilled: 10000,
      collected: 4000,
      outstanding: 3500,
      overdue: 1500,
    });
    expect(result.pendingApprovals.total).toBe(4);
    expect(result.recentActivity[0]).toMatchObject({
      action: 'CREATE',
      entity: 'AdmissionApplication',
      actor: { name: 'School Admin', role: 'REGISTRAR' },
    });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user: { schoolId: 'school-1' } } }),
    );
    expect(prisma.student.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user: { schoolId: 'school-1', status: 'ACTIVE' } }),
      }),
    );
  });
});

describe('ReportsService student dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('rejects users without a student profile', async () => {
    prisma.student.findUnique.mockResolvedValue(null);

    await expect(service.getStudentDashboard('user-1')).rejects.toThrow('Student profile not found');
    expect(prisma.attendance.groupBy).not.toHaveBeenCalled();
  });

  it('returns only published academic records scoped to the student and their class', async () => {
    prisma.student.findUnique.mockResolvedValue({
      id: 'student-1',
      studentId: 'S-1001',
      status: 'ACTIVE',
      classId: 'class-1',
      gradeLevelId: 'grade-9',
      user: {
        id: 'user-1',
        firstName: 'Student',
        lastName: 'Example',
        email: 'student@example.test',
        schoolId: 'school-1',
      },
      gradeLevel: { id: 'grade-9', name: 'Grade 9' },
      class: {
        id: 'class-1',
        name: '9A',
        gradeLevelId: 'grade-9',
        gradeLevel: { id: 'grade-9', name: 'Grade 9' },
        academicYear: { id: 'year-1', name: '2026-2027', isCurrent: true },
      },
    });
    prisma.attendance.groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 8 } },
      { status: 'ABSENT', _count: { _all: 2 } },
    ]);

    const assignments = { getDashboardAssignments: jest.fn().mockResolvedValue([{ id: 'assignment-1' }]) };
    service = new ReportsService(prisma as unknown as PrismaService, assignments as unknown as AssignmentsService);

    const result = await service.getStudentDashboard('user-1');

    expect(result.student).toMatchObject({ id: 'student-1', studentId: 'S-1001' });
    expect(result.attendance).toMatchObject({ total: 10, present: 8, absent: 2, attendanceRate: 80 });
    expect(result.assignments).toEqual([{ id: 'assignment-1' }]);
    expect(assignments.getDashboardAssignments).toHaveBeenCalledWith('user-1', 5);
    expect(prisma.semesterResult.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: 'student-1', academicYearId: 'year-1', status: 'PUBLISHED' },
      }),
    );
    expect(prisma.annualResult.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: 'student-1', academicYearId: 'year-1', status: 'PUBLISHED' },
      }),
    );
    expect(prisma.reportCard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: 'student-1', academicYearId: 'year-1', status: 'PUBLISHED' },
      }),
    );
    expect(prisma.announcement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          targetRoles: { has: 'STUDENT' },
          AND: expect.arrayContaining([
            { OR: [{ targetClassId: null }, { targetClassId: 'class-1' }] },
            { OR: [{ targetGradeLevelId: null }, { targetGradeLevelId: 'grade-9' }] },
          ]),
        }),
      }),
    );
    expect(prisma.examSchedule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          classSubject: { classId: 'class-1' },
          examination: expect.objectContaining({
            academicYearId: 'year-1',
            status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
          }),
        }),
      }),
    );
  });
});

describe('ReportsService teacher dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('requires the authenticated user to have a teacher profile', async () => {
    prisma.teacher.findUnique.mockResolvedValue(null);
    await expect(service.getTeacherDashboard('user-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student.count).not.toHaveBeenCalled();
    expect(prisma.timetableEntry.findMany).not.toHaveBeenCalled();
  });

  it('returns dashboard data scoped to the teacher assigned classes and subjects', async () => {
    prisma.teacher.findUnique.mockResolvedValue({
      id: 'teacher-1',
      user: { school: { timezone: 'Africa/Addis_Ababa' } },
      classSubjects: [{
        id: 'class-subject-1',
        classId: 'class-1',
        subjectId: 'subject-1',
        class: { id: 'class-1', name: '9A', gradeLevel: { name: 'Grade 9' } },
        subject: { id: 'subject-1', name: 'Mathematics', code: 'MATH' },
      }],
      homeroomClasses: [],
    });
    prisma.student.count.mockResolvedValue(23);
    prisma.attendanceSession.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    prisma.grade.count.mockResolvedValue(4);
    prisma.attendance.groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 80 } },
      { status: 'ABSENT', _count: { _all: 20 } },
    ]);
    prisma.grade.groupBy.mockResolvedValue([{ studentId: 'student-1' }, { studentId: 'student-2' }]);
    prisma.notification.count.mockResolvedValue(3);

    const result = await service.getTeacherDashboard('user-1');

    expect(result.counts).toMatchObject({ students: 23, classes: 1, subjects: 1, todayAttendanceSessions: 2, openAttendanceSessions: 1, pendingMarks: 4 });
    expect(result.attendance).toMatchObject({ rate: 80, records: 100, periodDays: 30 });
    expect(result.progress).toMatchObject({ studentsWithPublishedMarks: 2, students: 23 });
    expect(result.unreadNotifications).toBe(3);
    expect(prisma.timetableEntry.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ teacherId: 'teacher-1', isActive: true }) }));
    expect(prisma.assessment.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { classSubjectId: { in: ['class-subject-1'] }, date: expect.any(Object) } }));
    expect(prisma.grade.count).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ classSubjectId: { in: ['class-subject-1'] }, gradedById: 'teacher-1' }) }));
  });

  it('denies attendance reports for a class outside the teacher assignment scope', async () => {
    prisma.teacher.findUnique.mockResolvedValue({
      id: 'teacher-1',
      classSubjects: [{ id: 'class-subject-1', classId: 'assigned-class', subjectId: 'subject-1' }],
      homeroomClasses: [],
    });

    await expect(service.getAttendanceSummary({ classId: 'other-class', teacherUserId: 'user-1' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance.count).not.toHaveBeenCalled();
  });
});
