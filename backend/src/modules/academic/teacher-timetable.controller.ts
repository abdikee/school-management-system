import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TimetableStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateClassroomDto,
  CreatePeriodDto,
  CreateTimetableVersionDto,
  RejectAssignmentDto,
  UpdateClassroomDto,
  UpdatePeriodDto,
  UpsertSchoolDaysDto,
  WorkflowActionDto,
} from './dto/teacher-timetable.dto';
import { TeacherTimetableService } from './teacher-timetable.service';

@ApiTags('academic')
@Controller('academic')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class TeacherTimetableController {
  constructor(private readonly service: TeacherTimetableService) {}

  // ============================================
  // TEACHER ASSIGNMENT WORKFLOW & HISTORY
  // ============================================

  @Post('teacher-assignments/:id/propose')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Propose teacher assignment for approval' })
  async proposeAssignment(
    @Param('id') id: string,
    @Body() dto: WorkflowActionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.proposeAssignment(id, userId, dto.notes);
  }

  @Post('teacher-assignments/:id/approve')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve proposed teacher assignment' })
  async approveAssignment(
    @Param('id') id: string,
    @Body() dto: WorkflowActionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.approveAssignment(id, userId, dto.notes);
  }

  @Post('teacher-assignments/:id/reject')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject teacher assignment with reason' })
  async rejectAssignment(
    @Param('id') id: string,
    @Body() dto: RejectAssignmentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.rejectAssignment(id, userId, dto.reason);
  }

  @Post('teacher-assignments/:id/publish')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish approved teacher assignment and notify teacher' })
  async publishAssignment(
    @Param('id') id: string,
    @Body() dto: WorkflowActionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.publishAssignment(id, userId, dto.notes);
  }

  @Get('teacher-assignments/:id/history')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
  )
  @ApiOperation({ summary: 'Get teacher assignment workflow history' })
  async getAssignmentHistory(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.getAssignmentHistory(id, user);
  }

  // ============================================
  // SCHOOL DAYS CONFIGURATION
  // ============================================

  @Get('schools/:schoolId/school-days')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get configured school days' })
  async getSchoolDays(@Param('schoolId') schoolId: string) {
    return this.service.getSchoolDays(schoolId);
  }

  @Put('schools/:schoolId/school-days')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Configure school days' })
  async upsertSchoolDays(
    @Param('schoolId') schoolId: string,
    @Body() dto: UpsertSchoolDaysDto,
  ) {
    return this.service.upsertSchoolDays(schoolId, dto.days);
  }

  // ============================================
  // PERIODS & BREAKS CONFIGURATION
  // ============================================

  @Post('schools/:schoolId/periods')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a timetable period or break' })
  async createPeriod(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreatePeriodDto,
  ) {
    return this.service.createPeriod(schoolId, dto);
  }

  @Get('schools/:schoolId/periods')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get configured periods and breaks' })
  async getPeriods(@Param('schoolId') schoolId: string) {
    return this.service.getPeriods(schoolId);
  }

  @Put('periods/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update timetable period or break' })
  async updatePeriod(@Param('id') id: string, @Body() dto: UpdatePeriodDto) {
    return this.service.updatePeriod(id, dto);
  }

  @Delete('periods/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete timetable period or break' })
  async deletePeriod(@Param('id') id: string) {
    return this.service.deletePeriod(id);
  }

  // ============================================
  // CLASSROOMS CONFIGURATION
  // ============================================

  @Post('schools/:schoolId/classrooms')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create classroom' })
  async createClassroom(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateClassroomDto,
  ) {
    return this.service.createClassroom(schoolId, dto);
  }

  @Get('schools/:schoolId/classrooms')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
  )
  @ApiOperation({ summary: 'Get classrooms for school' })
  async getClassrooms(@Param('schoolId') schoolId: string) {
    return this.service.getClassrooms(schoolId);
  }

  @Put('classrooms/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update classroom' })
  async updateClassroom(
    @Param('id') id: string,
    @Body() dto: UpdateClassroomDto,
  ) {
    return this.service.updateClassroom(id, dto);
  }

  @Delete('classrooms/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete classroom' })
  async deleteClassroom(@Param('id') id: string) {
    return this.service.deleteClassroom(id);
  }

  // ============================================
  // TIMETABLE VERSIONS & PUBLICATION
  // ============================================

  @Post('timetables')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new draft timetable version' })
  async createTimetable(@Body() dto: CreateTimetableVersionDto) {
    return this.service.createTimetable(dto);
  }

  @Get('timetables')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get timetable versions' })
  @ApiQuery({ name: 'schoolId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'semesterId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: TimetableStatus })
  async getTimetables(
    @CurrentUser() user: { id: string; role: UserRole },
    @Query('schoolId') schoolId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('semesterId') semesterId?: string,
    @Query('status') status?: TimetableStatus,
  ) {
    return this.service.getTimetables(
      { schoolId, academicYearId, semesterId, status },
      user,
    );
  }

  @Get('timetables/:id')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.ACADEMIC_DIRECTOR,
    UserRole.DEPARTMENT_HEAD,
    UserRole.TEACHER,
    UserRole.HOMEROOM_TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get timetable version by ID with entries' })
  async getTimetableById(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.getTimetableById(id, user);
  }

  @Post('timetables/:id/publish')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft timetable version and archive previous published version' })
  async publishTimetable(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.publishTimetable(id, userId);
  }
}
