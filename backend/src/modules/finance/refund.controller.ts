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
import { UserRole, RefundStatus, PaymentMethod } from '@prisma/client';
import {
  RefundService,
  CreateRefundDto,
  ApproveRefundDto,
  RejectRefundDto,
  ProcessRefundDto,
  CancelRefundDto,
} from './refund.service';

@ApiTags('Refunds')
@ApiBearerAuth()
@Controller('refunds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RefundController {
  constructor(private readonly refundService: RefundService) {}

  @Post()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a refund request' })
  async createRefund(
    @Body() dto: CreateRefundDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.refundService.createRefund({
      ...dto,
      requestedById: userId,
    });
  }

  @Get()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get refunds with filters and pagination' })
  @ApiQuery({ name: 'paymentId', required: false })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED', 'CANCELLED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getRefunds(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('paymentId') paymentId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: RefundStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.refundService.getRefunds(userId, userRole, {
      paymentId,
      studentId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get refund statistics for dashboard' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getRefundStatistics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.refundService.getRefundStatistics({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get(':id')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get refund by ID' })
  async getRefundById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.refundService.getRefundById(id, userId, userRole);
  }

  @Patch(':id/approve')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Approve a refund request' })
  async approveRefund(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.refundService.approveRefund({ id, approvedById: userId, userRole });
  }

  @Patch(':id/reject')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Reject a refund request' })
  async rejectRefund(
    @Param('id') id: string,
    @Body('rejectionReason') rejectionReason: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.refundService.rejectRefund({ id, rejectedById: userId, userRole, rejectionReason });
  }

  @Patch(':id/process')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Process an approved refund (mark as completed)' })
  async processRefund(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Body('refundMethod') refundMethod?: PaymentMethod,
    @Body('refundReference') refundReference?: string,
  ) {
    return this.refundService.processRefund({
      id,
      processedById: userId,
      userRole,
      refundMethod,
      refundReference,
    });
  }

  @Patch(':id/cancel')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Cancel a refund request' })
  async cancelRefund(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.refundService.cancelRefund({ id, cancelledById: userId, userRole });
  }
}