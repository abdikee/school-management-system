import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Param,
  UseGuards,
  Res,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';

import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, Term } from '@prisma/client';
import { StudentAccessService } from '../../common/policies/student-access.service';

@ApiTags('reports')
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ReportsController {
  constructor(
    private reportsService: ReportsService,
    private studentAccess: StudentAccessService,
  ) {}

  // ============================================
  // DASHBOARD OVERVIEW
  // ============================================

  @Get('dashboard')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get admin dashboard overview' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getDashboardOverview(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @CurrentUser('schoolId') userSchoolId: string | null,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const scopedSchoolId = role === UserRole.SUPER_ADMIN ? schoolId : userSchoolId;
    if (role !== UserRole.SUPER_ADMIN && schoolId && schoolId !== userSchoolId) {
      throw new ForbiddenException('You cannot view another school dashboard');
    }
    if (role !== UserRole.SUPER_ADMIN && !scopedSchoolId) {
      throw new ForbiddenException('Your account is not assigned to a school');
    }
    return this.reportsService.getDashboardOverview({ schoolId: scopedSchoolId ?? undefined, academicYearId, userId });
  }

  @Get('dashboard/trends')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get dashboard trend data for sparklines' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'days', required: false, type: Number, description: 'Number of days of trend data (default 30)' })
  async getDashboardTrends(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @CurrentUser('schoolId') userSchoolId: string | null,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('days') days?: number,
  ) {
    const scopedSchoolId = role === UserRole.SUPER_ADMIN ? schoolId : userSchoolId;
    if (role !== UserRole.SUPER_ADMIN && schoolId && schoolId !== userSchoolId) {
      throw new ForbiddenException('You cannot view another school dashboard');
    }
    if (role !== UserRole.SUPER_ADMIN && !scopedSchoolId) {
      throw new ForbiddenException('Your account is not assigned to a school');
    }
    return this.reportsService.getDashboardTrends({ schoolId: scopedSchoolId ?? undefined, academicYearId, days: days || 30 });
  }

  @Get('dashboard/principal')
  @Roles(UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get school-scoped principal dashboard metrics' })
  async getPrincipalDashboard(@CurrentUser('id') userId: string) {
    return this.reportsService.getPrincipalDashboard(userId);
  }

  @Get('dashboard/teacher')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Get teacher dashboard overview' })
  async getTeacherDashboard(@CurrentUser('id') userId: string) {
    return this.reportsService.getTeacherDashboard(userId);
  }

  @Get('dashboard/student')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student dashboard overview' })
  async getStudentDashboard(
    @CurrentUser('id') userId: string,
  ) {
    return this.reportsService.getStudentDashboard(userId);
  }

  @Get('dashboard/parent')
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: 'Get parent dashboard overview' })
  async getParentDashboard(
    @CurrentUser('id') userId: string,
  ) {
    return this.reportsService.getParentDashboard(userId);
  }

  @Get('dashboard/academic-director')
  @Roles(UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get school-scoped academic director dashboard metrics' })
  async getAcademicDirectorDashboard(@CurrentUser('id') userId: string) {
    return this.reportsService.getAcademicDirectorDashboard(userId);
  }

  @Get('dashboard/registrar')
  @Roles(UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get school-scoped registrar dashboard metrics' })
  async getRegistrarDashboard(@CurrentUser('id') userId: string) {
    return this.reportsService.getRegistrarDashboard(userId);
  }

  // ============================================
  // ATTENDANCE REPORTS
  // ============================================

  @Get('attendance/summary')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get attendance summary' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getAttendanceSummary(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('classId') classId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.reportsService.getAttendanceSummary({
      schoolId,
      academicYearId,
      classId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      teacherUserId: role === UserRole.TEACHER ? userId : undefined,
    });
  }

  @Get('attendance/student/:studentId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student attendance report' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getStudentAttendanceReport(
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('academicYearId') academicYearId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    await this.studentAccess.assertCanAccessStudent(userId, role, studentId);
    return this.reportsService.getStudentAttendanceReport({
      studentId,
      academicYearId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });
  }

  @Get('attendance/class/:classId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get class attendance report' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  async getClassAttendanceReport(
    @Param('classId') classId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.reportsService.getClassAttendanceReport({
      classId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      subjectId,
      teacherUserId: role === UserRole.TEACHER ? userId : undefined,
    });
  }

  @Get('attendance/trends')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get attendance trends over time' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'groupBy', required: false, enum: ['day', 'week', 'month'] })
  async getAttendanceTrends(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('classId') classId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('groupBy') groupBy: 'day' | 'week' | 'month' = 'month',
  ) {
    return this.reportsService.getAttendanceTrends({
      schoolId,
      academicYearId,
      classId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      groupBy,
      teacherUserId: role === UserRole.TEACHER ? userId : undefined,
    });
  }

  // ============================================
  // GRADES & ACADEMIC REPORTS
  // ============================================

  @Get('grades/summary')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get grade summary statistics' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'term', required: false, enum: Term })
  async getGradeSummary(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('term') term?: Term,
  ) {
    return this.reportsService.getGradeSummary({
      schoolId,
      academicYearId,
      classId,
      subjectId,
      term,
      teacherUserId: role === UserRole.TEACHER ? userId : undefined,
    });
  }

  @Get('grades/student/:studentId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student grade report' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'classSubjectId', required: false, type: String })
  @ApiQuery({ name: 'term', required: false, enum: Term })
  async getStudentGradeReport(
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('academicYearId') academicYearId?: string,
    @Query('classSubjectId') classSubjectId?: string,
    @Query('term') term?: Term,
  ) {
    await this.studentAccess.assertCanAccessStudent(userId, role, studentId);
    return this.reportsService.getStudentGradeReport({
      studentId,
      academicYearId,
      classSubjectId,
      term,
    });
  }

  @Get('grades/class/:classId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get class grade report' })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'term', required: false, enum: Term })
  async getClassGradeReport(
    @Param('classId') classId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('subjectId') subjectId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('term') term?: Term,
  ) {
    return this.reportsService.getClassGradeReport({
      classId,
      subjectId,
      academicYearId,
      term,
      teacherUserId: role === UserRole.TEACHER ? userId : undefined,
    });
  }

  // ============================================
  // FINANCE REPORTS
  // ============================================

  @Get('finance/dashboard')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.ACCOUNTANT, UserRole.CASHIER)
  @ApiOperation({ summary: 'Get finance dashboard' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getFinanceDashboard(
    @CurrentUser('role') role: UserRole,
    @CurrentUser('schoolId') userSchoolId: string | null,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    const scopedSchoolId = role === UserRole.SUPER_ADMIN ? schoolId : userSchoolId;
    if (role !== UserRole.SUPER_ADMIN && schoolId && schoolId !== userSchoolId) {
      throw new ForbiddenException('You cannot view another school financial dashboard');
    }
    if (role !== UserRole.SUPER_ADMIN && !scopedSchoolId) {
      throw new ForbiddenException('Your account is not assigned to a school');
    }
    return this.reportsService.getFinanceDashboard({
      schoolId: scopedSchoolId ?? undefined,
      academicYearId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });
  }

  @Get('finance/fee-collection')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get fee collection report' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'feeStructureId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getFeeCollectionReport(
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('feeStructureId') feeStructureId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.reportsService.getFeeCollectionReport({
      schoolId,
      academicYearId,
      feeStructureId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });
  }

  // ============================================
  // ENROLLMENT & DEMOGRAPHIC REPORTS
  // ============================================

  @Get('enrollment')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get enrollment report' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  async getEnrollmentReport(
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
  ) {
    return this.reportsService.getEnrollmentReport({
      schoolId,
      academicYearId,
      gradeLevelId,
    });
  }

  @Get('teachers/workload')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get teacher workload report' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getTeacherWorkloadReport(
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.reportsService.getTeacherWorkloadReport({
      schoolId,
      academicYearId,
    });
  }

  // ============================================
  // EXPORT FUNCTIONALITY
  // ============================================

  @Get('export/attendance')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Export attendance report as CSV' })
  @ApiQuery({ name: 'classId', required: true, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  async exportAttendance(
    @Res() res: Response,
    @Query('classId') classId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    if (!classId) {
      return res.status(HttpStatus.BAD_REQUEST).json({ message: 'classId is required' });
    }

    const report = await this.reportsService.getClassAttendanceReport({
      classId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      subjectId,
    });

    const csvData = report.studentSummaries.map((s) => ({
      'Student ID': s.student?.studentId,
      'Student Name': `${s.student?.user?.firstName} ${s.student?.user?.lastName}`,
      'Present': s.present,
      'Absent': s.absent,
      'Late': s.late,
      'Excused': s.excused,
      'Total': s.total,
      'Attendance Rate': `${s.attendanceRate}%`,
    }));

    const csv = await this.reportsService.exportReportToCSV(csvData, [
      'Student ID',
      'Student Name',
      'Present',
      'Absent',
      'Late',
      'Excused',
      'Total',
      'Attendance Rate',
    ]);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-report-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  }

  @Get('export/grades')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.EXAM_COORDINATOR, UserRole.REGISTRAR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Export grades report as CSV' })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'term', required: false, enum: Term })
  async exportGrades(
    @Res() res: Response,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('term') term?: Term,
  ) {
    if (!classId) {
      return res.status(HttpStatus.BAD_REQUEST).json({ message: 'classId is required' });
    }

    const report = await this.reportsService.getClassGradeReport({
      classId,
      subjectId,
      academicYearId,
      term,
    });

    const csvData = report.studentReports.map((s) => ({
      'Student ID': s.student?.studentId,
      'Student Name': `${s.student?.user?.firstName} ${s.student?.user?.lastName}`,
      'Grade Count': s.gradeCount,
      'Average': s.average,
    }));

    const csv = await this.reportsService.exportReportToCSV(csvData, [
      'Student ID',
      'Student Name',
      'Grade Count',
      'Average',
    ]);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="grades-report-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  }

  @Get('export/finance')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Export finance report as CSV' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'feeStructureId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async exportFinance(
    @Res() res: Response,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('feeStructureId') feeStructureId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    const report = await this.reportsService.getFeeCollectionReport({
      schoolId,
      academicYearId,
      feeStructureId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });

    const csvData = report.invoices.map((inv) => ({
      'Invoice Number': inv.invoice.invoiceNumber,
      'Student ID': inv.student.studentId,
      'Student Name': inv.student.name,
      'Class': inv.student.class,
      'Parent': inv.parent?.name,
      'Fee Structure': inv.feeStructure.name,
      'Frequency': inv.feeStructure.frequency,
      'Amount': inv.amount,
      'Paid': inv.paidAmount,
      'Outstanding': inv.outstanding,
      'Status': inv.invoice.status,
      'Due Date': inv.invoice.dueDate.toISOString().split('T')[0],
      'Last Payment': inv.lastPaymentDate?.toISOString().split('T')[0] || '',
    }));

    const csv = await this.reportsService.exportReportToCSV(csvData, [
      'Invoice Number',
      'Student ID',
      'Student Name',
      'Class',
      'Parent',
      'Fee Structure',
      'Frequency',
      'Amount',
      'Paid',
      'Outstanding',
      'Status',
      'Due Date',
      'Last Payment',
    ]);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="finance-report-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  }

  @Get('export/enrollment')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Export enrollment report as CSV' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  async exportEnrollment(
    @Res() res: Response,
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
  ) {
    const report = await this.reportsService.getEnrollmentReport({
      schoolId,
      academicYearId,
      gradeLevelId,
    });

    const csvData = report.byClass.map((c) => ({
      'Class': c.class?.name,
      'Grade Level': c.class?.gradeLevel?.name,
      'Student Count': c.count,
      'Capacity': c.capacity,
      'Utilization': `${c.utilization.toFixed(1)}%`,
    }));

    const csv = await this.reportsService.exportReportToCSV(csvData, [
      'Class',
      'Grade Level',
      'Student Count',
      'Capacity',
      'Utilization',
    ]);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="enrollment-report-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  }
}
