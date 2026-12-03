import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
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
import { UserRole, PromotionStatus } from '@prisma/client';
import { PromotionRecordService, CreatePromotionRecordDto, ReviewPromotionRecordDto, ApprovePromotionRecordDto } from './promotion-record.service';

@ApiTags('Promotion Records')
@ApiBearerAuth()
@Controller('promotion-records')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PromotionRecordController {
  constructor(private readonly promotionRecordService: PromotionRecordService) {}

  @Post()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a promotion record (propose promotion)' })
  async createPromotionRecord(
    @Body() dto: CreatePromotionRecordDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.promotionRecordService.createPromotionRecord({
      ...dto,
      proposedById: userId,
    });
  }

  @Post('bulk-propose')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Bulk propose promotions for all students in a grade level' })
  async bulkProposePromotions(
    @Body('academicYearId') academicYearId: string,
    @Body('gradeLevelId') gradeLevelId: string,
    @Body('promotionPolicyVersionId') promotionPolicyVersionId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.promotionRecordService.bulkProposePromotions(
      academicYearId,
      gradeLevelId,
      promotionPolicyVersionId,
      userId,
    );
  }

  @Get()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get promotion records with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'fromGradeLevelId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['PROPOSED', 'UNDER_REVIEW', 'REVIEWED', 'APPROVED', 'REJECTED'] })
  @ApiQuery({ name: 'decision', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getPromotionRecords(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('fromGradeLevelId') fromGradeLevelId?: string,
    @Query('status') status?: PromotionStatus,
    @Query('decision') decision?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.promotionRecordService.getPromotionRecords(userId, userRole, {
      studentId,
      academicYearId,
      fromGradeLevelId,
      status,
      decision,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get promotion statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getPromotionStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.promotionRecordService.getPromotionStatistics(academicYearId);
  }

  @Get(':id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get promotion record by ID' })
  async getPromotionRecordById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.getPromotionRecordById(id, userId, userRole);
  }

  @Patch(':id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review promotion record (approve/reject/review_required)' })
  async reviewPromotionRecord(
    @Param('id') id: string,
    @Body('action') action: 'APPROVE' | 'REJECT' | 'REVIEW_REQUIRED',
    @Body('reviewNotes') reviewNotes: string | undefined,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.reviewPromotionRecord({
      id,
      reviewedById: userId,
      userRole,
      action,
      reviewNotes,
    });
  }

  @Patch(':id/approve')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR')
  @ApiOperation({ summary: 'Approve promotion record for execution' })
  async approvePromotionRecord(
    @Param('id') id: string,
    @Body('approvalNotes') approvalNotes: string | undefined,
    @Body('decision') decision: 'PROMOTED' | 'REPEATING' | 'GRADUATED' | undefined,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.approvePromotionRecord({
      id,
      approvedById: userId,
      userRole,
      approvalNotes,
      decision,
    });
  }

  @Patch(':id/execute')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Execute promotion - create next year enrollment' })
  async executePromotion(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.executePromotion(id, userId, userRole);
  }

  @Get('grade12-eligibility/:studentId/:academicYearId')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get Grade 12 eligibility checklist' })
  async getGrade12Eligibility(
    @Param('studentId') studentId: string,
    @Param('academicYearId') academicYearId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.getGrade12Eligibility(studentId, academicYearId, userId, userRole);
  }

  @Put('grade12-eligibility')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Update Grade 12 eligibility and external examination registration' })
  async updateGrade12Eligibility(
    @Body() input: {
      studentId: string;
      academicYearId: string;
      requiredSubjectsMet: boolean;
      attendanceMet: boolean;
      feesCleared: boolean;
      externalExamRegistered: boolean;
      externalExamDetails?: object;
      notes?: string;
    },
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.promotionRecordService.updateGrade12Eligibility(input, userId, userRole);
  }
}
