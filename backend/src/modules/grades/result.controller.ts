import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, ResultStatus } from '@prisma/client';
import { ResultService, CalculateSemesterResultDto, CalculateAnnualResultDto } from './result.service';

@ApiTags('Results')
@ApiBearerAuth()
@Controller('results')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ResultController {
  constructor(private readonly resultService: ResultService) {}

  // ============================================
  // SEMESTER RESULT ENDPOINTS
  // ============================================

  @Post('semester/calculate')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Calculate semester result for a student' })
  async calculateSemesterResult(
    @Body() dto: CalculateSemesterResultDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.resultService.calculateSemesterResult({
      ...dto,
      calculatedById: userId,
    });
  }

  @Get('semester')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get semester results with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'semesterId', required: false })
  @ApiQuery({ name: 'gradeLevelId', required: false })
  @ApiQuery({ name: 'classId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getSemesterResults(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('semesterId') semesterId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: ResultStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.resultService.getSemesterResults(userId, userRole, {
      studentId,
      academicYearId,
      semesterId,
      gradeLevelId,
      classId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('semester/statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get semester result statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'semesterId', required: false })
  @ApiQuery({ name: 'classId', required: false })
  @ApiQuery({ name: 'gradeLevelId', required: false })
  async getSemesterResultStatistics(
    @Query('academicYearId') academicYearId?: string,
    @Query('semesterId') semesterId?: string,
    @Query('classId') classId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
  ) {
    return this.resultService.getSemesterResultStatistics(academicYearId, semesterId, classId, gradeLevelId);
  }

  @Get('semester/:id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get semester result by ID' })
  async getSemesterResultById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.getSemesterResultById(id, userId, userRole);
  }

  @Patch('semester/:id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review semester result (approve/reject)' })
  async reviewSemesterResult(
    @Param('id') id: string,
    @Body('action') action: 'APPROVE' | 'REJECT',
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.reviewSemesterResult(id, userId, userRole, action);
  }

  @Patch('semester/:id/approve')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR')
  @ApiOperation({ summary: 'Approve semester result for publishing' })
  async approveSemesterResult(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.approveSemesterResult(id, userId, userRole);
  }

  @Patch('semester/:id/publish')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR')
  @ApiOperation({ summary: 'Publish semester result' })
  async publishSemesterResult(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.publishSemesterResult(id, userId, userRole);
  }

  // ============================================
  // ANNUAL RESULT ENDPOINTS
  // ============================================

  @Post('annual/calculate')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Calculate annual result for a student' })
  async calculateAnnualResult(
    @Body() dto: CalculateAnnualResultDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.resultService.calculateAnnualResult({
      ...dto,
      calculatedById: userId,
    });
  }

  @Get('annual')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get annual results with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'gradeLevelId', required: false })
  @ApiQuery({ name: 'classId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getAnnualResults(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: ResultStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.resultService.getAnnualResults(userId, userRole, {
      studentId,
      academicYearId,
      gradeLevelId,
      classId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('annual/statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get annual result statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getAnnualResultStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.resultService.getAnnualResultStatistics(academicYearId);
  }

  @Get('annual/:id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get annual result by ID' })
  async getAnnualResultById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.getAnnualResultById(id, userId, userRole);
  }

  @Get('transcript/:studentId')
  @Roles('ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'HOMEROOM_TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Generate a transcript from published annual results' })
  async getTranscript(
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.getTranscript(studentId, userId, userRole);
  }

  @Patch('annual/:id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review annual result (approve/reject)' })
  async reviewAnnualResult(
    @Param('id') id: string,
    @Body('action') action: 'APPROVE' | 'REJECT',
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.reviewAnnualResult(id, userId, userRole, action);
  }

  @Patch('annual/:id/approve')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR')
  @ApiOperation({ summary: 'Approve annual result for publishing' })
  async approveAnnualResult(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.approveAnnualResult(id, userId, userRole);
  }

  @Patch('annual/:id/publish')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR')
  @ApiOperation({ summary: 'Publish annual result' })
  async publishAnnualResult(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.resultService.publishAnnualResult(id, userId, userRole);
  }
}
