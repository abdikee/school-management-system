import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { UserRole, AdmissionStatus } from '@prisma/client';
import { AdmissionService, CreateAdmissionApplicationDto, ReviewAdmissionApplicationDto, CreateEmergencyContactDto } from './admission.service';

@ApiTags('Admissions')
@ApiBearerAuth()
@Controller('admissions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdmissionController {
  constructor(private readonly admissionService: AdmissionService) {}

  @Post()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'PARENT')
  @ApiOperation({ summary: 'Create a new admission application' })
  async createAdmissionApplication(
    @Body() dto: CreateAdmissionApplicationDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.admissionService.createAdmissionApplication(dto, userId);
  }

  @Get()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'PARENT')
  @ApiOperation({ summary: 'Get admission applications with filters and pagination' })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'gradeLevelId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUESTED', 'APPROVED', 'REJECTED', 'WAITLISTED', 'CANCELLED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getAdmissionApplications(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('status') status?: AdmissionStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.admissionService.getAdmissionApplications(userId, userRole, {
      academicYearId,
      gradeLevelId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get admission statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getAdmissionStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.admissionService.getAdmissionStatistics(academicYearId);
  }

  @Get(':id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'PARENT')
  @ApiOperation({ summary: 'Get admission application by ID' })
  async getAdmissionApplicationById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.admissionService.getAdmissionApplicationById(id, userId, userRole);
  }

  @Patch(':id/under-review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Set application status to under review' })
  async setUnderReview(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.admissionService.setUnderReview(id, userId);
  }

  @Patch(':id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review admission application (approve/reject/waitlist/correction)' })
  async reviewAdmissionApplication(
    @Param('id') id: string,
    @Body() dto: ReviewAdmissionApplicationDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.admissionService.reviewAdmissionApplication(id, dto, userId, userRole);
  }

  @Patch(':id/correction')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Request correction on an application' })
  async requestCorrection(
    @Param('id') id: string,
    @Body('notes') notes: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.admissionService.requestCorrection(id, userId, notes);
  }

  @Patch(':id/cancel')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'PARENT')
  @ApiOperation({ summary: 'Cancel an application' })
  async cancelApplication(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.admissionService.cancelApplication(id, userId);
  }

  // ============================================
  // EMERGENCY CONTACT ROUTES
  // ============================================

  @Post(':id/emergency-contacts')
  @Roles('ADMIN', 'REGISTRAR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an emergency contact to an admission application' })
  async addEmergencyContact(
    @Param('id') id: string,
    @Body() dto: CreateEmergencyContactDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.admissionService.addEmergencyContact(id, dto, userId);
  }

  @Get(':id/emergency-contacts')
  @Roles('ADMIN', 'PRINCIPAL', 'REGISTRAR')
  @ApiOperation({ summary: 'List emergency contacts for an application' })
  async getEmergencyContacts(@Param('id') id: string) {
    return this.admissionService.getEmergencyContacts(id);
  }

  @Delete('emergency-contacts/:contactId')
  @Roles('ADMIN', 'REGISTRAR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an emergency contact' })
  async removeEmergencyContact(
    @Param('contactId') contactId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.admissionService.removeEmergencyContact(contactId, userId);
  }
}