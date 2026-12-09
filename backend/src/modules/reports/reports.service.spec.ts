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
    parent: { findUnique: jest.fn() },
    school: { findUnique: jest.fn() },
    academicYear: { findFirst: jest.fn() },
    semester: { findFirst: jest.fn() },
    student: {
      ...countDelegate(),
      groupBy: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    teacher: { ...countDelegate(), findUnique: jest.fn() },
    employee: countDelegate(),
    gradeLevel: { findMany: jest.fn().mockResolvedValue([]) },
    class: { ...countDelegate(), findMany: jest.fn().mockResolvedValue([]) },
    subject: countDelegate(),
    classSubject: countDelegate(),
    attendance: {
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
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
      findMany: jest.fn().mockResolvedValue([]),
    },
    promotionRecord: { ...countDelegate(), groupBy: jest.fn().mockResolvedValue([]) },
    transferRequest: { ...countDelegate(), findMany: jest.fn().mockResolvedValue([]) },
    withdrawalRequest: { ...countDelegate(), findMany: jest.fn().mockResolvedValue([]) },
    refund: countDelegate(),
    attendanceCorrection: countDelegate(),
    leaveRequest: countDelegate(),
    teacherAssignment: countDelegate(),
    auditLog: { findMany: jest.fn().mockResolvedValue([]) },
    notification: countDelegate(),
    invoice: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn()
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } })
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } })
        .mockResolvedValueOnce({ _sum: { totalAmount: 0 } }),
    },
    payment: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn()
        .mockResolvedValueOnce({ _sum: { amount: 0 } })
        .mockResolvedValueOnce({ _sum: { amount: 0 } })
        .mockResolvedValueOnce({ _sum: { amount: 0 } }),
    },
    feeStructure: { findMany: jest.fn().mockResolvedValue([]) },
    receipt: { findMany: jest.fn().mockResolvedValue([]) },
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
          author: { schoolId: 'school-1' },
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

describe('ReportsService role dashboards', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('rejects academic dashboard requests for accounts outside the school role', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'REGISTRAR',
      schoolId: 'school-1',
      school: { id: 'school-1', name: 'Example School', currency: 'ETB', timezone: 'Africa/Addis_Ababa' },
    });

    await expect(service.getAcademicDirectorDashboard('user-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.academicYear.findFirst).not.toHaveBeenCalled();
  });

  it('returns academic metrics scoped to the director school and current year', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'ACADEMIC_DIRECTOR',
      schoolId: 'school-1',
      school: { id: 'school-1', name: 'Example School', currency: 'ETB', timezone: 'Africa/Addis_Ababa' },
    });
    prisma.academicYear.findFirst.mockResolvedValue({
      id: 'year-1',
      name: '2026-2027',
      status: 'ACTIVE',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-07-01'),
    });
    prisma.semester.findFirst.mockResolvedValue({
      id: 'semester-1',
      name: 'SEMESTER_1',
      status: 'ACTIVE',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-01-30'),
    });
    prisma.student.count.mockResolvedValue(120);
    prisma.grade.groupBy.mockResolvedValue([
      { markStatus: 'SUBMITTED', _count: { _all: 4 } },
      { markStatus: 'PUBLISHED', _count: { _all: 6 } },
    ]);
    prisma.semesterResult.aggregate.mockResolvedValue({
      _avg: { overallScore: 76.5 },
      _count: { _all: 9 },
    });
    prisma.semesterResult.groupBy.mockResolvedValue([
      { classId: 'class-1', _avg: { overallScore: 76.5 }, _count: { _all: 9 } },
    ]);
    prisma.semesterResult.findMany.mockResolvedValue([
      { subjectResults: [{ subjectId: 'subject-1', subjectName: 'Mathematics', percentage: 80 }] },
    ]);
    prisma.class.findMany.mockResolvedValue([{ id: 'class-1', name: '9A' }]);

    const result = await service.getAcademicDirectorDashboard('user-1');

    expect(result.counts.activeStudents).toBe(120);
    expect(result.marks).toMatchObject({ total: 10, submitted: 10, pendingReview: 4 });
    expect(result.results.averageSemesterScore).toBe(76.5);
    expect(result.subjectAverages).toEqual([
      { subjectId: 'subject-1', subjectName: 'Mathematics', average: 80, resultCount: 1 },
    ]);
    expect(prisma.class.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: { academicYearId: 'year-1', gradeLevel: { schoolId: 'school-1' } } }),
    );
    expect(prisma.semesterResult.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ academicYearId: 'year-1', semesterId: 'semester-1', gradeLevel: { schoolId: 'school-1' } }),
      }),
    );
  });

  it('returns registrar admission and enrollment metrics within the registrar school', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'REGISTRAR',
      schoolId: 'school-1',
      school: { id: 'school-1', name: 'Example School', currency: 'ETB', timezone: 'Africa/Addis_Ababa' },
    });
    prisma.academicYear.findFirst.mockResolvedValue({
      id: 'year-1',
      name: '2026-2027',
      status: 'ACTIVE',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-07-01'),
    });
    prisma.semester.findFirst.mockResolvedValue(null);
    prisma.student.count.mockResolvedValue(34);
    prisma.admissionApplication.groupBy.mockResolvedValue([
      { status: 'SUBMITTED', _count: { _all: 3 } },
      { status: 'APPROVED', _count: { _all: 7 } },
    ]);

    const result = await service.getRegistrarDashboard('user-1');

    expect(result.admissions).toMatchObject({ total: 10, awaitingReview: 3 });
    expect(result.enrollment.activeStudents).toBe(34);
    expect(prisma.admissionApplication.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { gradeLevel: { schoolId: 'school-1' }, academicYearId: 'year-1' } }),
    );
    expect(prisma.student.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ user: { schoolId: 'school-1', status: 'ACTIVE' } }) }),
    );
  });
});

describe('ReportsService finance dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('uses the school currency and calculates outstanding balances after partial payments', async () => {
    prisma.school.findUnique.mockResolvedValue({
      currency: 'USD',
      timezone: 'UTC',
    });
    prisma.invoice.findMany.mockResolvedValue([
      {
        totalAmount: 100,
        dueDate: new Date('2020-01-01'),
        payments: [{ amount: 25 }],
      },
      {
        totalAmount: 200,
        dueDate: new Date('2999-01-01'),
        payments: [{ amount: 50 }],
      },
    ]);

    const result = await service.getFinanceDashboard({ schoolId: 'school-1' });

    expect(result).toMatchObject({
      currency: 'USD',
      pendingAmount: 225,
      overdueAmount: 75,
      pendingRefunds: 0,
      recentReceipts: [],
    });
    expect(prisma.invoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
          student: { OR: [{ user: { schoolId: 'school-1' } }, { class: { gradeLevel: { schoolId: 'school-1' } } }] },
        }),
      }),
    );
  });
});

describe('ReportsService parent dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      { getDashboardAssignments: jest.fn().mockResolvedValue([]) } as unknown as AssignmentsService,
    );
  });

  it('rejects users without a parent profile', async () => {
    prisma.parent.findUnique.mockResolvedValue(null);

    await expect(service.getParentDashboard('non-parent-user')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.announcement.findMany).not.toHaveBeenCalled();
  });

  it('only loads children through verified parent relationships', async () => {
    prisma.parent.findUnique.mockResolvedValue({
      id: 'parent-1',
      parentRelations: [],
    });

    const result = await service.getParentDashboard('parent-user-1');

    expect(result.children).toEqual([]);
    expect(prisma.parent.findUnique).toHaveBeenCalledWith({
      where: { userId: 'parent-user-1' },
      select: {
        id: true,
        parentRelations: {
          where: { isVerified: true },
          select: {
            student: {
              select: {
                userId: true,
                user: { select: { schoolId: true } },
                class: { select: { gradeLevel: { select: { schoolId: true } } } },
                gradeLevel: { select: { schoolId: true } },
              },
            },
          },
        },
      },
    });
    expect(prisma.announcement.findMany).not.toHaveBeenCalled();
  });

  it('limits parent announcements to schools represented by verified children', async () => {
    prisma.parent.findUnique.mockResolvedValue({
      id: 'parent-1',
      parentRelations: [{
        student: {
          userId: 'student-user-1',
          user: { schoolId: 'school-1' },
          class: null,
          gradeLevel: null,
        },
      }],
    });
    jest.spyOn(service, 'getStudentDashboard').mockResolvedValue({
      student: {
        id: 'student-1',
        studentId: 'S-1001',
        status: 'ACTIVE',
        firstName: 'Student',
        lastName: 'Example',
        email: 'student@example.test',
      },
      academicYear: null,
      gradeLevel: null,
      class: null,
      attendance: {
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        attendanceRate: 0,
        records: 0,
        studentId: 'student-1',
      },
      grades: { overall: 0, subjects: 0, studentId: 'student-1' },
      fees: { outstandingAmount: 0, currency: 'ETB' },
      recentPayments: [],
      notifications: 0,
      results: { semesters: [], annual: null },
      reportCards: [],
      assignments: [],
      examSchedules: [],
      announcements: [],
      pendingInvoices: 0,
      unreadNotifications: 0,
      checkedAt: new Date().toISOString(),
    });
    prisma.announcement.findMany.mockResolvedValue([]);

    await service.getParentDashboard('parent-user-1');

    expect(prisma.announcement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ author: { schoolId: { in: ['school-1'] } } }),
      }),
    );
  });

  it('projects child academic year, attendance, published results, fees, payments, and notifications', async () => {
    prisma.parent.findUnique.mockResolvedValue({
      id: 'parent-1',
      parentRelations: [{
        student: {
          userId: 'student-user-1',
          user: { schoolId: 'school-1' },
          class: null,
          gradeLevel: null,
        },
      }],
    });
    prisma.notification.count.mockResolvedValue(3);
    prisma.announcement.findMany.mockResolvedValue([
      { id: 'ann-1', title: 'Parent Day', body: 'Friday at 9am', publishedAt: new Date('2026-09-01'), expiresAt: null },
    ]);
    jest.spyOn(service, 'getStudentDashboard').mockResolvedValue({
      student: {
        id: 'student-1',
        studentId: 'S-1001',
        status: 'ACTIVE',
        firstName: 'Hanna',
        lastName: 'Tadesse',
        email: 'hanna@example.test',
      },
      academicYear: { id: 'ay-1', name: '2025/26', isCurrent: true },
      gradeLevel: { id: 'gl-9', schoolId: 'school-1', name: 'Grade 9' },
      class: { id: 'cls-9a', name: '9A' },
      attendance: {
        total: 20,
        present: 18,
        absent: 1,
        late: 1,
        excused: 0,
        attendanceRate: 95,
        records: 20,
        studentId: 'student-1',
      },
      grades: { overall: 88, subjects: 2, studentId: 'student-1' },
      fees: { outstandingAmount: 1500, currency: 'ETB' },
      recentPayments: [
        {
          id: 'pay-1',
          amount: 2500,
          method: 'BANK_TRANSFER',
          paidAt: new Date('2026-09-10'),
          reference: 'TX-101',
          receipt: { receiptNumber: 'RCP-001', status: 'ISSUED' },
          invoice: { feeStructure: { name: 'Tuition Term 1' } },
        },
      ] as any,
      notifications: 0,
      results: { semesters: [], annual: null },
      reportCards: [],
      assignments: [],
      examSchedules: [],
      announcements: [],
      pendingInvoices: 1,
      unreadNotifications: 0,
      checkedAt: new Date().toISOString(),
    });

    const result = await service.getParentDashboard('parent-user-1');

    expect(result.unreadNotifications).toBe(3);
    expect(result.announcements).toHaveLength(1);
    expect(result.children).toHaveLength(1);
    expect(result.children[0]).toMatchObject({
      academicYear: { id: 'ay-1', name: '2025/26', isCurrent: true },
      attendance: { present: 18, absent: 1, late: 1, excused: 0, attendanceRate: 95 },
      fees: { outstandingAmount: 1500, currency: 'ETB' },
      recentPayments: [expect.objectContaining({ id: 'pay-1', amount: 2500 })],
    });
  });
});

describe('ReportsService teacher dashboard', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(
      prisma as unknown as PrismaService,
      {
        getDashboardAssignments: jest.fn().mockResolvedValue([]),
        getUpcomingTeachingAssignments: jest.fn().mockResolvedValue([]),
      } as unknown as AssignmentsService,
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
