import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { UserRole, ExaminationStatus, ExaminationType, ExamScheduleStatus, MarkEntryStatus, MarkStatus } from '@prisma/client';
import { ExaminationService } from './examination.service';

@ApiTags('Examinations')
@ApiBearerAuth()
@Controller('examinations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExaminationController {
  constructor(private readonly examinationService: ExaminationService) {}

  // ============================================
  // EXAMINATION CRUD
  // ============================================

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create examination' })
  async createExamination(
    @Body() data: {
      name: string;
      code: string;
      type: ExaminationType;
      academicYearId: string;
      semesterId: string;
      gradeLevelId?: string;
      streamId?: string;
      startDate: string;
      endDate: string;
      description?: string;
      instructions?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.createExamination({
      ...data,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      createdById: userId,
    });
  }

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get examinations with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'semesterId', required: false, type: String })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  @ApiQuery({ name: 'streamId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED'] })
  @ApiQuery({ name: 'type', required: false, enum: ['MIDTERM', 'FINAL', 'PRACTICAL', 'MAKEUP', 'EXTERNAL'] })
  async getExaminations(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('academicYearId') academicYearId?: string,
    @Query('semesterId') semesterId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('streamId') streamId?: string,
    @Query('status') status?: ExaminationStatus,
    @Query('type') type?: ExaminationType,
  ) {
    return this.examinationService.getExaminations({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      academicYearId,
      semesterId,
      gradeLevelId,
      streamId,
      status,
      type,
    });
  }

  @Get('statistics/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get examination statistics' })
  async getExaminationStatistics(@Param('id') id: string) {
    return this.examinationService.getExaminationStatistics(id);
  }

  @Get(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get examination by ID' })
  async getExaminationById(@Param('id') id: string) {
    return this.examinationService.getExaminationById(id);
  }

  @Put(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Update examination' })
  async updateExamination(
    @Param('id') id: string,
    @Body() data: {
      name?: string;
      code?: string;
      type?: ExaminationType;
      gradeLevelId?: string;
      streamId?: string;
      startDate?: string;
      endDate?: string;
      description?: string;
      instructions?: string;
      status?: ExaminationStatus;
    },
  ) {
    return this.examinationService.updateExamination(id, {
      ...data,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
    });
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete examination' })
  async deleteExamination(@Param('id') id: string) {
    return this.examinationService.deleteExamination(id);
  }

  // ============================================
  // EXAMINATION STATUS TRANSITIONS
  // ============================================

  @Patch(':id/schedule')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Schedule examination (DRAFT -> SCHEDULED)' })
  async scheduleExamination(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.scheduleExamination(id, userId);
  }

  @Patch(':id/start')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Start examination (SCHEDULED -> IN_PROGRESS)' })
  async startExamination(@Param('id') id: string) {
    return this.examinationService.startExamination(id);
  }

  @Patch(':id/complete')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Complete examination (IN_PROGRESS -> COMPLETED)' })
  async completeExamination(@Param('id') id: string) {
    return this.examinationService.completeExamination(id);
  }

  @Patch(':id/cancel')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Cancel examination' })
  async cancelExamination(
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    return this.examinationService.cancelExamination(id, reason);
  }

  @Patch(':id/archive')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Archive examination' })
  async archiveExamination(@Param('id') id: string) {
    return this.examinationService.archiveExamination(id);
  }

  // ============================================
  // EXAM SCHEDULE CRUD
  // ============================================

  @Post(':examinationId/schedules')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create exam schedule' })
  async createExamSchedule(
    @Param('examinationId') examinationId: string,
    @Body() data: {
      classSubjectId: string;
      subjectId: string;
      date: string;
      startTime: string;
      endTime: string;
      room?: string;
      invigilatorId?: string;
      maxMark: number;
      weight?: number;
      instructions?: string;
    },
  ) {
    return this.examinationService.createExamSchedule({
      examinationId,
      ...data,
      date: new Date(data.date),
      startTime: new Date(data.startTime),
      endTime: new Date(data.endTime),
    });
  }

  @Get(':examinationId/schedules')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get exam schedules with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'classSubjectId', required: false, type: String })
  @ApiQuery({ name: 'subjectId', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED'] })
  async getExamSchedules(
    @Param('examinationId') examinationId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('classSubjectId') classSubjectId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: ExamScheduleStatus,
  ) {
    return this.examinationService.getExamSchedules({
      examinationId,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      classSubjectId,
      subjectId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      status,
    });
  }

  @Get('schedules/statistics/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get exam schedule statistics' })
  async getExamScheduleStatistics(@Param('id') id: string) {
    return this.examinationService.getExamScheduleStatistics(id);
  }

  @Get('schedules/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get exam schedule by ID' })
  async getExamScheduleById(@Param('id') id: string) {
    return this.examinationService.getExamScheduleById(id);
  }

  @Put('schedules/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @ApiOperation({ summary: 'Update exam schedule' })
  async updateExamSchedule(
    @Param('id') id: string,
    @Body() data: {
      classSubjectId?: string;
      subjectId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      room?: string;
      invigilatorId?: string;
      maxMark?: number;
      weight?: number;
      instructions?: string;
      status?: ExamScheduleStatus;
    },
  ) {
    return this.examinationService.updateExamSchedule(id, {
      ...data,
      date: data.date ? new Date(data.date) : undefined,
      startTime: data.startTime ? new Date(data.startTime) : undefined,
      endTime: data.endTime ? new Date(data.endTime) : undefined,
    });
  }

  @Patch('schedules/:id/publish')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish exam schedule' })
  async publishExamSchedule(@Param('id') id: string) {
    return this.examinationService.publishExamSchedule(id);
  }

  @Delete('schedules/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete exam schedule' })
  async deleteExamSchedule(@Param('id') id: string) {
    return this.examinationService.deleteExamSchedule(id);
  }

  // ============================================
  // EXAM ATTENDANCE
  // ============================================

  @Post(':examinationId/schedules/:scheduleId/attendance')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record single exam attendance' })
  async recordExamAttendance(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() data: {
      studentId: string;
      classId: string;
      status: MarkEntryStatus;
      checkInTime?: string;
      checkOutTime?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.recordExamAttendance({
      examinationId,
      scheduleId,
      ...data,
      checkInTime: data.checkInTime ? new Date(data.checkInTime) : undefined,
      checkOutTime: data.checkOutTime ? new Date(data.checkOutTime) : undefined,
      recordedById: userId,
    });
  }

  @Post(':examinationId/schedules/:scheduleId/attendance/bulk')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Bulk record exam attendance' })
  async bulkRecordExamAttendance(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() data: {
      attendances: Array<{
        studentId: string;
        classId: string;
        status: MarkEntryStatus;
        checkInTime?: string;
        checkOutTime?: string;
      }>;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.bulkRecordExamAttendance({
      examinationId,
      scheduleId,
      attendances: data.attendances.map((a) => ({
        ...a,
        checkInTime: a.checkInTime ? new Date(a.checkInTime) : undefined,
        checkOutTime: a.checkOutTime ? new Date(a.checkOutTime) : undefined,
      })),
      recordedById: userId,
    });
  }

  @Get(':examinationId/attendance')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get exam attendances with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'scheduleId', required: false, type: String })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['PRESENT', 'ABSENT', 'EXEMPT', 'INCOMPLETE'] })
  async getExamAttendances(
    @Param('examinationId') examinationId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('scheduleId') scheduleId?: string,
    @Query('studentId') studentId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: MarkEntryStatus,
  ) {
    return this.examinationService.getExamAttendances({
      examinationId,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      scheduleId,
      studentId,
      classId,
      status,
    });
  }

  // ============================================
  // MARK HISTORY
  // ============================================

  @Get(':examinationId/mark-history')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get mark change history' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'scheduleId', required: false, type: String })
  @ApiQuery({ name: 'changedById', required: false, type: String })
  async getMarkHistories(
    @Param('examinationId') examinationId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('studentId') studentId?: string,
    @Query('scheduleId') scheduleId?: string,
    @Query('changedById') changedById?: string,
  ) {
    return this.examinationService.getMarkHistories({
      examinationId,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      studentId,
      scheduleId,
      changedById,
    });
  }

  // ============================================
  // MARK ENTRY WORKFLOW
  // ============================================

  @Post(':examinationId/schedules/:scheduleId/marks')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Enter single mark' })
  async enterMark(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() data: {
      studentId: string;
      score?: number;
      status: MarkEntryStatus;
      feedback?: string;
      isDraft?: boolean;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.enterMark({
      examinationId,
      scheduleId,
      ...data,
      teacherId: userId,
    });
  }

  @Post(':examinationId/schedules/:scheduleId/marks/bulk')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Bulk enter marks' })
  async bulkEnterMarks(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() data: {
      marks: Array<{
        studentId: string;
        score?: number;
        status: MarkEntryStatus;
        feedback?: string;
        isDraft?: boolean;
      }>;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.bulkEnterMarks({
      examinationId,
      scheduleId,
      ...data,
      teacherId: userId,
    });
  }

  @Get(':examinationId/schedules/:scheduleId/marks')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get exam marks' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'SUBMITTED', 'RETURNED', 'APPROVED', 'PUBLISHED', 'CORRECTED'] })
  async getExamMarks(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('studentId') studentId?: string,
    @Query('status') status?: MarkStatus,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: UserRole,
  ) {
    return this.examinationService.getExamMarks({
      examinationId,
      scheduleId,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 50,
      studentId,
      status,
      requesterId: userId,
      requesterRole: role,
    });
  }

  @Get(':examinationId/mark-progress')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get mark entry progress for examination' })
  async getMarkEntryProgress(@Param('examinationId') examinationId: string) {
    return this.examinationService.getMarkEntryProgress(examinationId);
  }

  // ============================================
  // REVIEW AND APPROVAL WORKFLOW
  // ============================================

  @Post(':examinationId/schedules/:scheduleId/marks/submit')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit marks for review' })
  async submitMarksForReview(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.submitMarksForReview({
      examinationId,
      scheduleId,
      teacherId: userId,
    });
  }

  @Post(':examinationId/schedules/:scheduleId/marks/review')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Review marks (approve/return)' })
  async reviewMarks(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() data: {
      action: 'APPROVE' | 'RETURN';
      studentId?: string;
      reason?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.reviewMarks({
      examinationId,
      scheduleId,
      ...data,
      reviewerId: userId,
    });
  }

  @Patch(':examinationId/schedules/:scheduleId/marks/publish')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish approved examination marks' })
  async publishMarks(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.publishMarks({ examinationId, scheduleId, publisherId: userId });
  }

  @Get('reviewer-queue')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get reviewer queue (marks pending review)' })
  @ApiQuery({ name: 'examinationId', required: false, type: String })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'teacherId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['pending', 'reviewed'] })
  async getReviewerQueue(
    @Query('examinationId') examinationId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('teacherId') teacherId?: string,
    @Query('status') status?: 'pending' | 'reviewed',
  ) {
    return this.examinationService.getReviewerQueue({
      examinationId,
      teacherId,
      status,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 20,
    });
  }

  // ============================================
  // POST-PUBLICATION CORRECTION WORKFLOW
  // ============================================

  @Post(':examinationId/schedules/:scheduleId/marks/:studentId/correction')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request correction for published marks' })
  async requestMarkCorrection(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Param('studentId') studentId: string,
    @Body() data: {
      newScore: number;
      reason: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.requestMarkCorrection({
      examinationId,
      scheduleId,
      studentId,
      ...data,
      requestedById: userId,
    });
  }

  @Post(':examinationId/schedules/:scheduleId/marks/:studentId/correction/process')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @Permissions('examinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Process correction request (approve/reject)' })
  async processMarkCorrection(
    @Param('examinationId') examinationId: string,
    @Param('scheduleId') scheduleId: string,
    @Param('studentId') studentId: string,
    @Body() data: {
      action: 'APPROVE' | 'REJECT';
      newScore: number;
      reason?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.examinationService.processMarkCorrection({
      examinationId,
      scheduleId,
      studentId,
      ...data,
      processorId: userId,
    });
  }

  @Get(':examinationId/correction-history')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.EXAM_COORDINATOR, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get correction history for examination' })
  async getCorrectionHistory(@Param('examinationId') examinationId: string) {
    return this.examinationService.getCorrectionHistory(examinationId);
  }
}
