import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignmentsService } from '../assignments/assignments.service';
import {
  AcademicYearStatus,
  AdmissionStatus,
  AssignmentWorkflowStatus,
  AttendanceStatus,
  CorrectionStatus,
  AttendanceSessionStatus,
  ExamScheduleStatus,
  ExaminationStatus,
  EmployeeStatus,
  FeeFrequency,
  InvoiceStatus,
  LeaveStatus,
  MarkStatus,
  PaymentMethod,
  Prisma,
  PromotionStatus,
  RefundStatus,
  ResultStatus,
  SemesterStatus,
  Term,
  TransferStatus,
  UserRole,
  UserStatus,
  WithdrawalStatus,
} from '@prisma/client';

interface DateRangeParams {
  dateFrom?: Date;
  dateTo?: Date;
}

interface SchoolFilterParams {
  schoolId?: string;
}

interface AcademicYearFilterParams {
  academicYearId?: string;
}

interface ClassFilterParams {
  classId?: string;
}

interface StudentFilterParams {
  studentId?: string;
}

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private readonly assignmentsService: AssignmentsService,
  ) {}

  private async getTeacherScope(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: {
        id: true,
        classSubjects: { select: { id: true, classId: true, subjectId: true } },
        homeroomClasses: { select: { id: true } },
      },
    });
    if (!teacher) throw new ForbiddenException('Teacher account is not linked to a teacher profile');
    return {
      teacherId: teacher.id,
      classSubjectIds: teacher.classSubjects.map((assignment) => assignment.id),
      classIds: [...new Set([...teacher.classSubjects.map((assignment) => assignment.classId), ...teacher.homeroomClasses.map((assignedClass) => assignedClass.id)])],
      subjectsByClass: teacher.classSubjects.reduce((byClass, assignment) => {
        const ids = byClass.get(assignment.classId) ?? new Set<string>();
        ids.add(assignment.subjectId);
        byClass.set(assignment.classId, ids);
        return byClass;
      }, new Map<string, Set<string>>()),
    };
  }

  private async getSchoolRoleContext(userId: string, requiredRole: UserRole) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        schoolId: true,
        school: { select: { id: true, name: true, currency: true, timezone: true } },
      },
    });
    if (user?.role !== requiredRole || !user.schoolId || !user.school) {
      throw new ForbiddenException('Your account is not assigned to the required school role');
    }

    const academicYear = (await this.prisma.academicYear.findFirst({
      where: {
        schoolId: user.schoolId,
        OR: [{ isCurrent: true }, { status: AcademicYearStatus.ACTIVE }],
      },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, name: true, status: true, startDate: true, endDate: true },
    })) ?? null;
    const semester = academicYear
      ? await this.prisma.semester.findFirst({
          where: { academicYearId: academicYear.id, status: SemesterStatus.ACTIVE },
          orderBy: { startDate: 'desc' },
          select: { id: true, name: true, status: true, startDate: true, endDate: true },
        })
      : null;

    return { school: user.school, schoolId: user.schoolId, academicYear, semester: semester ?? null };
  }

  // ============================================
  // ATTENDANCE REPORTS
  // ============================================

  async getAttendanceSummary(params: {
    schoolId?: string;
    academicYearId?: string;
    classId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    teacherUserId?: string;
  } = {}) {
    const { schoolId, academicYearId, classId, dateFrom, dateTo, teacherUserId } = params;
    const teacherScope = teacherUserId ? await this.getTeacherScope(teacherUserId) : undefined;
    if (teacherScope && classId && !teacherScope.classIds.includes(classId)) {
      throw new ForbiddenException('Teacher is not assigned to this class');
    }

    const where: Prisma.AttendanceWhereInput = {};
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }
    if (classId) where.classId = classId;
    else if (teacherScope) where.classId = { in: teacherScope.classIds };
    if (teacherScope) where.session = { is: { teacherId: teacherScope.teacherId } };
    if (schoolId) {
      where.class = { gradeLevel: { schoolId } };
    }
    if (academicYearId) {
      where.class = { ...where.class, academicYearId } as Prisma.ClassWhereInput;
    }

    const [
      totalRecords,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      studentCount,
      classCount,
    ] = await Promise.all([
      this.prisma.attendance.count({ where }),
      this.prisma.attendance.count({ where: { ...where, status: AttendanceStatus.PRESENT } }),
      this.prisma.attendance.count({ where: { ...where, status: AttendanceStatus.ABSENT } }),
      this.prisma.attendance.count({ where: { ...where, status: AttendanceStatus.LATE } }),
      this.prisma.attendance.count({ where: { ...where, status: AttendanceStatus.EXCUSED } }),
      this.prisma.student.count({
        where: {
          class: classId ? { id: classId } : teacherScope ? { id: { in: teacherScope.classIds } } : schoolId ? { gradeLevel: { schoolId } } : undefined,
        },
      }),
      this.prisma.class.count({
        where: {
          id: classId ?? (teacherScope ? { in: teacherScope.classIds } : undefined),
          gradeLevel: schoolId ? { schoolId } : undefined,
          academicYearId: academicYearId || undefined,
        },
      }),
    ]);

    const attendanceRate = totalRecords > 0
      ? ((presentCount + lateCount + excusedCount) / totalRecords) * 100
      : 0;

    return {
      totalRecords,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      attendanceRate: Math.round(attendanceRate * 100) / 100,
      studentCount,
      classCount,
    };
  }

  async getStudentAttendanceReport(params: {
    studentId: string;
    academicYearId?: string;
    dateFrom?: Date;
    dateTo?: Date;
  }) {
    const { studentId, academicYearId, dateFrom, dateTo } = params;

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true, class: { include: { gradeLevel: true } } },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const where: Prisma.AttendanceWhereInput = { studentId };
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }
    if (academicYearId) {
      where.class = { academicYearId };
    }

    const records = await this.prisma.attendance.findMany({
      where,
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        session: true,
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { date: 'desc' },
    });

    const summary = records.reduce(
      (acc, record) => {
        acc[record.status]++;
        return acc;
      },
      { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 },
    );

    const total = records.length;
    const present = summary.PRESENT + summary.LATE + summary.EXCUSED;
    const rate = total > 0 ? (present / total) * 100 : 0;

    return {
      student: { id: student.id, studentId: student.studentId, user: student.user, class: student.class },
      records,
      summary: {
        total,
        ...summary,
        attendanceRate: Math.round(rate * 100) / 100,
      },
    };
  }

  async getClassAttendanceReport(params: {
    classId: string;
    dateFrom?: Date;
    dateTo?: Date;
    subjectId?: string;
    teacherUserId?: string;
  }) {
    const { classId, dateFrom, dateTo, subjectId, teacherUserId } = params;
    const teacherScope = teacherUserId ? await this.getTeacherScope(teacherUserId) : undefined;
    if (teacherScope && !teacherScope.classIds.includes(classId)) {
      throw new ForbiddenException('Teacher is not assigned to this class');
    }
    if (teacherScope && subjectId && !teacherScope.subjectsByClass.get(classId)?.has(subjectId)) {
      throw new ForbiddenException('Teacher is not assigned to this class subject');
    }

    const where: Prisma.AttendanceWhereInput = { classId };
    if (teacherScope) where.session = { is: { teacherId: teacherScope.teacherId } };
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }
    if (subjectId) where.subjectId = subjectId;

    const records = await this.prisma.attendance.findMany({
      where,
      include: {
        student: { include: { user: true } },
        subject: true,
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: [{ date: 'desc' }, { student: { user: { firstName: 'asc' } } }],
    });

    const studentSummaries = new Map<
      string,
      { student: any; present: number; absent: number; late: number; excused: number; total: number }
    >();

    for (const record of records) {
      const key = record.studentId;
      if (!studentSummaries.has(key)) {
        studentSummaries.set(key, {
          student: record.student,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          total: 0,
        });
      }
      const summary = studentSummaries.get(key)!;
      summary.total++;
      summary[record.status.toLowerCase() as keyof typeof summary]++;
    }

    const summaries = Array.from(studentSummaries.values()).map((s) => ({
      ...s,
      attendanceRate:
        s.total > 0 ? Math.round(((s.present + s.late + s.excused) / s.total) * 10000) / 100 : 0,
    }));

    return {
      class: await this.prisma.class.findUnique({
        where: { id: classId },
        include: { gradeLevel: true, academicYear: true },
      }),
      records,
      studentSummaries: summaries,
    };
  }

  async getAttendanceTrends(params: {
    schoolId?: string;
    academicYearId?: string;
    classId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    groupBy: 'day' | 'week' | 'month';
    teacherUserId?: string;
  }) {
    const { schoolId, academicYearId, classId, dateFrom, dateTo, groupBy, teacherUserId } = params;
    const teacherScope = teacherUserId ? await this.getTeacherScope(teacherUserId) : undefined;
    if (teacherScope && classId && !teacherScope.classIds.includes(classId)) {
      throw new ForbiddenException('Teacher is not assigned to this class');
    }

    const where: Prisma.AttendanceWhereInput = {};
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }
    if (classId) where.classId = classId;
    else if (teacherScope) where.classId = { in: teacherScope.classIds };
    if (teacherScope) where.session = { is: { teacherId: teacherScope.teacherId } };
    if (schoolId) {
      where.class = { gradeLevel: { schoolId } };
    }
    if (academicYearId) {
      where.class = { ...where.class, academicYearId } as Prisma.ClassWhereInput;
    }

    const records = await this.prisma.attendance.findMany({
      where,
      select: { date: true, status: true },
    });

    const grouped = new Map<string, { present: number; absent: number; late: number; excused: number; total: number }>();

    for (const record of records) {
      let key: string;
      const date = new Date(record.date);
      if (groupBy === 'day') {
        key = date.toISOString().split('T')[0];
      } else if (groupBy === 'week') {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().split('T')[0];
      } else {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }

      if (!grouped.has(key)) {
        grouped.set(key, { present: 0, absent: 0, late: 0, excused: 0, total: 0 });
      }
      const g = grouped.get(key)!;
      g.total++;
      g[record.status.toLowerCase() as keyof typeof g]++;
    }

    const trends = Array.from(grouped.entries())
      .map(([date, data]) => ({
        date,
        ...data,
        attendanceRate:
          data.total > 0
            ? Math.round(((data.present + data.late + data.excused) / data.total) * 10000) / 100
            : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return { trends, groupBy };
  }

  // ============================================
  // GRADES & ACADEMIC REPORTS
  // ============================================

  async getGradeSummary(params: {
    schoolId?: string;
    academicYearId?: string;
    classId?: string;
    subjectId?: string;
    term?: Term;
    teacherUserId?: string;
  } = {}) {
    const { schoolId, academicYearId, classId, subjectId, teacherUserId } = params;
    const teacherScope = teacherUserId ? await this.getTeacherScope(teacherUserId) : undefined;
    if (teacherScope && classId && !teacherScope.classIds.includes(classId)) {
      throw new ForbiddenException('Teacher is not assigned to this class');
    }
    if (teacherScope && subjectId && (!classId || !teacherScope.subjectsByClass.get(classId)?.has(subjectId))) {
      throw new ForbiddenException('Teacher is not assigned to this class subject');
    }

    const where: Prisma.GradeWhereInput = {};
    const classSubjectWhere: Prisma.ClassSubjectWhereInput = {};
    const classWhere: Prisma.ClassWhereInput = {};
    if (classId) classSubjectWhere.classId = classId;
    if (teacherScope) classSubjectWhere.teacherId = teacherScope.teacherId;
    if (subjectId) classSubjectWhere.subjectId = subjectId;
    if (schoolId) classWhere.gradeLevel = { schoolId };
    if (academicYearId) classWhere.academicYearId = academicYearId;
    if (Object.keys(classWhere).length) classSubjectWhere.class = classWhere;
    if (Object.keys(classSubjectWhere).length) where.classSubject = classSubjectWhere;
    // Assessments are stored by date and academic year; the term filter is currently not represented in the schema.

    const grades = await this.prisma.grade.findMany({
      where,
      include: {
        student: { include: { user: true, class: { include: { gradeLevel: true } } } },
        assessment: { include: { type: true, classSubject: { include: { subject: true } } } },
      },
    });

    if (grades.length === 0) {
      return { average: 0, count: 0, distribution: {}, bySubject: {}, byAssessmentType: {} };
    }

    const scores = grades.map((g) => g.score);
    const average = scores.reduce((a, b) => a + b, 0) / scores.length;

    // Distribution by grade ranges
    const ranges = { '90-100': 0, '80-89': 0, '70-79': 0, '60-69': 0, 'Below 60': 0 };
    for (const score of scores) {
      if (score >= 90) ranges['90-100']++;
      else if (score >= 80) ranges['80-89']++;
      else if (score >= 70) ranges['70-79']++;
      else if (score >= 60) ranges['60-69']++;
      else ranges['Below 60']++;
    }

    // By subject
    const bySubject: Record<string, { count: number; sum: number }> = {};
    for (const grade of grades) {
      const subjectName = grade.assessment.classSubject.subject.name;
      if (!bySubject[subjectName]) bySubject[subjectName] = { count: 0, sum: 0 };
      bySubject[subjectName].count++;
      bySubject[subjectName].sum += grade.score;
    }
    const bySubjectAvg: Record<string, { count: number; average: number }> = {};
    for (const [name, data] of Object.entries(bySubject) as [string, { count: number; sum: number }][]) {
      bySubjectAvg[name] = { count: data.count, average: Math.round((data.sum / data.count) * 100) / 100 };
    }

    // By assessment type
    const byType: Record<string, { count: number; sum: number }> = {};
    for (const grade of grades) {
      const typeName = grade.assessment.type.name;
      if (!byType[typeName]) byType[typeName] = { count: 0, sum: 0 };
      byType[typeName].count++;
      byType[typeName].sum += grade.score;
    }
    const byTypeAvg: Record<string, { count: number; average: number }> = {};
    for (const [name, data] of Object.entries(byType) as [string, { count: number; sum: number }][]) {
      byTypeAvg[name] = { count: data.count, average: Math.round((data.sum / data.count) * 100) / 100 };
    }

    return {
      count: grades.length,
      average: Math.round(average * 100) / 100,
      distribution: ranges,
      bySubject: bySubjectAvg,
      byAssessmentType: byTypeAvg,
    };
  }

  async getStudentGradeReport(params: {
    studentId: string;
    academicYearId?: string;
    classSubjectId?: string;
    term?: Term;
  }) {
    const { studentId, academicYearId, classSubjectId, term } = params;

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true, class: { include: { gradeLevel: true, academicYear: true } } },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const where: Prisma.GradeWhereInput = { studentId };
    if (classSubjectId) where.classSubjectId = classSubjectId;
    if (academicYearId) {
      where.classSubject = { class: { academicYearId } };
    }

    const grades = await this.prisma.grade.findMany({
      where,
      include: {
        assessment: {
          include: {
            type: true,
            classSubject: { include: { subject: true, teacher: { include: { user: true } } } },
          },
        },
      },
      orderBy: { gradedAt: 'desc' },
    });

    // Group by subject
    const bySubject = new Map<string, typeof grades>();
    for (const grade of grades) {
      const subjectName = grade.assessment.classSubject.subject.name;
      if (!bySubject.has(subjectName)) bySubject.set(subjectName, []);
      bySubject.get(subjectName)!.push(grade);
    }

    const subjectReports = Array.from(bySubject.entries()).map(([subjectName, subjectGrades]) => {
      const scores = subjectGrades.map((g) => g.score);
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      return {
        subject: subjectName,
        grades: subjectGrades.map((g) => ({
          assessment: g.assessment.name,
          type: g.assessment.type.name,
          score: g.score,
          maxScore: g.assessment.maxScore,
          percentage: Math.round((g.score / g.assessment.maxScore) * 10000) / 100,
          gradedAt: g.gradedAt,
          feedback: g.feedback,
        })),
        average: Math.round(avg * 100) / 100,
        count: subjectGrades.length,
      };
    });

    const allScores = grades.map((g) => g.score);
    const overallAvg = allScores.length > 0 ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 0;

    return {
      student: { id: student.id, studentId: student.studentId, user: student.user, class: student.class },
      subjectReports,
      overall: {
        average: Math.round(overallAvg * 100) / 100,
        totalAssessments: grades.length,
      },
    };
  }

  async getClassGradeReport(params: {
    classId: string;
    subjectId?: string;
    academicYearId?: string;
    term?: Term;
    teacherUserId?: string;
  }) {
    const { classId, subjectId, academicYearId, teacherUserId } = params;
    const teacherScope = teacherUserId ? await this.getTeacherScope(teacherUserId) : undefined;
    if (teacherScope && !teacherScope.classIds.includes(classId)) {
      throw new ForbiddenException('Teacher is not assigned to this class');
    }
    if (teacherScope && subjectId && !teacherScope.subjectsByClass.get(classId)?.has(subjectId)) {
      throw new ForbiddenException('Teacher is not assigned to this class subject');
    }

    const classData = await this.prisma.class.findUnique({
      where: { id: classId },
      include: { gradeLevel: true, academicYear: true, students: { include: { user: true } } },
    });
    if (!classData) {
      throw new NotFoundException('Class not found');
    }

    const classSubjectWhere: Prisma.ClassSubjectWhereInput = { classId };
    if (teacherScope) classSubjectWhere.teacherId = teacherScope.teacherId;
    const where: Prisma.GradeWhereInput = { classSubject: classSubjectWhere };
    if (subjectId) where.classSubject = { ...where.classSubject, subjectId } as Prisma.ClassSubjectWhereInput;
    if (academicYearId) where.classSubject = { ...where.classSubject, class: { academicYearId } } as Prisma.ClassSubjectWhereInput;

    const grades = await this.prisma.grade.findMany({
      where,
      include: {
        student: { include: { user: true } },
        assessment: { include: { type: true, classSubject: { include: { subject: true } } } },
      },
    });

    // Group by student
    const byStudent = new Map<string, typeof grades>();
    for (const grade of grades) {
      if (!byStudent.has(grade.studentId)) byStudent.set(grade.studentId, []);
      byStudent.get(grade.studentId)!.push(grade);
    }

    const studentReports = classData.students.map((student) => {
      const studentGrades = byStudent.get(student.id) || [];
      const scores = studentGrades.map((g) => g.score);
      const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      return {
        student: { id: student.id, studentId: student.studentId, user: student.user },
        gradeCount: studentGrades.length,
        average: Math.round(avg * 100) / 100,
      };
    });

    // Group by assessment
    const byAssessment = new Map<string, typeof grades>();
    for (const grade of grades) {
      const key = grade.assessmentId;
      if (!byAssessment.has(key)) byAssessment.set(key, []);
      byAssessment.get(key)!.push(grade);
    }

    const assessmentReports = Array.from(byAssessment.entries()).map(([assessmentId, assessmentGrades]) => {
      const assessment = assessmentGrades[0].assessment;
      const scores = assessmentGrades.map((g) => g.score);
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      return {
        assessment: { id: assessment.id, name: assessment.name, type: assessment.type.name, maxScore: assessment.maxScore },
        classAverage: Math.round(avg * 100) / 100,
        studentCount: assessmentGrades.length,
        distribution: {
          '90-100': scores.filter((s) => s >= 90).length,
          '80-89': scores.filter((s) => s >= 80 && s < 90).length,
          '70-79': scores.filter((s) => s >= 70 && s < 80).length,
          '60-69': scores.filter((s) => s >= 60 && s < 70).length,
          'Below 60': scores.filter((s) => s < 60).length,
        },
      };
    });

    return {
      class: { id: classData.id, name: classData.name, gradeLevel: classData.gradeLevel, academicYear: classData.academicYear },
      studentReports,
      assessmentReports,
    };
  }

  // ============================================
  // FINANCE REPORTS
  // ============================================

  async getFinanceDashboard(params: {
    schoolId?: string;
    academicYearId?: string;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}) {
    const { schoolId, academicYearId, dateFrom, dateTo } = params;

    const where: Prisma.InvoiceWhereInput = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (schoolId) {
      where.student = {
        OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
      };
    }
    if (dateFrom || dateTo) {
      where.dueDate = {};
      if (dateFrom) where.dueDate.gte = dateFrom;
      if (dateTo) where.dueDate.lte = dateTo;
    }

    const school = schoolId
      ? await this.prisma.school.findUnique({
          where: { id: schoolId },
          select: { currency: true, timezone: true },
        })
      : null;
    const schoolTimezone = school?.timezone ?? 'Africa/Addis_Ababa';
    const now = new Date();
    const localParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: schoolTimezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const part = (key: string) => localParts.find((item) => item.type === key)?.value;
    const year = Number(part('year'));
    const month = Number(part('month'));
    const day = Number(part('day'));
    const localBoundary = (monthIndex: number, dayOfMonth: number) => {
      const utcMidnight = new Date(Date.UTC(year, monthIndex, dayOfMonth));
      const zoneName = new Intl.DateTimeFormat('en', { timeZone: schoolTimezone, timeZoneName: 'shortOffset' })
        .formatToParts(utcMidnight).find((item) => item.type === 'timeZoneName')?.value ?? 'GMT';
      const offsetMatch = zoneName.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
      if (!offsetMatch) return utcMidnight;
      const offset = (Number(offsetMatch[2]) * 60 + Number(offsetMatch[3] ?? 0)) * (offsetMatch[1] === '-' ? -1 : 1);
      return new Date(utcMidnight.getTime() - offset * 60_000);
    };
    const todayStart = localBoundary(month - 1, day);
    const tomorrowStart = localBoundary(month - 1, day + 1);
    const monthStart = localBoundary(month - 1, 1);

    const [
      totalInvoices,
      pendingInvoices,
      overdueInvoices,
      paidInvoices,
      partialInvoices,
      totalRevenue,
      totalCollected,
      todayCollected,
      monthCollected,
      openInvoices,
      byStatus,
      byFeeStructure,
      monthlyRevenue,
      recentPayments,
      pendingRefunds,
      recentReceipts,
    ] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({
        where: { ...where, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] } },
      }),
      this.prisma.invoice.count({
        where: {
          ...where,
          status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
          dueDate: { lt: now },
        },
      }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.PAID } }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.PARTIAL } }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: InvoiceStatus.PAID },
        _sum: { totalAmount: true },
      }),
      this.prisma.payment.aggregate({ where: { invoice: where }, _sum: { amount: true } }),
      this.prisma.payment.aggregate({ where: { invoice: where, paidAt: { gte: todayStart, lt: tomorrowStart } }, _sum: { amount: true } }),
      this.prisma.payment.aggregate({ where: { invoice: where, paidAt: { gte: monthStart, lt: tomorrowStart } }, _sum: { amount: true } }),
      this.prisma.invoice.findMany({
        where: { ...where, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] } },
        select: { totalAmount: true, dueDate: true, payments: { select: { amount: true } } },
      }),
      this.prisma.invoice.groupBy({
        by: ['status'],
        where,
        _count: { id: true },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.groupBy({
        by: ['feeStructureId'],
        where,
        _count: { id: true },
        _sum: { totalAmount: true },
      }),
      this.prisma.payment.groupBy({
        by: ['paidAt'],
        where: {
          paidAt: dateFrom || dateTo ? { gte: dateFrom, lte: dateTo } : undefined,
          invoice: where,
        },
        _sum: { amount: true },
      }),
      this.prisma.payment.findMany({
        where: { invoice: where },
        orderBy: { paidAt: 'desc' },
        take: 10,
        include: {
          invoice: {
            include: {
              student: { include: { user: true } },
              feeStructure: true,
            },
          },
          recordedBy: true,
        },
      }),
      this.prisma.refund.count({
        where: {
          status: { in: [RefundStatus.REQUESTED, RefundStatus.APPROVED] },
          ...(schoolId
            ? {
                student: {
                  OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
                },
              }
            : {}),
        },
      }),
      this.prisma.receipt.findMany({
        where: schoolId
          ? {
              student: {
                OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
              },
            }
          : {},
        orderBy: { receivedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          receiptNumber: true,
          amount: true,
          paymentMethod: true,
          receivedAt: true,
          status: true,
          student: { select: { studentId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      }),
    ]);

    const feeStructureDetails = await this.prisma.feeStructure.findMany({
      where: { id: { in: byFeeStructure.map((fs) => fs.feeStructureId) } },
      select: { id: true, name: true, amount: true, frequency: true },
    });

    const byFeeStructureDetailed = await Promise.all(byFeeStructure.map(async (fs) => {
      const detail = feeStructureDetails.find((f) => f.id === fs.feeStructureId);
      const invoices = await this.prisma.invoice.findMany({
        where: { ...where, feeStructureId: fs.feeStructureId },
        select: {
          totalAmount: true,
          status: true,
          dueDate: true,
          payments: { select: { amount: true } },
        },
      });
      const total = invoices.reduce((sum, invoice) => sum + invoice.totalAmount, 0);
      const collected = invoices.reduce(
        (sum, invoice) => sum + invoice.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0),
        0,
      );
      const overdue = invoices
        .filter(
          (invoice) =>
            new Set<InvoiceStatus>([
              InvoiceStatus.PENDING,
              InvoiceStatus.PARTIAL,
              InvoiceStatus.OVERDUE,
            ]).has(invoice.status) &&
            invoice.dueDate < now,
        )
        .reduce(
          (sum, invoice) => sum + Math.max(
            invoice.totalAmount - invoice.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0),
            0,
          ),
          0,
        );
      return {
        feeStructure: detail,
        count: fs._count.id,
        totalAmount: fs._sum.totalAmount ?? 0,
        total,
        collected,
        pending: Math.max(total - collected, 0),
        overdue,
      };
    }));

    // Monthly revenue aggregation
    const monthlyMap = new Map<string, number>();
    for (const payment of monthlyRevenue) {
      if (!payment.paidAt) continue;
      const month = payment.paidAt.toISOString().slice(0, 7);
      monthlyMap.set(month, (monthlyMap.get(month) || 0) + (payment._sum.amount ?? 0));
    }
    const monthlyRevenueArray = Array.from(monthlyMap.entries())
      .map(([month, amount]) => ({ month, amount }))
      .sort((a, b) => a.month.localeCompare(b.month));
    const pendingAmount = openInvoices.reduce((sum, invoice) => {
      const paid = invoice.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0);
      return sum + Math.max(invoice.totalAmount - paid, 0);
    }, 0);
    const overdueAmount = openInvoices.reduce((sum, invoice) => {
      if (invoice.dueDate >= now) return sum;
      const paid = invoice.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0);
      return sum + Math.max(invoice.totalAmount - paid, 0);
    }, 0);

    return {
      currency: school?.currency ?? null,
      totalRevenue: totalRevenue._sum.totalAmount ?? 0,
      pendingAmount,
      overdueAmount,
      collectedAmount: totalCollected._sum.amount ?? 0,
      todayCollectedAmount: todayCollected._sum.amount ?? 0,
      monthCollectedAmount: monthCollected._sum.amount ?? 0,
      pendingRefunds,
      recentReceipts,
      recentPayments,
      invoices: {
        total: totalInvoices,
        pending: pendingInvoices,
        overdue: overdueInvoices,
        paid: paidInvoices,
        partial: partialInvoices,
      },
      revenue: {
        collected: totalCollected._sum.amount ?? 0,
        pending: pendingAmount,
        overdue: overdueAmount,
      },
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count.id, totalAmount: s._sum.totalAmount ?? 0 })),
      byFeeStructure: byFeeStructureDetailed,
      monthlyRevenue: monthlyRevenueArray,
    };
  }

  async getFeeCollectionReport(params: {
    schoolId?: string;
    academicYearId?: string;
    feeStructureId?: string;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}) {
    const { schoolId, academicYearId, feeStructureId, dateFrom, dateTo } = params;

    const where: Prisma.InvoiceWhereInput = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (feeStructureId) where.feeStructureId = feeStructureId;
    if (schoolId) {
      where.student = { class: { gradeLevel: { schoolId } } };
    }
    if (dateFrom || dateTo) {
      where.dueDate = {};
      if (dateFrom) where.dueDate.gte = dateFrom;
      if (dateTo) where.dueDate.lte = dateTo;
    }

    const invoices = await this.prisma.invoice.findMany({
      where,
      include: {
        student: { include: { user: true, class: { include: { gradeLevel: true } } } },
        parent: { include: { user: true } },
        feeStructure: true,
        payments: { orderBy: { paidAt: 'desc' } },
      },
      orderBy: { dueDate: 'asc' },
    });

    const report = invoices.map((invoice) => {
      const paidAmount = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
      const outstanding = invoice.totalAmount - paidAmount;
      return {
        invoice: {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          dueDate: invoice.dueDate,
          status: invoice.status,
        },
        student: {
          id: invoice.student.id,
          studentId: invoice.student.studentId,
          name: `${invoice.student.user.firstName} ${invoice.student.user.lastName}`,
          class: invoice.student.class?.name,
        },
        parent: invoice.parent
          ? {
              id: invoice.parent.id,
              name: `${invoice.parent.user.firstName} ${invoice.parent.user.lastName}`,
            }
          : null,
        feeStructure: { name: invoice.feeStructure.name, frequency: invoice.feeStructure.frequency },
        amount: invoice.totalAmount,
        paidAmount,
        outstanding,
        paymentCount: invoice.payments.length,
        lastPaymentDate: invoice.payments[0]?.paidAt || null,
      };
    });

    const totalInvoiced = report.reduce((sum, r) => sum + r.amount, 0);
    const totalCollected = report.reduce((sum, r) => sum + r.paidAmount, 0);
    const totalOutstanding = report.reduce((sum, r) => sum + r.outstanding, 0);

    return {
      summary: { totalInvoiced, totalCollected, totalOutstanding, collectionRate: totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0 },
      invoices: report,
    };
  }

  // ============================================
  // ENROLLMENT & DEMOGRAPHIC REPORTS
  // ============================================

  async getEnrollmentReport(params: {
    schoolId?: string;
    academicYearId?: string;
    gradeLevelId?: string;
  } = {}) {
    const { schoolId, academicYearId, gradeLevelId } = params;

    const where: Prisma.StudentWhereInput = { status: UserStatus.ACTIVE };
    if (schoolId) where.class = { gradeLevel: { schoolId } };
    if (academicYearId) where.class = { ...where.class, academicYearId } as Prisma.ClassWhereInput;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;

    const [
      totalStudents,
      byGradeLevel,
      byGender,
      byClass,
      newEnrollments,
      withdrawn,
    ] = await Promise.all([
      this.prisma.student.count({ where }),
      this.prisma.student.groupBy({
        by: ['gradeLevelId'],
        where,
        _count: { id: true },
      }),
      this.prisma.student.groupBy({
        by: ['gender'],
        where,
        _count: { id: true },
      }),
      this.prisma.student.groupBy({
        by: ['classId'],
        where: { ...where, classId: { not: null } },
        _count: { id: true },
      }),
      this.prisma.student.count({
        where: { ...where, enrollmentDate: { gte: new Date(new Date().getFullYear(), 0, 1) } },
      }),
      this.prisma.student.count({ where: { ...where, status: UserStatus.INACTIVE } }),
    ]);

    const gradeLevelDetails = await this.prisma.gradeLevel.findMany({
      where: { id: { in: byGradeLevel.map((g) => g.gradeLevelId).filter((id): id is string => id !== null) } },
      select: { id: true, name: true, order: true },
    });

    const classDetails = await this.prisma.class.findMany({
      where: { id: { in: byClass.map((c) => c.classId!).filter(Boolean) } },
      select: { id: true, name: true, gradeLevel: { select: { name: true } }, capacity: true },
    });

    return {
      totalStudents,
      newEnrollmentsThisYear: newEnrollments,
      withdrawnStudents: withdrawn,
      byGradeLevel: byGradeLevel.map((g) => ({
        gradeLevel: gradeLevelDetails.find((gl) => gl.id === g.gradeLevelId),
        count: g._count.id,
      })),
      byGender: byGender.map((g) => ({ gender: g.gender, count: g._count.id })),
      byClass: byClass.map((c) => {
        const detail = classDetails.find((cl) => cl.id === c.classId);
        return {
          class: detail,
          count: c._count.id,
          capacity: detail?.capacity || 0,
          utilization: detail?.capacity ? (c._count.id / detail.capacity) * 100 : 0,
        };
      }),
    };
  }

  async getTeacherWorkloadReport(params: {
    schoolId?: string;
    academicYearId?: string;
  } = {}) {
    const { schoolId, academicYearId } = params;

    const where: Prisma.TimetableEntryWhereInput = {};
    if (schoolId) where.class = { gradeLevel: { schoolId } };
    if (academicYearId) where.class = { ...where.class, academicYearId } as Prisma.ClassWhereInput;

    const entries = await this.prisma.timetableEntry.findMany({
      where,
      include: {
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } },
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } },
      },
    });

    const teacherMap = new Map<
      string,
      { teacher: any; hours: number; subjects: Set<string>; classes: Set<string>; entries: any[] }
    >();

    for (const entry of entries) {
      if (!entry.teacher) continue;
      const key = entry.teacher.id;
      if (!teacherMap.has(key)) {
        teacherMap.set(key, {
          teacher: entry.teacher,
          hours: 0,
          subjects: new Set(),
          classes: new Set(),
          entries: [],
        });
      }
      const t = teacherMap.get(key)!;
      const start = entry.startTime.split(':').map(Number);
      const end = entry.endTime.split(':').map(Number);
      const duration = (end[0] * 60 + end[1] - (start[0] * 60 + start[1])) / 60;
      t.hours += duration;
      t.subjects.add(entry.subject.name);
      t.classes.add(entry.class.name);
      t.entries.push(entry);
    }

    const report = Array.from(teacherMap.values()).map((t) => ({
      teacher: { id: t.teacher.id, user: t.teacher.user },
      weeklyHours: Math.round(t.hours * 100) / 100,
      subjectCount: t.subjects.size,
      classCount: t.classes.size,
      subjects: Array.from(t.subjects),
      classes: Array.from(t.classes),
    }));

    return { teachers: report, totalTeachers: report.length };
  }

  // ============================================
  // EXPORT FUNCTIONALITY
  // ============================================

  async exportReportToCSV(data: any[], headers: string[]): Promise<string> {
    if (data.length === 0) return headers.join(',') + '\n';

    const rows = data.map((item) =>
      headers.map((header) => {
        const value = header.split('.').reduce((obj, key) => obj?.[key], item);
        if (value === null || value === undefined) return '';
        if (typeof value === 'object') return JSON.stringify(value);
        if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }),
    );

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  async getTeacherDashboard(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: {
        id: true,
        user: { select: { school: { select: { timezone: true } } } },
        classSubjects: {
          where: { teacherId: { not: null } },
          select: {
            id: true,
            classId: true,
            subjectId: true,
            class: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } },
            subject: { select: { id: true, name: true, code: true } },
          },
        },
        homeroomClasses: {
          select: { id: true, name: true, gradeLevel: { select: { name: true } } },
        },
      },
    });
    if (!teacher) throw new ForbiddenException('Teacher account is not linked to a teacher profile');

    const timezone = teacher.user.school?.timezone ?? 'Africa/Addis_Ababa';
    const now = new Date();
    const dateParts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => dateParts.find((item) => item.type === type)?.value;
    const localDate = `${part('year')}-${part('month')}-${part('day')}`;
    const today = new Date(`${localDate}T00:00:00.000Z`);
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const dayOfWeekNames: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(now);
    const dayOfWeek = dayOfWeekNames[weekday];
    if (dayOfWeek === undefined) throw new Error('Unable to resolve today for the configured school timezone');
    const since = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);
    const classSubjects = teacher.classSubjects;
    const classSubjectIds = classSubjects.map((item) => item.id);
    const classIds = [...new Set([...classSubjects.map((item) => item.classId), ...teacher.homeroomClasses.map((item) => item.id)])];
    const uniqueClasses = new Map<string, (typeof teacher.homeroomClasses)[number]>();
    for (const item of [...teacher.homeroomClasses, ...classSubjects.map((assignment) => assignment.class)]) {
      uniqueClasses.set(item.id, item);
    }
    const uniqueSubjects = new Map(classSubjects.map((item) => [item.subject.id, item.subject]));

    const [
      studentCount,
      todaySessions,
      todaySessionCount,
      openSessionCount,
      pendingMarks,
      upcomingAssessments,
      upcomingExaminations,
      upcomingAssignments,
      todayTimetable,
      attendanceByStatus,
      progress,
      unreadNotifications,
    ] = await Promise.all([
      classIds.length ? this.prisma.student.count({ where: { classId: { in: classIds }, status: UserStatus.ACTIVE } }) : 0,
      this.prisma.attendanceSession.findMany({
        where: { teacherId: teacher.id, date: today },
        orderBy: { startTime: 'asc' },
        take: 8,
        select: { id: true, date: true, startTime: true, endTime: true, status: true, class: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } } },
      }),
      this.prisma.attendanceSession.count({ where: { teacherId: teacher.id, date: today } }),
      this.prisma.attendanceSession.count({ where: { teacherId: teacher.id, date: today, status: AttendanceSessionStatus.OPEN } }),
      classSubjectIds.length ? this.prisma.grade.count({
        where: { classSubjectId: { in: classSubjectIds }, gradedById: teacher.id, markStatus: { in: [MarkStatus.DRAFT, MarkStatus.SUBMITTED, MarkStatus.RETURNED] } },
      }) : 0,
      classSubjectIds.length ? this.prisma.assessment.findMany({
        where: { classSubjectId: { in: classSubjectIds }, date: { gte: today } },
        orderBy: { date: 'asc' },
        take: 5,
        select: { id: true, name: true, date: true, maxScore: true, isPublished: true, type: { select: { name: true } }, classSubject: { select: { class: { select: { name: true } }, subject: { select: { name: true } } } } },
      }) : [],
      classSubjectIds.length ? this.prisma.examSchedule.findMany({
        where: { classSubjectId: { in: classSubjectIds }, status: ExamScheduleStatus.PUBLISHED, date: { gte: today }, examination: { status: { in: [ExaminationStatus.SCHEDULED, ExaminationStatus.IN_PROGRESS] } } },
        orderBy: { date: 'asc' },
        take: 5,
        select: { id: true, date: true, startTime: true, endTime: true, room: true, examination: { select: { id: true, name: true } }, classSubject: { select: { class: { select: { name: true } } } }, subject: { select: { name: true } } },
      }) : [],
      this.assignmentsService.getUpcomingTeachingAssignments(userId, 5),
      this.prisma.timetableEntry.findMany({
        where: { teacherId: teacher.id, isActive: true, dayOfWeek },
        orderBy: { startTime: 'asc' },
        take: 12,
        select: { id: true, startTime: true, endTime: true, room: true, class: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } } },
      }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: { session: { is: { teacherId: teacher.id } }, date: { gte: since, lt: tomorrow } },
        _count: { _all: true },
      }),
      classSubjectIds.length ? this.prisma.grade.groupBy({
        by: ['studentId'],
        where: { classSubjectId: { in: classSubjectIds }, student: { status: UserStatus.ACTIVE }, markStatus: { in: [MarkStatus.APPROVED, MarkStatus.PUBLISHED] } },
      }) : [],
      this.prisma.notification.count({ where: { isRead: false, userId } }),
    ]);

    const attendanceTotals = attendanceByStatus.reduce((totals, item) => {
      totals.total += item._count._all;
      if (item.status === AttendanceStatus.PRESENT || item.status === AttendanceStatus.LATE || item.status === AttendanceStatus.EXCUSED) totals.attended += item._count._all;
      return totals;
    }, { total: 0, attended: 0 });

    return {
      counts: {
        students: studentCount,
        classes: uniqueClasses.size,
        subjects: uniqueSubjects.size,
        todayAttendanceSessions: todaySessionCount,
        openAttendanceSessions: openSessionCount,
        pendingMarks,
      },
      assignedClasses: [...uniqueClasses.values()],
      assignedSubjects: [...uniqueSubjects.values()],
      classSubjects: classSubjects.map(({ id, class: assignedClass, subject }) => ({ id, class: assignedClass, subject })),
      todayTimetable,
      todaySessions,
      upcomingAssessments,
      upcomingExaminations,
      upcomingAssignments,
      attendance: {
        rate: attendanceTotals.total ? Math.round((attendanceTotals.attended / attendanceTotals.total) * 10000) / 100 : 0,
        records: attendanceTotals.total,
        periodDays: 30,
      },
      progress: {
        studentsWithPublishedMarks: progress.length,
        students: studentCount,
        coverageRate: studentCount ? Math.round((progress.length / studentCount) * 10000) / 100 : 0,
      },
      unreadNotifications,
      checkedAt: now.toISOString(),
    };
  }

  async getStudentDashboard(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: {
        id: true,
        studentId: true,
        status: true,
        classId: true,
        gradeLevelId: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            schoolId: true,
            school: { select: { currency: true } },
          },
        },
        gradeLevel: { select: { id: true, name: true, schoolId: true } },
        class: {
          select: {
            id: true,
            name: true,
            gradeLevelId: true,
            gradeLevel: { select: { id: true, name: true, schoolId: true } },
            academicYear: { select: { id: true, name: true, isCurrent: true } },
          },
        },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found');

    const academicYear =
      student.class?.academicYear ??
      (student.user.schoolId
        ? await this.prisma.academicYear.findFirst({
            where: {
              schoolId: student.user.schoolId,
              OR: [{ isCurrent: true }, { status: AcademicYearStatus.ACTIVE }],
            },
            orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
            select: { id: true, name: true, isCurrent: true },
          })
        : null);
    const gradeLevel = student.class?.gradeLevel ?? student.gradeLevel;
    const schoolId = student.user.schoolId ?? student.class?.gradeLevel.schoolId ?? student.gradeLevel?.schoolId;
    const now = new Date();
    const examDateFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yearScope = academicYear ? { academicYearId: academicYear.id } : undefined;

    const [
      attendanceByStatus,
      semesterResults,
      annualResults,
      reportCards,
      announcements,
      assignments,
      examSchedules,
      openInvoices,
      recentPayments,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: {
          studentId: student.id,
          ...(academicYear ? { class: { academicYearId: academicYear.id } } : {}),
        },
        _count: { _all: true },
      }),
      academicYear
        ? this.prisma.semesterResult.findMany({
            where: { studentId: student.id, ...yearScope, status: ResultStatus.PUBLISHED },
            orderBy: { publishedAt: 'desc' },
            take: 4,
            select: {
              id: true,
              semesterId: true,
              semester: { select: { name: true } },
              subjectResults: true,
              overallScore: true,
              overallGrade: true,
              gpa: true,
              passFailStatus: true,
              publishedAt: true,
            },
          })
        : Promise.resolve([]),
      academicYear
        ? this.prisma.annualResult.findMany({
            where: { studentId: student.id, ...yearScope, status: ResultStatus.PUBLISHED },
            orderBy: { publishedAt: 'desc' },
            take: 1,
            select: {
              id: true,
              subjectResults: true,
              overallScore: true,
              overallGrade: true,
              gpa: true,
              passFailStatus: true,
              publishedAt: true,
            },
          })
        : Promise.resolve([]),
      academicYear
        ? this.prisma.reportCard.findMany({
            where: { studentId: student.id, ...yearScope, status: 'PUBLISHED' },
            orderBy: { publishedAt: 'desc' },
            select: {
              id: true,
              term: true,
              publishedAt: true,
              academicYear: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
      schoolId
        ? this.prisma.announcement.findMany({
            where: {
              isPublished: true,
              targetRoles: { has: UserRole.STUDENT },
              author: { schoolId },
              AND: [
                {
                  OR: [
                    { targetClassId: null },
                    ...(student.classId ? [{ targetClassId: student.classId }] : []),
                  ],
                },
                {
                  OR: [
                    { targetGradeLevelId: null },
                    ...(gradeLevel ? [{ targetGradeLevelId: gradeLevel.id }] : []),
                  ],
                },
                { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
              ],
            },
            orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
            take: 8,
            select: { id: true, title: true, body: true, publishedAt: true, expiresAt: true },
          })
        : Promise.resolve([]),
      this.assignmentsService.getDashboardAssignments(userId, 5),
      student.classId && academicYear
        ? this.prisma.examSchedule.findMany({
            where: {
              classSubject: { classId: student.classId },
              date: { gte: examDateFrom },
              status: ExamScheduleStatus.PUBLISHED,
              examination: {
                academicYearId: academicYear.id,
                status: { in: [ExaminationStatus.SCHEDULED, ExaminationStatus.IN_PROGRESS] },
                AND: [
                  {
                    OR: [
                      { gradeLevelId: null },
                      ...(gradeLevel ? [{ gradeLevelId: gradeLevel.id }] : []),
                    ],
                  },
                  {
                    OR: [
                      { streamId: null },
                      ...(academicYear
                        ? [
                            {
                              stream: {
                                studentEnrollments: {
                                  some: { studentId: student.id, academicYearId: academicYear.id },
                                },
                              },
                            },
                          ]
                        : []),
                    ],
                  },
                ],
              },
            },
            orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
            take: 8,
            select: {
              id: true,
              date: true,
              startTime: true,
              endTime: true,
              room: true,
              examination: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true, code: true } },
            },
          })
        : Promise.resolve([]),
      this.prisma.invoice.findMany({
        where: {
          studentId: student.id,
          status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
        },
        select: {
          totalAmount: true,
          payments: { select: { amount: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: { invoice: { studentId: student.id } },
        orderBy: { paidAt: 'desc' },
        take: 5,
        select: {
          id: true,
          amount: true,
          method: true,
          paidAt: true,
          reference: true,
          receipt: { select: { receiptNumber: true, status: true } },
          invoice: { select: { feeStructure: { select: { name: true } } } },
        },
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    const attendance = attendanceByStatus.reduce(
      (summary, row) => {
        summary.total += row._count._all;
        summary[row.status] = row._count._all;
        if (
          row.status === AttendanceStatus.PRESENT ||
          row.status === AttendanceStatus.LATE ||
          row.status === AttendanceStatus.EXCUSED
        ) {
          summary.attended += row._count._all;
        }
        return summary;
      },
      {
        total: 0,
        attended: 0,
        PRESENT: 0,
        ABSENT: 0,
        LATE: 0,
        EXCUSED: 0,
      },
    );
    const annualResult: (typeof annualResults)[number] | null = annualResults.length
      ? annualResults[0]
      : null;
    const latestOverallScore = annualResult?.overallScore ?? semesterResults[0]?.overallScore ?? null;
    const latestSubjectResults = semesterResults[0]?.subjectResults ?? annualResult?.subjectResults;
    const pendingInvoices = openInvoices.length;
    const outstandingAmount = openInvoices.reduce((sum, invoice) => {
      const paid = invoice.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0);
      return sum + Math.max(invoice.totalAmount - paid, 0);
    }, 0);

    return {
      student: {
        id: student.id,
        studentId: student.studentId,
        status: student.status,
        firstName: student.user.firstName,
        lastName: student.user.lastName,
        email: student.user.email,
      },
      academicYear,
      gradeLevel,
      class: student.class ? { id: student.class.id, name: student.class.name } : null,
      attendance: {
        total: attendance.total,
        present: attendance.PRESENT,
        absent: attendance.ABSENT,
        late: attendance.LATE,
        excused: attendance.EXCUSED,
        attendanceRate: attendance.total
          ? Math.round((attendance.attended / attendance.total) * 10000) / 100
          : 0,
        records: attendance.total,
        studentId: student.id,
      },
      grades: {
        overall: latestOverallScore ?? 0,
        subjects: Array.isArray(latestSubjectResults) ? latestSubjectResults.length : 0,
        studentId: student.id,
      },
      fees: {
        outstandingAmount,
        currency: student.user.school?.currency ?? null,
      },
      recentPayments,
      notifications: unreadNotifications,
      results: { semesters: semesterResults, annual: annualResult },
      reportCards,
      assignments,
      examSchedules,
      announcements,
      pendingInvoices,
      unreadNotifications,
      checkedAt: now.toISOString(),
    };
  }

  async getParentDashboard(userId: string) {
    const parent = await this.prisma.parent.findUnique({
      where: { userId },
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
    if (!parent) throw new ForbiddenException('Parent account is not linked to a parent profile');
    const linkedSchoolIds = [...new Set(
      parent.parentRelations
        .map(({ student }) => student.user.schoolId ?? student.class?.gradeLevel.schoolId ?? student.gradeLevel?.schoolId)
        .filter((schoolId): schoolId is string => typeof schoolId === 'string'),
    )];

    const [children, announcements, unreadNotifications] = await Promise.all([Promise.all(parent.parentRelations.map(async ({ student }) => {
      const dashboard = await this.getStudentDashboard(student.userId);
      return {
        student: {
          id: dashboard.student.id,
          studentId: dashboard.student.studentId,
          firstName: dashboard.student.firstName,
          lastName: dashboard.student.lastName,
          class: dashboard.class,
          gradeLevel: dashboard.gradeLevel,
        },
        academicYear: dashboard.academicYear,
        attendance: dashboard.attendance,
        grades: dashboard.grades,
        fees: dashboard.fees,
        results: dashboard.results,
        reportCards: dashboard.reportCards,
        assignments: dashboard.assignments,
        examSchedules: dashboard.examSchedules,
        recentPayments: dashboard.recentPayments,
      };
    })), linkedSchoolIds.length
      ? this.prisma.announcement.findMany({
          where: {
            isPublished: true,
            targetRoles: { has: UserRole.PARENT },
            author: { schoolId: { in: linkedSchoolIds } },
            OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
          },
          orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
          take: 8,
          select: { id: true, title: true, body: true, publishedAt: true, expiresAt: true },
        })
      : Promise.resolve([]), this.prisma.notification.count({ where: { userId, isRead: false } })]);

    return {
      children,
      announcements,
      unreadNotifications,
      checkedAt: new Date().toISOString(),
    };
  }

  async getAcademicDirectorDashboard(userId: string) {
    const context = await this.getSchoolRoleContext(userId, UserRole.ACADEMIC_DIRECTOR);
    const { schoolId, academicYear } = context;
    const reportingSemester =
      context.semester ??
      (academicYear
        ? await this.prisma.semester.findFirst({
            where: { academicYearId: academicYear.id, status: SemesterStatus.CLOSED },
            orderBy: { endDate: 'desc' },
            select: { id: true, name: true, status: true, startDate: true, endDate: true },
          })
        : null);
    const yearScope = academicYear ? { academicYearId: academicYear.id } : {};
    const resultScope = { ...yearScope, gradeLevel: { schoolId } };
    const finalizedStatuses = [ResultStatus.APPROVED, ResultStatus.PUBLISHED];
    const markWhere: Prisma.GradeWhereInput = {
      classSubject: { class: { ...yearScope, gradeLevel: { schoolId } } },
    };
    const semesterResultWhere: Prisma.SemesterResultWhereInput = {
      ...resultScope,
      ...(reportingSemester ? { semesterId: reportingSemester.id } : {}),
    };
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      activeStudents,
      teachers,
      classes,
      subjects,
      classSubjects,
      marksByStatus,
      semesterResults,
      incompleteSemesterResults,
      incompleteAnnualResults,
      atRiskSemesterResults,
      atRiskAnnualResults,
      classAverages,
      subjectResults,
      upcomingExams,
      promotionsByStatus,
    ] = await Promise.all([
      this.prisma.student.count({
        where: {
          status: UserStatus.ACTIVE,
          user: { schoolId, status: UserStatus.ACTIVE },
        },
      }),
      this.prisma.teacher.count({
        where: { employmentStatus: EmployeeStatus.ACTIVE, user: { schoolId, status: UserStatus.ACTIVE } },
      }),
      this.prisma.class.count({ where: { ...yearScope, gradeLevel: { schoolId } } }),
      this.prisma.subject.count({ where: { gradeLevel: { schoolId } } }),
      this.prisma.classSubject.count({
        where: { class: { ...yearScope, gradeLevel: { schoolId } } },
      }),
      this.prisma.grade.groupBy({
        by: ['markStatus'],
        where: markWhere,
        _count: { _all: true },
      }),
      academicYear
        ? this.prisma.semesterResult.aggregate({
            where: { ...semesterResultWhere, status: { in: finalizedStatuses } },
            _avg: { overallScore: true },
            _count: { _all: true },
          })
        : Promise.resolve({ _avg: { overallScore: null }, _count: { _all: 0 } }),
      academicYear
        ? this.prisma.semesterResult.count({
            where: { ...semesterResultWhere, passFailStatus: 'INCOMPLETE' },
          })
        : Promise.resolve(0),
      academicYear
        ? this.prisma.annualResult.count({
            where: { ...resultScope, passFailStatus: 'INCOMPLETE' },
          })
        : Promise.resolve(0),
      academicYear
        ? this.prisma.semesterResult.count({
            where: {
              ...semesterResultWhere,
              passFailStatus: 'FAIL',
              status: { in: finalizedStatuses },
            },
          })
        : Promise.resolve(0),
      academicYear
        ? this.prisma.annualResult.count({
            where: {
              ...resultScope,
              passFailStatus: 'FAIL',
              status: { in: finalizedStatuses },
            },
          })
        : Promise.resolve(0),
      academicYear
        ? this.prisma.semesterResult.groupBy({
            by: ['classId'],
            where: {
              ...semesterResultWhere,
              status: { in: finalizedStatuses },
              classId: { not: null },
            },
            _avg: { overallScore: true },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      academicYear
        ? this.prisma.semesterResult.findMany({
            where: { ...semesterResultWhere, status: { in: finalizedStatuses } },
            select: { subjectResults: true },
          })
        : Promise.resolve([]),
      this.prisma.examSchedule.findMany({
        where: {
          status: ExamScheduleStatus.PUBLISHED,
          date: { gte: today },
          examination: { status: { in: [ExaminationStatus.SCHEDULED, ExaminationStatus.IN_PROGRESS] } },
          classSubject: { class: { ...yearScope, gradeLevel: { schoolId } } },
        },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        take: 8,
        select: {
          id: true,
          date: true,
          startTime: true,
          endTime: true,
          room: true,
          examination: { select: { id: true, name: true, status: true } },
          subject: { select: { id: true, name: true } },
          classSubject: { select: { class: { select: { id: true, name: true } } } },
        },
      }),
      academicYear
        ? this.prisma.promotionRecord.groupBy({
            by: ['status'],
            where: { academicYearId: academicYear.id, academicYear: { schoolId } },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    const classIds = classAverages
      .map((row) => row.classId)
      .filter((id): id is string => id !== null);
    const classDetails = classIds.length
      ? await this.prisma.class.findMany({
          where: { id: { in: classIds }, gradeLevel: { schoolId } },
          select: { id: true, name: true },
        })
      : [];
    const subjectAverageMap = new Map<string, { name: string; count: number; total: number }>();
    for (const result of subjectResults) {
      if (!Array.isArray(result.subjectResults)) continue;
      for (const subjectResult of result.subjectResults) {
        if (
          !subjectResult ||
          typeof subjectResult !== 'object' ||
          !('subjectId' in subjectResult) ||
          !('subjectName' in subjectResult) ||
          !('percentage' in subjectResult) ||
          typeof subjectResult.subjectId !== 'string' ||
          typeof subjectResult.subjectName !== 'string' ||
          typeof subjectResult.percentage !== 'number' ||
          !Number.isFinite(subjectResult.percentage)
        ) continue;
        const average = subjectAverageMap.get(subjectResult.subjectId) ?? {
          name: subjectResult.subjectName,
          count: 0,
          total: 0,
        };
        average.count += 1;
        average.total += subjectResult.percentage;
        subjectAverageMap.set(subjectResult.subjectId, average);
      }
    }

    const markCounts = Object.fromEntries(
      marksByStatus.map((row) => [row.markStatus, row._count._all]),
    ) as Record<string, number>;
    const totalMarks = Object.values(markCounts).reduce((sum, count) => sum + count, 0);

    return {
      school: context.school,
      academicYear,
      semester: reportingSemester,
      counts: { activeStudents, teachers, classes, subjects, classSubjects },
      marks: {
        total: totalMarks,
        byStatus: markCounts,
        submitted: (markCounts[MarkStatus.SUBMITTED] ?? 0) +
          (markCounts[MarkStatus.APPROVED] ?? 0) +
          (markCounts[MarkStatus.PUBLISHED] ?? 0) +
          (markCounts[MarkStatus.CORRECTED] ?? 0),
        pendingReview: markCounts[MarkStatus.SUBMITTED] ?? 0,
      },
      results: {
        finalizedSemesterCount: semesterResults._count._all,
        averageSemesterScore: semesterResults._avg.overallScore,
        incompleteSemesterCount: incompleteSemesterResults,
        incompleteAnnualCount: incompleteAnnualResults,
        atRiskSemesterCount: atRiskSemesterResults,
        atRiskAnnualCount: atRiskAnnualResults,
      },
      classAverages: classAverages.map((row) => ({
        classId: row.classId,
        className: classDetails.find((item) => item.id === row.classId)?.name ?? null,
        average: row._avg.overallScore,
        resultCount: row._count._all,
      })),
      subjectAverages: [...subjectAverageMap.entries()].map(([subjectId, values]) => ({
        subjectId,
        subjectName: values.name,
        average: Math.round((values.total / values.count) * 100) / 100,
        resultCount: values.count,
      })),
      upcomingExams,
      promotionReadiness: promotionsByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      checkedAt: new Date().toISOString(),
    };
  }

  async getRegistrarDashboard(userId: string) {
    const context = await this.getSchoolRoleContext(userId, UserRole.REGISTRAR);
    const { schoolId, academicYear } = context;
    const yearScope = academicYear ? { academicYearId: academicYear.id } : {};
    const admissionWhere: Prisma.AdmissionApplicationWhereInput = {
      gradeLevel: { schoolId },
      ...yearScope,
    };
    const enrollmentWhere: Prisma.StudentWhereInput = {
      status: UserStatus.ACTIVE,
      user: { schoolId, status: UserStatus.ACTIVE },
      ...(academicYear ? { class: { academicYearId: academicYear.id } } : {}),
    };

    const [
      admissionsByStatus,
      activeEnrollment,
      enrollmentByGrade,
      enrollmentByClass,
      recentAdmissions,
      recentEnrollments,
      transferRequests,
      withdrawalRequests,
    ] = await Promise.all([
      this.prisma.admissionApplication.groupBy({
        by: ['status'],
        where: admissionWhere,
        _count: { _all: true },
      }),
      this.prisma.student.count({ where: enrollmentWhere }),
      this.prisma.student.groupBy({
        by: ['gradeLevelId'],
        where: { ...enrollmentWhere, gradeLevelId: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.student.groupBy({
        by: ['classId'],
        where: { ...enrollmentWhere, classId: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.admissionApplication.findMany({
        where: admissionWhere,
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          applicationNo: true,
          firstName: true,
          lastName: true,
          status: true,
          createdAt: true,
          gradeLevel: { select: { name: true } },
        },
      }),
      this.prisma.student.findMany({
        where: enrollmentWhere,
        orderBy: { enrollmentDate: 'desc' },
        take: 8,
        select: {
          id: true,
          studentId: true,
          enrollmentDate: true,
          user: { select: { firstName: true, lastName: true } },
          class: { select: { id: true, name: true } },
          gradeLevel: { select: { id: true, name: true } },
        },
      }),
      this.prisma.transferRequest.findMany({
        where: {
          ...yearScope,
          academicYear: { schoolId },
          status: { in: [TransferStatus.REQUESTED, TransferStatus.APPROVED] },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          status: true,
          createdAt: true,
          student: { select: { studentId: true, user: { select: { firstName: true, lastName: true } } } },
          fromClass: { select: { name: true } },
          toClass: { select: { name: true } },
        },
      }),
      this.prisma.withdrawalRequest.findMany({
        where: {
          ...yearScope,
          academicYear: { schoolId },
          status: { in: [WithdrawalStatus.REQUESTED, WithdrawalStatus.APPROVED] },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          status: true,
          createdAt: true,
          effectiveDate: true,
          student: { select: { studentId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      }),
    ]);

    const gradeLevelIds = enrollmentByGrade
      .map((row) => row.gradeLevelId)
      .filter((id): id is string => id !== null);
    const classIds = enrollmentByClass
      .map((row) => row.classId)
      .filter((id): id is string => id !== null);
    const gradeLevelsPromise: Promise<Array<{ id: string; name: string }>> = gradeLevelIds.length
      ? this.prisma.gradeLevel.findMany({
            where: { id: { in: gradeLevelIds }, schoolId },
            select: { id: true, name: true },
          })
      : Promise.resolve([]);
    const classesPromise: Promise<Array<{
      id: string;
      name: string;
      gradeLevel: { name: string };
    }>> = classIds.length
      ? this.prisma.class.findMany({
            where: { id: { in: classIds }, gradeLevel: { schoolId } },
            select: { id: true, name: true, gradeLevel: { select: { name: true } } },
          })
      : Promise.resolve([]);
    const [gradeLevels, classes] = await Promise.all([gradeLevelsPromise, classesPromise]);
    const statusCounts = Object.fromEntries(
      admissionsByStatus.map((row) => [row.status, row._count._all]),
    ) as Record<string, number>;
    const totalAdmissions = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

    return {
      school: context.school,
      academicYear,
      admissions: {
        total: totalAdmissions,
        byStatus: statusCounts,
        awaitingReview: (statusCounts[AdmissionStatus.SUBMITTED] ?? 0) +
          (statusCounts[AdmissionStatus.UNDER_REVIEW] ?? 0) +
          (statusCounts[AdmissionStatus.CORRECTION_REQUESTED] ?? 0),
        recent: recentAdmissions,
      },
      enrollment: {
        activeStudents: activeEnrollment,
        byGrade: enrollmentByGrade.map((row) => ({
          gradeLevelId: row.gradeLevelId,
          gradeLevelName: gradeLevels.find((grade) => grade.id === row.gradeLevelId)?.name ?? 'Unassigned',
          count: row._count._all,
        })),
        byClass: enrollmentByClass.map((row) => ({
          classId: row.classId,
          className: classes.find((item) => item.id === row.classId)?.name ?? 'Unassigned',
          gradeLevelName: classes.find((item) => item.id === row.classId)?.gradeLevel.name ?? null,
          count: row._count._all,
        })),
        recent: recentEnrollments,
      },
      transfers: transferRequests,
      withdrawals: withdrawalRequests,
      pendingRequests: transferRequests.filter((request) => request.status === TransferStatus.REQUESTED).length +
        withdrawalRequests.filter((request) => request.status === WithdrawalStatus.REQUESTED).length,
      checkedAt: new Date().toISOString(),
    };
  }

  async getPrincipalDashboard(userId: string) {
    const principal = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        schoolId: true,
        school: { select: { id: true, name: true } },
      },
    });

    if (principal?.role !== UserRole.PRINCIPAL || !principal.schoolId || !principal.school) {
      throw new ForbiddenException('Principal account is not assigned to a school');
    }

    const schoolId = principal.schoolId;
    const academicYear = await this.prisma.academicYear.findFirst({
      where: {
        schoolId,
        OR: [{ isCurrent: true }, { status: AcademicYearStatus.ACTIVE }],
      },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, name: true, status: true },
    });
    const activeSemester = academicYear
      ? await this.prisma.semester.findFirst({
          where: { academicYearId: academicYear.id, status: SemesterStatus.ACTIVE },
          orderBy: { startDate: 'desc' },
          select: { id: true, name: true, status: true },
        })
      : null;
    const reportingSemester =
      activeSemester ??
      (academicYear
        ? await this.prisma.semester.findFirst({
            where: { academicYearId: academicYear.id, status: SemesterStatus.CLOSED },
            orderBy: { endDate: 'desc' },
            select: { id: true, name: true, status: true },
          })
        : null);

    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const activeStudentWhere: Prisma.StudentWhereInput = {
      status: UserStatus.ACTIVE,
      user: { schoolId, status: UserStatus.ACTIVE },
    };
    const studentAttendanceWhere: Prisma.AttendanceWhereInput = {
      date: today,
      class: {
        gradeLevel: { schoolId },
        ...(academicYear ? { academicYearId: academicYear.id } : {}),
      },
    };
    const admissionWhere: Prisma.AdmissionApplicationWhereInput = {
      gradeLevel: { schoolId },
      ...(academicYear ? { academicYearId: academicYear.id } : {}),
    };
    const academicYearWhere = academicYear
      ? { academicYearId: academicYear.id }
      : {};
    const approvedResultStatuses = [ResultStatus.APPROVED, ResultStatus.PUBLISHED];
    const resultScope = academicYear
      ? { academicYearId: academicYear.id, gradeLevel: { schoolId } }
      : null;
    const semesterPerformancePromise =
      resultScope && reportingSemester
        ? this.prisma.semesterResult.aggregate({
            where: {
              ...resultScope,
              semesterId: reportingSemester.id,
              status: { in: approvedResultStatuses },
            },
            _avg: { overallScore: true },
            _count: { _all: true },
          })
        : Promise.resolve(null);
    const annualPerformancePromise = resultScope
      ? this.prisma.annualResult.aggregate({
          where: { ...resultScope, status: { in: approvedResultStatuses } },
          _avg: { overallScore: true },
          _count: { _all: true },
        })
      : Promise.resolve(null);
    const supportWhere = resultScope
      ? { ...resultScope, status: { in: approvedResultStatuses }, passFailStatus: 'FAIL' }
      : null;

    const [
      activeStudents,
      activeTeachers,
      activeUsers,
      activeEmployees,
      classCount,
      gradeCounts,
      studentAttendanceByStatus,
      staffAttendanceByStatus,
      semesterPerformance,
      annualPerformance,
      semesterSupport,
      annualSupport,
      admissionCounts,
      pendingAdmissions,
      pendingSemesterResults,
      pendingAnnualResults,
      pendingPromotions,
      pendingTransfers,
      pendingWithdrawals,
      pendingRefunds,
      pendingAttendanceCorrections,
      pendingLeaveRequests,
      pendingTeacherAssignments,
      recentActivity,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.student.count({ where: activeStudentWhere }),
      this.prisma.teacher.count({
        where: {
          employmentStatus: EmployeeStatus.ACTIVE,
          user: { schoolId, status: UserStatus.ACTIVE },
        },
      }),
      this.prisma.user.count({ where: { schoolId, status: UserStatus.ACTIVE } }),
      this.prisma.employee.count({ where: { schoolId, status: EmployeeStatus.ACTIVE } }),
      academicYear
        ? this.prisma.class.count({
            where: { academicYearId: academicYear.id, gradeLevel: { schoolId } },
          })
        : Promise.resolve(0),
      this.prisma.student.groupBy({
        by: ['gradeLevelId'],
        where: {
          ...activeStudentWhere,
          gradeLevelId: { not: null },
          gradeLevel: { schoolId },
        },
        _count: { _all: true },
      }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: studentAttendanceWhere,
        _count: { _all: true },
      }),
      this.prisma.staffAttendance.groupBy({
        by: ['status'],
        where: { schoolId, date: today },
        _count: { _all: true },
      }),
      semesterPerformancePromise,
      annualPerformancePromise,
      supportWhere
        ? this.prisma.semesterResult.groupBy({
            by: ['studentId'],
            where: { ...supportWhere, ...(reportingSemester ? { semesterId: reportingSemester.id } : {}) },
          })
        : Promise.resolve([]),
      supportWhere
        ? this.prisma.annualResult.groupBy({ by: ['studentId'], where: supportWhere })
        : Promise.resolve([]),
      this.prisma.admissionApplication.groupBy({
        by: ['status'],
        where: admissionWhere,
        _count: { _all: true },
      }),
      this.prisma.admissionApplication.count({
        where: {
          ...admissionWhere,
          status: { in: [AdmissionStatus.SUBMITTED, AdmissionStatus.UNDER_REVIEW] },
        },
      }),
      this.prisma.semesterResult.count({
        where: {
          ...academicYearWhere,
          gradeLevel: { schoolId },
          status: ResultStatus.UNDER_REVIEW,
        },
      }),
      this.prisma.annualResult.count({
        where: {
          ...academicYearWhere,
          gradeLevel: { schoolId },
          status: ResultStatus.UNDER_REVIEW,
        },
      }),
      this.prisma.promotionRecord.count({
        where: {
          ...academicYearWhere,
          academicYear: { schoolId },
          status: { in: [PromotionStatus.PROPOSED, PromotionStatus.UNDER_REVIEW] },
        },
      }),
      this.prisma.transferRequest.count({
        where: {
          ...academicYearWhere,
          academicYear: { schoolId },
          status: TransferStatus.REQUESTED,
        },
      }),
      this.prisma.withdrawalRequest.count({
        where: {
          ...academicYearWhere,
          academicYear: { schoolId },
          status: WithdrawalStatus.REQUESTED,
        },
      }),
      this.prisma.refund.count({
        where: {
          status: RefundStatus.REQUESTED,
          student: { user: { schoolId } },
        },
      }),
      this.prisma.attendanceCorrection.count({
        where: {
          status: CorrectionStatus.PENDING,
          OR: [
            { schoolId },
            { schoolId: null, class: { gradeLevel: { schoolId } } },
          ],
        },
      }),
      this.prisma.leaveRequest.count({ where: { schoolId, status: LeaveStatus.PENDING } }),
      this.prisma.teacherAssignment.count({
        where: {
          ...academicYearWhere,
          academicYear: { schoolId },
          teacher: { user: { schoolId } },
          status: AssignmentWorkflowStatus.PROPOSED,
        },
      }),
      this.prisma.auditLog.findMany({
        where: { user: { schoolId } },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          action: true,
          entity: true,
          createdAt: true,
          user: { select: { firstName: true, lastName: true, role: true } },
        },
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    const gradeLevelIds = gradeCounts
      .map((item) => item.gradeLevelId)
      .filter((id): id is string => id !== null);
    const gradeLevels = gradeLevelIds.length
      ? await this.prisma.gradeLevel.findMany({
          where: { id: { in: gradeLevelIds }, schoolId },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        })
      : [];
    const gradeLevelNames = new Map(gradeLevels.map((gradeLevel) => [gradeLevel.id, gradeLevel.name]));

    const [billed, collected, openInvoices, openInvoicePayments, overdueInvoices, overduePayments] =
      await Promise.all([
        this.prisma.invoice.aggregate({
          where: {
            ...(academicYear ? { academicYearId: academicYear.id } : {}),
            student: {
              OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
            },
            status: { not: InvoiceStatus.CANCELLED },
          },
          _sum: { totalAmount: true },
        }),
        this.prisma.payment.aggregate({
          where: {
            invoice: {
              ...(academicYear ? { academicYearId: academicYear.id } : {}),
              student: {
                OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
              },
              status: { not: InvoiceStatus.CANCELLED },
            },
          },
          _sum: { amount: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            ...(academicYear ? { academicYearId: academicYear.id } : {}),
            student: {
              OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
            },
            status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
          },
          _sum: { totalAmount: true },
        }),
        this.prisma.payment.aggregate({
          where: {
            invoice: {
              ...(academicYear ? { academicYearId: academicYear.id } : {}),
              student: {
                OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
              },
              status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
            },
          },
          _sum: { amount: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            ...(academicYear ? { academicYearId: academicYear.id } : {}),
            student: {
              OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
            },
            status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
            dueDate: { lt: now },
          },
          _sum: { totalAmount: true },
        }),
        this.prisma.payment.aggregate({
          where: {
            invoice: {
              ...(academicYear ? { academicYearId: academicYear.id } : {}),
              student: {
                OR: [{ user: { schoolId } }, { class: { gradeLevel: { schoolId } } }],
              },
              status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
              dueDate: { lt: now },
            },
          },
          _sum: { amount: true },
        }),
      ]);

    const studentAttendance = Object.fromEntries(
      studentAttendanceByStatus.map((row) => [row.status, row._count._all]),
    );
    const staffAttendance = Object.fromEntries(
      staffAttendanceByStatus.map((row) => [row.status, row._count._all]),
    );
    const admissionsByStatus = admissionCounts.map((row) => ({
      status: row.status,
      count: row._count._all,
    }));
    const pendingApprovals = {
      admissions: pendingAdmissions,
      semesterResults: pendingSemesterResults,
      annualResults: pendingAnnualResults,
      promotions: pendingPromotions,
      transfers: pendingTransfers,
      withdrawals: pendingWithdrawals,
      refunds: pendingRefunds,
      attendanceCorrections: pendingAttendanceCorrections,
      leaveRequests: pendingLeaveRequests,
      teacherAssignments: pendingTeacherAssignments,
    };
    const atRiskStudentIds = new Set([
      ...semesterSupport.map((result) => result.studentId),
      ...annualSupport.map((result) => result.studentId),
    ]);
    const openBalance = Math.max(
      0,
      (openInvoices._sum.totalAmount ?? 0) - (openInvoicePayments._sum.amount ?? 0),
    );
    const overdueBalance = Math.max(
      0,
      (overdueInvoices._sum.totalAmount ?? 0) - (overduePayments._sum.amount ?? 0),
    );

    return {
      school: principal.school,
      academicYear,
      semester: reportingSemester,
      counts: {
        activeStudents,
        activeTeachers,
        activeUsers,
        activeEmployees,
        classes: classCount,
      },
      studentsByGrade: gradeCounts
        .filter((item) => item.gradeLevelId !== null)
        .map((item) => ({
          gradeLevelId: item.gradeLevelId!,
          gradeLevelName: gradeLevelNames.get(item.gradeLevelId!) ?? 'Unknown grade',
          count: item._count._all,
        }))
        .sort((a, b) => a.gradeLevelName.localeCompare(b.gradeLevelName)),
      attendance: {
        student: {
          total: Object.values(studentAttendance).reduce((sum, count) => sum + Number(count), 0),
          present: studentAttendance[AttendanceStatus.PRESENT] ?? 0,
          absent: studentAttendance[AttendanceStatus.ABSENT] ?? 0,
          late: studentAttendance[AttendanceStatus.LATE] ?? 0,
          excused: studentAttendance[AttendanceStatus.EXCUSED] ?? 0,
        },
        staff: {
          recorded: Object.values(staffAttendance).reduce((sum, count) => sum + Number(count), 0),
          present: staffAttendance[AttendanceStatus.PRESENT] ?? 0,
          absent: staffAttendance[AttendanceStatus.ABSENT] ?? 0,
          late: staffAttendance[AttendanceStatus.LATE] ?? 0,
          excused: staffAttendance[AttendanceStatus.EXCUSED] ?? 0,
        },
      },
      academic: {
        semesterPerformance: {
          averageScore: semesterPerformance?._avg.overallScore ?? null,
          resultCount: semesterPerformance?._count._all ?? 0,
        },
        annualPerformance: {
          averageScore: annualPerformance?._avg.overallScore ?? null,
          resultCount: annualPerformance?._count._all ?? 0,
        },
        studentsRequiringSupport: atRiskStudentIds.size,
      },
      admissions: {
        total: admissionsByStatus.reduce((sum, item) => sum + item.count, 0),
        awaitingReview: pendingAdmissions,
        byStatus: admissionsByStatus,
      },
      finance: {
        totalBilled: billed._sum.totalAmount ?? 0,
        collected: collected._sum.amount ?? 0,
        outstanding: openBalance,
        overdue: overdueBalance,
      },
      pendingApprovals: {
        ...pendingApprovals,
        total: Object.values(pendingApprovals).reduce((sum, count) => sum + count, 0),
      },
      recentActivity: recentActivity.map((entry) => ({
        id: entry.id,
        action: entry.action,
        entity: entry.entity,
        createdAt: entry.createdAt,
        actor: entry.user
          ? {
              name: `${entry.user.firstName} ${entry.user.lastName}`.trim(),
              role: entry.user.role,
            }
          : null,
      })),
      unreadNotifications,
    };
  }

  async getDashboardOverview(params: { schoolId?: string; academicYearId?: string; userId?: string } = {}) {
    const { schoolId, academicYearId, userId } = params;

    const [
      studentCount,
      teacherCount,
      classCount,
      subjectCount,
      attendanceSummary,
      financeSummary,
      recentEnrollments,
      pendingInvoices,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.student.count({
        where: { status: UserStatus.ACTIVE, class: schoolId ? { gradeLevel: { schoolId } } : undefined },
      }),
      this.prisma.teacher.count({
        where: { user: { schoolId } },
      }),
      this.prisma.class.count({
        where: { gradeLevel: schoolId ? { schoolId } : undefined, academicYearId: academicYearId || undefined },
      }),
      this.prisma.subject.count({
        where: { gradeLevel: schoolId ? { schoolId } : undefined },
      }),
      this.getAttendanceSummary({ schoolId, academicYearId, dateFrom: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }),
      this.getFinanceDashboard({ schoolId, academicYearId }),
      this.prisma.student.findMany({
        where: {
          enrollmentDate: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          status: UserStatus.ACTIVE,
          class: schoolId ? { gradeLevel: { schoolId } } : undefined,
        },
        include: { user: { select: { firstName: true, lastName: true } }, class: { select: { name: true } } },
        orderBy: { enrollmentDate: 'desc' },
        take: 10,
      }),
      this.prisma.invoice.count({
        where: {
          status: { in: [InvoiceStatus.PENDING, InvoiceStatus.OVERDUE] },
          student: schoolId ? { class: { gradeLevel: { schoolId } } } : undefined,
        },
      }),
      this.prisma.notification.count({ where: { isRead: false, ...(userId ? { userId } : { user: { schoolId } }) } }),
    ]);

    return {
      counts: { students: studentCount, teachers: teacherCount, classes: classCount, subjects: subjectCount },
      attendance: { rate: attendanceSummary.attendanceRate, records: attendanceSummary.totalRecords },
      finance: {
        totalRevenue: financeSummary.totalRevenue,
        collectedAmount: financeSummary.collectedAmount,
        monthCollectedAmount: financeSummary.monthCollectedAmount,
        currency: financeSummary.currency,
        pendingAmount: financeSummary.pendingAmount,
        overdueAmount: financeSummary.overdueAmount,
        pendingInvoices,
      },
      recentEnrollments,
      unreadNotifications,
    };
  }

  async getDashboardTrends(params: { schoolId?: string; academicYearId?: string; days?: number } = {}) {
    const { schoolId, academicYearId, days = 30 } = params;
    const endDate = new Date();
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const schoolWhere = schoolId ? { schoolId } : {};

    // Helper to generate daily data points
    const generateDailySeries = async <T>(
      model: any,
      dateField: string,
      where: any = {},
      groupByDay = true
    ): Promise<Array<{ date: string; value: number }>> => {
      const results = await model.groupBy({
        by: [dateField],
        where: {
          ...where,
          [dateField]: { gte: startDate, lte: endDate },
        },
        _count: true,
        orderBy: { [dateField]: 'asc' },
      });

      const dataMap = new Map<string, number>();
      for (const r of results) {
        const date = new Date(r[dateField]).toISOString().split('T')[0];
        dataMap.set(date, (dataMap.get(date) || 0) + (r._count || 1));
      }

      const series: Array<{ date: string; value: number }> = [];
      const current = new Date(startDate);
      while (current <= endDate) {
        const dateStr = current.toISOString().split('T')[0];
        series.push({ date: dateStr, value: dataMap.get(dateStr) || 0 });
        current.setDate(current.getDate() + 1);
      }
      return series;
    };

    // Users trend (created users per day)
    const usersTrend = await generateDailySeries(this.prisma.user, 'createdAt', {
      ...schoolWhere,
      role: { notIn: ['SUPER_ADMIN'] },
    });

    // Students trend (enrolled students per day)
    const studentsTrend = await generateDailySeries(this.prisma.student, 'enrollmentDate', {
      ...schoolWhere,
      status: 'ACTIVE',
      class: academicYearId ? { gradeLevel: { academicYearId } } : undefined,
    });

    // Teachers trend (created teachers per day)
    const teachersTrend = await generateDailySeries(this.prisma.teacher, 'createdAt', {
      ...schoolWhere,
      user: { schoolId: schoolId || undefined },
    });

    // Revenue trend (paid invoices per day)
    const payments = await this.prisma.payment.groupBy({
      by: ['paidAt'],
      where: {
        ...schoolWhere,
        paidAt: { gte: startDate, lte: endDate },
        invoice: { status: { in: ['PAID', 'PARTIAL'] } },
      },
      _sum: { amount: true },
      orderBy: { paidAt: 'asc' },
    });

    const revenueMap = new Map<string, number>();
    for (const p of payments) {
      const date = new Date(p.paidAt).toISOString().split('T')[0];
      revenueMap.set(date, (revenueMap.get(date) || 0) + (p._sum?.amount ?? 0));
    }

    const revenueTrend: Array<{ date: string; value: number }> = [];
    let current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = current.toISOString().split('T')[0];
      revenueTrend.push({ date: dateStr, value: revenueMap.get(dateStr) || 0 });
      current.setDate(current.getDate() + 1);
    }

    // Attendance trend
    const attendanceRecords = await this.prisma.attendance.groupBy({
      by: ['date'],
      where: {
        ...schoolWhere,
        date: { gte: startDate, lte: endDate },
        session: academicYearId ? { classSubject: { class: { academicYearId } } } : undefined,
      },
      _count: true,
      orderBy: { date: 'asc' },
    });

    const attendanceMap = new Map<string, number>();
    for (const a of attendanceRecords) {
      const date = new Date(a.date).toISOString().split('T')[0];
      attendanceMap.set(date, (attendanceMap.get(date) || 0) + (Number(a._count) || 0));
    }

    const attendanceTrend: Array<{ date: string; value: number }> = [];
    current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = current.toISOString().split('T')[0];
      attendanceTrend.push({ date: dateStr, value: attendanceMap.get(dateStr) || 0 });
      current.setDate(current.getDate() + 1);
    }

    // Pending invoices trend
    const pendingInvoices = await this.prisma.invoice.groupBy({
      by: ['createdAt'],
      where: {
        ...schoolWhere,
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['PENDING', 'OVERDUE'] },
        student: academicYearId ? { class: { academicYearId } } : undefined,
      },
      _count: true,
      orderBy: { createdAt: 'asc' },
    });

    const pendingMap = new Map<string, number>();
    for (const p of pendingInvoices) {
      const date = new Date(p.createdAt).toISOString().split('T')[0];
      pendingMap.set(date, (pendingMap.get(date) || 0) + (Number(p._count) || 0));
    }

    const pendingTrend: Array<{ date: string; value: number }> = [];
    current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = current.toISOString().split('T')[0];
      pendingTrend.push({ date: dateStr, value: pendingMap.get(dateStr) || 0 });
      current.setDate(current.getDate() + 1);
    }

    return {
      users: usersTrend,
      students: studentsTrend,
      teachers: teachersTrend,
      revenue: revenueTrend,
      attendance: attendanceTrend,
      pendingInvoices: pendingTrend,
    };
  }
}
