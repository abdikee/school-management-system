import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  BadRequestException,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { AcademicService } from './academic.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AcademicYearStatus, AssignmentWorkflowStatus, SemesterName, SemesterStatus, UserRole, Term, SubjectCategory, StreamType } from '@prisma/client';
import { Prisma } from '@prisma/client';

@ApiTags('academic')
@Controller('academic')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AcademicController {
  constructor(private academicService: AcademicService) {}

  // ============================================
  // SCHOOL OPERATIONS
  // ============================================

  @Post('schools')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create new school' })
  async createSchool(@Body() data: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
    academicYearStart: number;
    academicYearEnd: number;
    timezone?: string;
    currency?: string;
  }) {
    return this.academicService.createSchool(data);
  }

  @Get('schools')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get all schools' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getSchools(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
  ) {
    return this.academicService.getSchools({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      search,
    });
  }

  @Get('schools/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Get school by ID' })
  async getSchoolById(@Param('id') id: string) {
    return this.academicService.getSchoolById(id);
  }

  @Put('schools/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update school' })
  async updateSchool(@Param('id') id: string, @Body() data: Prisma.SchoolUpdateInput) {
    return this.academicService.updateSchool(id, data);
  }

  @Delete('schools/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete school' })
  async deleteSchool(@Param('id') id: string) {
    return this.academicService.deleteSchool(id);
  }

  // ============================================
  // MAINTENANCE MODE OPERATIONS
  // ============================================

  @Get('maintenance')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get maintenance mode status' })
  async getMaintenanceMode() {
    return this.academicService.getMaintenanceMode();
  }

  @Put('maintenance')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Enable or disable maintenance mode' })
  async setMaintenanceMode(@Body() data: { enabled: boolean; message?: string }) {
    if (typeof data.enabled !== 'boolean') {
      throw new BadRequestException('enabled must be a boolean');
    }
    return this.academicService.setMaintenanceMode(data.enabled, data.message);
  }

  // ============================================
  // ACADEMIC YEAR OPERATIONS
  // ============================================

  @Post('schools/:schoolId/academic-years')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create academic year' })
  async createAcademicYear(
    @Param('schoolId') schoolId: string,
    @Body() data: {
      name: string;
      startDate: string;
      endDate: string;
      isCurrent?: boolean;
      status?: AcademicYearStatus;
      semesters?: Array<{ name: SemesterName; startDate: string; endDate: string }>;
    },
  ) {
    return this.academicService.createAcademicYear({
      ...data,
      schoolId,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      semesters: data.semesters?.map((semester) => ({
        name: semester.name,
        startDate: new Date(semester.startDate),
        endDate: new Date(semester.endDate),
      })),
    });
  }

  @Get('schools/:schoolId/academic-years')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get academic years for a school' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getAcademicYears(
    @Param('schoolId') schoolId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.academicService.getAcademicYears(schoolId, {
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
    });
  }

  @Get('schools/:schoolId/academic-years/current')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get current academic year for a school' })
  async getCurrentAcademicYear(@Param('schoolId') schoolId: string) {
    return this.academicService.getCurrentAcademicYear(schoolId);
  }

  @Get('academic-years/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get academic year by ID' })
  async getAcademicYearById(@Param('id') id: string) {
    return this.academicService.getAcademicYearById(id);
  }

  @Put('academic-years/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update academic year' })
  async updateAcademicYear(@Param('id') id: string, @Body() data: Prisma.AcademicYearUpdateInput) {
    return this.academicService.updateAcademicYear(id, data);
  }

  @Delete('academic-years/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete academic year' })
  async deleteAcademicYear(@Param('id') id: string) {
    return this.academicService.deleteAcademicYear(id);
  }

  @Put('academic-years/:id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Change academic year lifecycle status' })
  async setAcademicYearStatus(
    @Param('id') id: string,
    @Body('status') status: AcademicYearStatus,
  ) {
    if (!Object.values(AcademicYearStatus).includes(status)) {
      throw new BadRequestException('A valid academic year status is required');
    }
    return this.academicService.setAcademicYearStatus(id, status);
  }

  @Get('academic-years/:academicYearId/semesters')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'List semesters for an academic year' })
  async getSemesters(@Param('academicYearId') academicYearId: string) {
    return this.academicService.getSemesters(academicYearId);
  }

  @Put('semesters/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update semester dates or status' })
  async updateSemester(
    @Param('id') id: string,
    @Body() data: { startDate?: string; endDate?: string; status?: SemesterStatus },
  ) {
    if (data.status && !Object.values(SemesterStatus).includes(data.status)) {
      throw new BadRequestException('A valid semester status is required');
    }
    return this.academicService.updateSemester(id, {
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
      status: data.status,
    });
  }

  @Post('academic-years/:academicYearId/grading-policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a versioned grading policy' })
  async createGradingPolicy(
    @Param('academicYearId') academicYearId: string,
    @Body() data: {
      gradeLevelId?: string;
      name: string;
      assessmentWeights: Prisma.InputJsonValue;
      gradingScale: Prisma.InputJsonValue;
      semesterWeights: Prisma.InputJsonValue;
    },
  ) {
    return this.academicService.createGradingPolicy({ ...data, academicYearId });
  }

  @Post('academic-years/:academicYearId/promotion-policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a versioned promotion policy' })
  async createPromotionPolicy(
    @Param('academicYearId') academicYearId: string,
    @Body() data: {
      gradeLevelId?: string;
      name: string;
      rules: Prisma.InputJsonValue;
    },
  ) {
    return this.academicService.createPromotionPolicy({ ...data, academicYearId });
  }

  // ============================================
  // GRADE LEVEL OPERATIONS
  // ============================================

  @Post('schools/:schoolId/grade-levels')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create grade level' })
  async createGradeLevel(
    @Param('schoolId') schoolId: string,
    @Body() data: { name: string; order: number },
  ) {
    return this.academicService.createGradeLevel({ ...data, schoolId });
  }

  @Get('schools/:schoolId/grade-levels')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get grade levels for a school' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getGradeLevels(
    @Param('schoolId') schoolId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.academicService.getGradeLevels(schoolId, {
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
    });
  }

  @Get('grade-levels/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get grade level by ID' })
  async getGradeLevelById(@Param('id') id: string) {
    return this.academicService.getGradeLevelById(id);
  }

  @Put('grade-levels/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update grade level' })
  async updateGradeLevel(@Param('id') id: string, @Body() data: Prisma.GradeLevelUpdateInput) {
    return this.academicService.updateGradeLevel(id, data);
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete grade level' })
  async deleteGradeLevel(@Param('id') id: string) {
    return this.academicService.deleteGradeLevel(id);
  }

  // ============================================
  // SUBJECT OPERATIONS
  // ============================================

  @Post('grade-levels/:gradeLevelId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create subject' })
  async createSubject(
    @Param('gradeLevelId') gradeLevelId: string,
    @Body() data: { name: string; code: string; description?: string; isCore?: boolean; color?: string },
  ) {
    return this.academicService.createSubject({ ...data, gradeLevelId });
  }

  @Get('grade-levels/:gradeLevelId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get subjects for a grade level' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getSubjects(
    @Param('gradeLevelId') gradeLevelId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.academicService.getSubjects(gradeLevelId, {
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
    });
  }

  @Get('subjects/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get subject by ID' })
  async getSubjectById(@Param('id') id: string) {
    return this.academicService.getSubjectById(id);
  }

  @Put('subjects/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update subject' })
  async updateSubject(@Param('id') id: string, @Body() data: Prisma.SubjectUpdateInput) {
    return this.academicService.updateSubject(id, data);
  }

  @Delete('subjects/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete subject' })
  async deleteSubject(@Param('id') id: string) {
    return this.academicService.deleteSubject(id);
  }

  // ============================================
  // DEPARTMENT OPERATIONS
  // ============================================

  @Post('schools/:schoolId/departments')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create department' })
  async createDepartment(
    @Param('schoolId') schoolId: string,
    @Body() data: { name: string; code: string; description?: string; headId?: string },
  ) {
    return this.academicService.createDepartment({ ...data, schoolId });
  }

  @Get('schools/:schoolId/departments')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get departments for a school' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getDepartments(
    @Param('schoolId') schoolId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.academicService.getDepartments(schoolId, {
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
    });
  }

  @Get('departments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get department by ID' })
  async getDepartmentById(@Param('id') id: string) {
    return this.academicService.getDepartmentById(id);
  }

  @Put('departments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update department' })
  async updateDepartment(@Param('id') id: string, @Body() data: Prisma.DepartmentUpdateInput) {
    return this.academicService.updateDepartment(id, data);
  }

  @Delete('departments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete department' })
  async deleteDepartment(@Param('id') id: string) {
    return this.academicService.deleteDepartment(id);
  }

  // ============================================
  // STREAM OPERATIONS (Grade 11-12)
  // ============================================

  @Post('schools/:schoolId/grade-levels/:gradeLevelId/streams')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create stream for Grade 11-12' })
  async createStream(
    @Param('schoolId') schoolId: string,
    @Param('gradeLevelId') gradeLevelId: string,
    @Body() data: { name: string; code: string; type: StreamType; description?: string; maxStudents?: number },
  ) {
    return this.academicService.createStream({ ...data, schoolId, gradeLevelId });
  }

  @Get('grade-levels/:gradeLevelId/streams')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get streams for a grade level' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getStreams(
    @Param('gradeLevelId') gradeLevelId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.academicService.getStreams(gradeLevelId, {
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
    });
  }

  @Get('streams/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get stream by ID with subject combinations' })
  async getStreamById(@Param('id') id: string) {
    return this.academicService.getStreamById(id);
  }

  @Put('streams/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update stream' })
  async updateStream(@Param('id') id: string, @Body() data: Prisma.StreamUpdateInput) {
    return this.academicService.updateStream(id, data);
  }

  @Delete('streams/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete stream' })
  async deleteStream(@Param('id') id: string) {
    return this.academicService.deleteStream(id);
  }

  // ============================================
  // SUBJECT COMBINATION OPERATIONS
  // ============================================

  @Post('streams/:streamId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add subject to stream' })
  async addSubjectToStream(
    @Param('streamId') streamId: string,
    @Body() data: { subjectId: string; isRequired?: boolean; order?: number },
  ) {
    return this.academicService.addSubjectToStream({ streamId, ...data });
  }

  @Get('streams/:streamId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get subjects in a stream' })
  async getStreamSubjects(@Param('streamId') streamId: string) {
    return this.academicService.getStreamSubjects(streamId);
  }

  @Put('subject-combinations/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update subject in stream' })
  async updateSubjectCombination(@Param('id') id: string, @Body() data: Prisma.SubjectCombinationUpdateInput) {
    return this.academicService.updateSubjectCombination(id, data);
  }

  @Delete('streams/:streamId/subjects/:subjectId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove subject from stream' })
  async removeSubjectFromStream(
    @Param('streamId') streamId: string,
    @Param('subjectId') subjectId: string,
  ) {
    return this.academicService.removeSubjectFromStream(streamId, subjectId);
  }

  // ============================================
  // TEACHER ASSIGNMENT OPERATIONS
  // ============================================

  @Post('teacher-assignments')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create teacher assignment to department' })
  async createTeacherAssignment(
    @Body() data: {
      teacherId: string;
      departmentId: string;
      subjectId?: string;
      academicYearId: string;
      notes?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.academicService.createTeacherAssignment(data, userId);
  }

  @Get('teacher-assignments')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get teacher assignments with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'teacherId', required: false, type: String })
  @ApiQuery({ name: 'departmentId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: AssignmentWorkflowStatus })
  async getTeacherAssignments(
    @CurrentUser() user: { id: string; role: UserRole },
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('teacherId') teacherId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: AssignmentWorkflowStatus,
  ) {
    return this.academicService.getTeacherAssignments(
      {
        skip: skip ? Number(skip) : 0,
        take: take ? Number(take) : 10,
        teacherId,
        departmentId,
        academicYearId,
        status,
      },
      user,
    );
  }

  @Get('teacher-assignments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get teacher assignment by ID' })
  async getTeacherAssignmentById(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.academicService.getTeacherAssignmentById(id, user);
  }

  @Put('teacher-assignments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update teacher assignment' })
  async updateTeacherAssignment(@Param('id') id: string, @Body() data: Prisma.TeacherAssignmentUpdateInput) {
    return this.academicService.updateTeacherAssignment(id, data);
  }

  @Delete('teacher-assignments/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete teacher assignment' })
  async deleteTeacherAssignment(@Param('id') id: string) {
    return this.academicService.deleteTeacherAssignment(id);
  }

  // ============================================
  // STUDENT STREAM ENROLLMENT OPERATIONS
  // ============================================

  @Post('student-streams')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Enroll student in stream' })
  async enrollStudentInStream(@Body() data: { studentId: string; streamId: string; academicYearId: string }) {
    return this.academicService.enrollStudentInStream(data);
  }

  @Get('student-streams')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get student stream enrollments with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'studentId', required: false, type: String })
  @ApiQuery({ name: 'streamId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getStudentStreamEnrollments(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('studentId') studentId?: string,
    @Query('streamId') streamId?: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.academicService.getStudentStreamEnrollments({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      studentId,
      streamId,
      academicYearId,
    });
  }

  @Put('student-streams/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update student stream enrollment' })
  async updateStudentStreamEnrollment(@Param('id') id: string, @Body() data: Prisma.StudentStreamUpdateInput) {
    return this.academicService.updateStudentStreamEnrollment(id, data);
  }

  @Delete('student-streams/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete student stream enrollment' })
  async deleteStudentStreamEnrollment(@Param('id') id: string) {
    return this.academicService.deleteStudentStreamEnrollment(id);
  }

  // ============================================
  // CLASS OPERATIONS
  // ============================================

  @Post('classes')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create class' })
  async createClass(@Body() data: {
    name: string;
    gradeLevelId: string;
    academicYearId: string;
    homeroomTeacherId?: string;
    capacity?: number;
    room?: string;
  }) {
    return this.academicService.createClass(data);
  }

  @Get('classes')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get classes with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getClasses(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('search') search?: string,
  ) {
    return this.academicService.getClasses({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      gradeLevelId,
      academicYearId,
      search,
    });
  }

  @Get('classes/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get class by ID with details' })
  async getClassById(@Param('id') id: string) {
    return this.academicService.getClassById(id);
  }

  @Put('classes/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update class' })
  async updateClass(@Param('id') id: string, @Body() data: Prisma.ClassUpdateInput) {
    return this.academicService.updateClass(id, data);
  }

  @Delete('classes/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete class' })
  async deleteClass(@Param('id') id: string) {
    return this.academicService.deleteClass(id);
  }

  // ============================================
  // CLASS-SUBJECT OPERATIONS
  // ============================================

  @Post('classes/:classId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Assign subject to class with optional teacher' })
  async assignSubjectToClass(
    @Param('classId') classId: string,
    @Body() data: { subjectId: string; teacherId?: string },
  ) {
    return this.academicService.assignSubjectToClass({ classId, ...data });
  }

  @Get('classes/:classId/subjects')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get subjects assigned to a class' })
  async getClassSubjects(@Param('classId') classId: string) {
    return this.academicService.getClassSubjects(classId);
  }

  @Put('class-subjects/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update class-subject assignment' })
  async updateClassSubject(@Param('id') id: string, @Body() data: Prisma.ClassSubjectUpdateInput) {
    return this.academicService.updateClassSubject(id, data);
  }

  @Delete('classes/:classId/subjects/:subjectId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove subject from class' })
  async removeSubjectFromClass(
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
  ) {
    return this.academicService.removeSubjectFromClass(classId, subjectId);
  }

  // ============================================
  // TIMETABLE OPERATIONS
  // ============================================

  @Post('classes/:classId/timetable')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create timetable entry' })
  async createTimetableEntry(
    @Param('classId') classId: string,
    @Body() data: {
      subjectId: string;
      teacherId?: string;
      timetableId?: string;
      periodId?: string;
      classroomId?: string;
      semesterId?: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      room?: string;
    },
  ) {
    return this.academicService.createTimetableEntry({ classId, ...data });
  }

  @Get('classes/:classId/timetable')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get class timetable' })
  @ApiQuery({ name: 'timetableId', required: false, type: String })
  async getTimetable(
    @Param('classId') classId: string,
    @CurrentUser() user: { id: string; role: UserRole },
    @Query('timetableId') timetableId?: string,
  ) {
    return this.academicService.getTimetable(classId, user, timetableId);
  }

  @Get('teachers/:teacherId/timetable')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get teacher timetable' })
  @ApiQuery({ name: 'timetableId', required: false, type: String })
  async getTeacherTimetable(
    @Param('teacherId') teacherId: string,
    @CurrentUser() user: { id: string; role: UserRole },
    @Query('timetableId') timetableId?: string,
  ) {
    return this.academicService.getTeacherTimetable(teacherId, user, timetableId);
  }

  @Put('timetable/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Update timetable entry' })
  async updateTimetableEntry(
    @Param('id') id: string,
    @Body() data: {
      subjectId?: string;
      teacherId?: string | null;
      timetableId?: string | null;
      periodId?: string | null;
      classroomId?: string | null;
      semesterId?: string | null;
      dayOfWeek?: number;
      startTime?: string;
      endTime?: string;
      room?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.academicService.updateTimetableEntry(id, data);
  }

  @Delete('timetable/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete timetable entry' })
  async deleteTimetableEntry(@Param('id') id: string) {
    return this.academicService.deleteTimetableEntry(id);
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  @Post('classes/bulk')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Bulk create classes' })
  async bulkCreateClasses(
    @Body() classes: Array<{
      name: string;
      gradeLevelId: string;
      academicYearId: string;
      homeroomTeacherId?: string;
      capacity?: number;
      room?: string;
    }>,
  ) {
    return this.academicService.bulkCreateClasses(classes);
  }

  @Post('promote-students')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR)
  @ApiOperation({ summary: 'Promote students to next academic year' })
  async promoteStudents(
    @Body() data: { currentAcademicYearId: string; nextAcademicYearId: string },
  ) {
    return this.academicService.promoteStudents(data.currentAcademicYearId, data.nextAcademicYearId);
  }
}