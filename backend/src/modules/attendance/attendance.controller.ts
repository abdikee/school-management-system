import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, AttendanceStatus, AttendanceSessionStatus, CorrectionStatus, LeaveType } from '@prisma/client';
import { Prisma } from '@prisma/client';

import {
  RequestCorrectionDto,
  ReviewCorrectionDto,
  ReopenSessionDto,
  RecordStaffAttendanceDto,
  UpdateStaffAttendanceDto,
  CreateLeaveRequestDto,
  ReviewLeaveRequestDto,
  UpsertAttendanceSettingDto,
} from './dto/attendance.dto';

@ApiTags('attendance')
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  private async getActorTeacherId(userId: string, role: UserRole) {
    if (role !== UserRole.TEACHER && role !== UserRole.HOMEROOM_TEACHER) return undefined;
    const teacherId = await this.attendanceService.getTeacherIdFromUserId(userId);
    if (!teacherId) throw new NotFoundException('Teacher profile not found');
    return teacherId;
  }

  // ============================================
  // ATTENDANCE SESSION OPERATIONS
  // ============================================

  @Post('sessions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create attendance session' })
  async createAttendanceSession(@Body() data: {
    classId: string;
    subjectId?: string;
    date: string;
    startTime: string;
    endTime: string;
    teacherId: string;
    notes?: string;
  }, @CurrentUser('id') userId: string, @CurrentUser('role') role: UserRole) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.createAttendanceSession({
      ...data,
      teacherId: actorTeacherId ?? data.teacherId,
      date: new Date(data.date),
      startTime: new Date(data.startTime),
      endTime: new Date(data.endTime),
    }, role, actorTeacherId);
  }

  @Get('sessions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get attendance sessions with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'teacherId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: AttendanceSessionStatus })
  async getAttendanceSessions(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('classId') classId?: string,
    @Query('teacherId') teacherId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: AttendanceSessionStatus,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    const actorTeacherId = userId && role ? await this.getActorTeacherId(userId, role) : undefined;
    return this.attendanceService.getAttendanceSessions({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      classId,
      teacherId,
      subjectId,
      date: date ? new Date(date) : undefined,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      status,
    }, role, actorTeacherId);
  }

  @Get('sessions/my')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Get current teacher attendance sessions' })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: AttendanceSessionStatus })
  async getMyAttendanceSessions(
    @CurrentUser('id') teacherUserId: string,
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: AttendanceSessionStatus,
  ) {
    const teacherId = await this.attendanceService.getTeacherIdFromUserId(teacherUserId);
    if (!teacherId) throw new NotFoundException('Teacher profile not found');
    return this.attendanceService.getMyAttendanceSessions(teacherId, {
      date: date ? new Date(date) : undefined,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      status,
    });
  }

  @Get('sessions/today')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Get today attendance sessions for current teacher' })
  async getMyTodaysSessions(@CurrentUser('id') teacherUserId: string) {
    const teacherId = await this.attendanceService.getTeacherIdFromUserId(teacherUserId);
    if (!teacherId) throw new NotFoundException('Teacher profile not found');
    return this.attendanceService.getMyTodaysSessions(teacherId);
  }

  @Get('sessions/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get attendance session by ID with records' })
  async getAttendanceSessionById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.getAttendanceSessionById(id, role, actorTeacherId);
  }

  @Put('sessions/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Update attendance session' })
  async updateAttendanceSession(
    @Param('id') id: string,
    @Body() data: Prisma.AttendanceSessionUpdateInput,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.updateAttendanceSession(id, data, role, actorTeacherId);
  }

  @Put('sessions/:id/close')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close attendance session' })
  async closeAttendanceSession(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.closeAttendanceSession(id, role, actorTeacherId, userId);
  }

  @Put('sessions/:id/cancel')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel attendance session' })
  async cancelAttendanceSession(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.cancelAttendanceSession(id, role, actorTeacherId);
  }

  @Delete('sessions/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete attendance session' })
  async deleteAttendanceSession(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.deleteAttendanceSession(id, role, actorTeacherId);
  }

  // ============================================
  // ATTENDANCE RECORDING OPERATIONS
  // ============================================

  @Post('records')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record single attendance' })
  async recordAttendance(@Body() data: {
    studentId: string;
    classId: string;
    subjectId?: string;
    sessionId?: string;
    date: string;
    status: AttendanceStatus;
    checkInTime?: string;
    checkOutTime?: string;
    notes?: string;
    recordedById: string;
  }, @CurrentUser('id') userId: string, @CurrentUser('role') role: UserRole) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.recordAttendance({
      ...data,
      recordedById: userId,
      date: new Date(data.date),
      checkInTime: data.checkInTime ? new Date(data.checkInTime) : undefined,
      checkOutTime: data.checkOutTime ? new Date(data.checkOutTime) : undefined,
    }, role, actorTeacherId);
  }

  @Post('records/bulk')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Bulk record attendance for a class' })
  async bulkRecordAttendance(@Body() data: {
    classId: string;
    subjectId?: string;
    sessionId?: string;
    date: string;
    records: Array<{
      studentId: string;
      status: AttendanceStatus;
      checkInTime?: string;
      checkOutTime?: string;
      notes?: string;
    }>;
    recordedById: string;
  }, @CurrentUser('id') userId: string, @CurrentUser('role') role: UserRole) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.bulkRecordAttendance({
      ...data,
      recordedById: userId,
      date: new Date(data.date),
      records: data.records.map((r) => ({
        ...r,
        checkInTime: r.checkInTime ? new Date(r.checkInTime) : undefined,
        checkOutTime: r.checkOutTime ? new Date(r.checkOutTime) : undefined,
      })),
    }, role, actorTeacherId);
  }

  @Get('records')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get attendance records with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'sessionId', required: false, type: String })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: AttendanceStatus })
  async getAttendances(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('studentId') studentId?: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('sessionId') sessionId?: string,
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: AttendanceStatus,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    const actorTeacherId = userId && role ? await this.getActorTeacherId(userId, role) : undefined;
    return this.attendanceService.getAttendances({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      studentId,
      classId,
      subjectId,
      sessionId,
      date: date ? new Date(date) : undefined,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      status,
      actorRole: role,
      actorTeacherId,
    });
  }

  @Get('records/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get attendance record by ID' })
  async getAttendanceById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.getAttendanceById(id, role, userId, actorTeacherId);
  }

  @Put('records/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Update attendance record' })
  async updateAttendance(
    @Param('id') id: string,
    @Body() data: Prisma.AttendanceUpdateInput,
  ) {
    return this.attendanceService.updateAttendance(id, data);
  }

  @Delete('records/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete attendance record' })
  async deleteAttendance(@Param('id') id: string) {
    return this.attendanceService.deleteAttendance(id);
  }

  // ============================================
  // CLASS TODAY'S ATTENDANCE (for teachers)
  // ============================================

  @Get('classes/:classId/today')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get today attendance for a class' })
  async getTodaysAttendance(
    @Param('classId') classId: string,
    @Query('subjectId') subjectId?: string,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    const actorTeacherId = userId && role ? await this.getActorTeacherId(userId, role) : undefined;
    return this.attendanceService.getTodaysAttendance(classId, subjectId, role, actorTeacherId);
  }

  // ============================================
  // REPORTS & ANALYTICS
  // ============================================

  @Get('reports/class/:classId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get class attendance report' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  async getClassAttendanceReport(
    @Param('classId') classId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('subjectId') subjectId?: string,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    const actorTeacherId = userId && role ? await this.getActorTeacherId(userId, role) : undefined;
    return this.attendanceService.getClassAttendanceReport(classId, {
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      subjectId,
    }, role, actorTeacherId);
  }

  @Get('reports/student/:studentId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student attendance report' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  async getStudentAttendanceReport(
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.getStudentAttendanceReport(studentId, {
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      classId,
      subjectId,
    }, role, userId, actorTeacherId);
  }

  @Get('reports/stats')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get attendance statistics' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  async getAttendanceStats(
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('classId') classId?: string,
  ) {
    return this.attendanceService.getAttendanceStats(undefined, {
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      classId,
    });
  }

  @Get('reports/low-attendance')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get low attendance alerts' })
  @ApiQuery({ name: 'threshold', required: false, type: Number })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  async getLowAttendanceAlerts(
    @Query('threshold') threshold?: number,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('classId') classId?: string,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    const actorTeacherId = userId && role ? await this.getActorTeacherId(userId, role) : undefined;
    return this.attendanceService.getLowAttendanceAlerts({
      threshold,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      classId,
      actorRole: role,
      actorTeacherId,
    });
  }

  // ============================================
  // ATTENDANCE CORRECTION OPERATIONS
  // ============================================

  @Post('corrections')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request attendance correction' })
  async requestCorrection(
    @Body() dto: RequestCorrectionDto,
    @Query('attendanceId') attendanceId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const actorTeacherId = await this.getActorTeacherId(userId, role);
    return this.attendanceService.requestCorrection({
      attendanceId,
      requestedStatus: dto.requestedStatus,
      reason: dto.reason,
      requestedById: userId,
    }, role, actorTeacherId);
  }

  @Get('corrections')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR, UserRole.EXAM_COORDINATOR)
  @ApiOperation({ summary: 'Get attendance corrections with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: CorrectionStatus })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getCorrections(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('status') status?: CorrectionStatus,
    @Query('classId') classId?: string,
    @Query('studentId') studentId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.attendanceService.getCorrections({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      status,
      classId,
      studentId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });
  }

  @Put('corrections/:id/review')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Review (approve/reject) attendance correction' })
  async reviewCorrection(
    @Param('id') id: string,
    @Body() dto: ReviewCorrectionDto,
    @CurrentUser('id') userId: string,
    @Query('status') status: 'APPROVED' | 'REJECTED',
  ) {
    if (!['APPROVED', 'REJECTED'].includes(status)) {
      throw new BadRequestException('Status must be APPROVED or REJECTED');
    }
    return this.attendanceService.reviewCorrection(id, {
      status: status as CorrectionStatus,
      reviewedById: userId,
      reviewNotes: dto.reviewNotes,
    });
  }

  // ============================================
  // SESSION LOCK/REOPEN WORKFLOW
  // ============================================

  @Put('sessions/:id/lock')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lock closed attendance session' })
  async lockSession(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.attendanceService.lockSession(id, userId);
  }

  @Put('sessions/:id/reopen')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reopen locked attendance session' })
  async reopenSession(
    @Param('id') id: string,
    @Body() dto: ReopenSessionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.attendanceService.reopenSession(id, {
      reason: dto.reason,
      reopenedById: userId,
    });
  }

  // ============================================
  // STAFF ATTENDANCE OPERATIONS
  // ============================================

  @Post('staff')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record staff attendance' })
  async recordStaffAttendance(
    @Body() dto: RecordStaffAttendanceDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.attendanceService.recordStaffAttendance({
      ...dto,
      date: new Date(dto.date),
      checkIn: dto.checkIn ? new Date(dto.checkIn) : undefined,
      checkOut: dto.checkOut ? new Date(dto.checkOut) : undefined,
      recordedById: userId,
    });
  }

  @Get('staff')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get staff attendance records with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'employeeId', required: false, type: String })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: AttendanceStatus })
  async getStaffAttendances(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('employeeId') employeeId?: string,
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: AttendanceStatus,
  ) {
    return this.attendanceService.getStaffAttendances({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      employeeId,
      date: date ? new Date(date) : undefined,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      status,
    });
  }

  @Get('staff/employees')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get active employees available for staff attendance' })
  async getStaffEmployees() {
    return this.attendanceService.getStaffEmployees();
  }

  @Get('staff/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get staff attendance record by ID' })
  async getStaffAttendanceById(@Param('id') id: string) {
    return this.attendanceService.getStaffAttendanceById(id);
  }

  @Put('staff/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Update staff attendance record' })
  async updateStaffAttendance(
    @Param('id') id: string,
    @Body() dto: UpdateStaffAttendanceDto,
  ) {
    return this.attendanceService.updateStaffAttendance(id, {
      ...dto,
      checkIn: dto.checkIn ? new Date(dto.checkIn) : undefined,
      checkOut: dto.checkOut ? new Date(dto.checkOut) : undefined,
    });
  }

  @Delete('staff/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete staff attendance record' })
  async deleteStaffAttendance(@Param('id') id: string) {
    return this.attendanceService.deleteStaffAttendance(id);
  }

  // ============================================
  // LEAVE REQUEST OPERATIONS
  // ============================================

  @Post('leave')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.ACCOUNTANT, UserRole.CASHIER, UserRole.LIBRARIAN, UserRole.GUIDANCE_COUNSELOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create leave request' })
  async createLeaveRequest(
    @Body() dto: CreateLeaveRequestDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    const selfServiceRoles: UserRole[] = [
      UserRole.TEACHER,
      UserRole.HOMEROOM_TEACHER,
      UserRole.ACCOUNTANT,
      UserRole.CASHIER,
      UserRole.LIBRARIAN,
      UserRole.GUIDANCE_COUNSELOR,
    ];
    let employeeId = dto.employeeId;
    if (selfServiceRoles.includes(role)) {
      const ownEmployeeId = await this.attendanceService.getEmployeeIdFromUserId(userId);
      if (!ownEmployeeId) throw new NotFoundException('Employee profile not found');
      if (employeeId && employeeId !== ownEmployeeId) {
        throw new BadRequestException('You can only submit leave requests for yourself');
      }
      employeeId = ownEmployeeId;
    }
    if (!employeeId) throw new BadRequestException('Employee ID is required');
    return this.attendanceService.createLeaveRequest({
      employeeId,
      type: dto.type,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      reason: dto.reason,
    });
  }

  @Get('leave')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get leave requests with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'employeeId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, enum: LeaveType })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  async getLeaveRequests(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('employeeId') employeeId?: string,
    @Query('status') status?: string,
    @Query('type') type?: LeaveType,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.attendanceService.getLeaveRequests({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      employeeId,
      status,
      type,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    });
  }

  @Get('leave/my')
  @Roles(UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.ACCOUNTANT, UserRole.CASHIER, UserRole.LIBRARIAN, UserRole.GUIDANCE_COUNSELOR, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get my leave requests' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  async getMyLeaveRequests(
    @CurrentUser('id') userId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('status') status?: string,
  ) {
    const employeeId = await this.attendanceService.getEmployeeIdFromUserId(userId);
    if (!employeeId) throw new NotFoundException('Employee profile not found');
    return this.attendanceService.getLeaveRequests({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      employeeId,
      status,
    });
  }

  @Get('leave/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Get leave request by ID' })
  async getLeaveRequestById(@Param('id') id: string) {
    return this.attendanceService.getLeaveRequestById(id);
  }

  @Put('leave/:id/review')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.HR_OFFICER)
  @ApiOperation({ summary: 'Review (approve/reject) leave request' })
  async reviewLeaveRequest(
    @Param('id') id: string,
    @Body() dto: ReviewLeaveRequestDto,
    @CurrentUser('id') userId: string,
    @Query('status') status: 'APPROVED' | 'REJECTED',
  ) {
    if (!['APPROVED', 'REJECTED'].includes(status)) {
      throw new BadRequestException('Status must be APPROVED or REJECTED');
    }
    return this.attendanceService.reviewLeaveRequest(id, {
      status,
      reviewedById: userId,
      rejectionReason: dto.rejectionReason,
    });
  }

  // ============================================
  // ATTENDANCE SETTINGS
  // ============================================

  @Get('settings/:schoolId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get attendance settings for a school' })
  async getAttendanceSettings(@Param('schoolId') schoolId: string) {
    return this.attendanceService.getAttendanceSettings(schoolId);
  }

  @Put('settings/:schoolId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Update attendance settings for a school' })
  async updateAttendanceSettings(
    @Param('schoolId') schoolId: string,
    @Body() dto: UpsertAttendanceSettingDto,
  ) {
    return this.attendanceService.updateAttendanceSettings(schoolId, dto);
  }
}