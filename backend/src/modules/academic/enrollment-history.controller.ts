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
import { UserRole, EnrollmentStatus } from '@prisma/client';
import { EnrollmentHistoryService, CreateEnrollmentHistoryDto, UpdateEnrollmentHistoryDto } from './enrollment-history.service';

@ApiTags('Enrollment History')
@ApiBearerAuth()
@Controller('enrollment-history')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EnrollmentHistoryController {
  constructor(private readonly enrollmentHistoryService: EnrollmentHistoryService) {}

  @Post()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new enrollment history record' })
  async createEnrollmentHistory(
    @Body() dto: CreateEnrollmentHistoryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.enrollmentHistoryService.createEnrollmentHistory(dto, userId);
  }

  @Get()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get enrollment history with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'gradeLevelId', required: false })
  @ApiQuery({ name: 'classId', required: false })
  @ApiQuery({ name: 'streamId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'TRANSFERRED', 'WITHDRAWN', 'GRADUATED'] })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getEnrollmentHistory(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('classId') classId?: string,
    @Query('streamId') streamId?: string,
    @Query('status') status?: EnrollmentStatus,
    @Query('isActive') isActive?: boolean,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.enrollmentHistoryService.getEnrollmentHistory(userId, userRole, {
      studentId,
      academicYearId,
      gradeLevelId,
      classId,
      streamId,
      status,
      isActive,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get enrollment statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getEnrollmentStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.enrollmentHistoryService.getEnrollmentStatistics(academicYearId);
  }

  @Get('current/:studentId')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get current active enrollment for a student' })
  async getCurrentEnrollment(
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    // Authorization is checked in service
    const enrollment = await this.enrollmentHistoryService.getCurrentEnrollment(studentId);
    if (!enrollment) {
      return { data: null };
    }
    // Check authorization using the same logic as getEnrollmentHistoryById
    // For simplicity, we'll call the service method which does the auth check
    return this.enrollmentHistoryService.getEnrollmentHistoryById(enrollment.id, userId, userRole);
  }

  @Get(':id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get enrollment history by ID' })
  async getEnrollmentHistoryById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.enrollmentHistoryService.getEnrollmentHistoryById(id, userId, userRole);
  }

  @Patch(':id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Update enrollment history' })
  async updateEnrollmentHistory(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentHistoryDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.enrollmentHistoryService.updateEnrollmentHistory(id, dto, userId, userRole);
  }

  @Patch(':id/deactivate')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Deactivate enrollment (mark as exited)' })
  async deactivateEnrollment(
    @Param('id') id: string,
    @Body('exitReason') exitReason: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.enrollmentHistoryService.deactivateEnrollment(id, exitReason, userId, userRole);
  }
}