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
import { UserRole, TransferStatus, WithdrawalStatus } from '@prisma/client';
import {
  TransferWithdrawalService,
  CreateTransferRequestDto,
  ReviewTransferRequestDto,
  CreateWithdrawalRequestDto,
  ReviewWithdrawalRequestDto,
} from './transfer-withdrawal.service';

@ApiTags('Transfers & Withdrawals')
@ApiBearerAuth()
@Controller('transfers-withdrawals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TransferWithdrawalController {
  constructor(private readonly transferWithdrawalService: TransferWithdrawalService) {}

  // ============================================
  // TRANSFER REQUEST ENDPOINTS
  // ============================================

  @Post('transfers')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new transfer request' })
  async createTransferRequest(
    @Body() dto: CreateTransferRequestDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.createTransferRequest(dto, userId, userRole);
  }

  @Get('transfers')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get transfer requests with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'fromClassId', required: false })
  @ApiQuery({ name: 'toClassId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getTransferRequests(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('fromClassId') fromClassId?: string,
    @Query('toClassId') toClassId?: string,
    @Query('status') status?: TransferStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.transferWithdrawalService.getTransferRequests(userId, userRole, {
      studentId,
      academicYearId,
      fromClassId,
      toClassId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('transfers/statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get transfer statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getTransferStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.transferWithdrawalService.getTransferStatistics(academicYearId);
  }

  @Get('transfers/:id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get transfer request by ID' })
  async getTransferRequestById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.getTransferRequestById(id, userId, userRole);
  }

  @Patch('transfers/:id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review transfer request (approve/reject)' })
  async reviewTransferRequest(
    @Param('id') id: string,
    @Body() dto: ReviewTransferRequestDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.reviewTransferRequest(id, dto, userId, userRole);
  }

  // ============================================
  // WITHDRAWAL REQUEST ENDPOINTS
  // ============================================

  @Post('withdrawals')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new withdrawal request' })
  async createWithdrawalRequest(
    @Body() dto: CreateWithdrawalRequestDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.createWithdrawalRequest(dto, userId, userRole);
  }

  @Get('withdrawals')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get withdrawal requests with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getWithdrawalRequests(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: WithdrawalStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.transferWithdrawalService.getWithdrawalRequests(userId, userRole, {
      studentId,
      academicYearId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('withdrawals/statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Get withdrawal statistics for dashboard' })
  @ApiQuery({ name: 'academicYearId', required: false })
  async getWithdrawalStatistics(@Query('academicYearId') academicYearId?: string) {
    return this.transferWithdrawalService.getWithdrawalStatistics(academicYearId);
  }

  @Get('withdrawals/:id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get withdrawal request by ID' })
  async getWithdrawalRequestById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.getWithdrawalRequestById(id, userId, userRole);
  }

  @Patch('withdrawals/:id/review')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR')
  @ApiOperation({ summary: 'Review withdrawal request (approve/reject)' })
  async reviewWithdrawalRequest(
    @Param('id') id: string,
    @Body() dto: ReviewWithdrawalRequestDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.transferWithdrawalService.reviewWithdrawalRequest(id, dto, userId, userRole);
  }
}