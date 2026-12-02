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
import { UserRole, ReceiptStatus } from '@prisma/client';
import { ReceiptService, CreateReceiptDto, VoidReceiptDto } from './receipt.service';

@ApiTags('Receipts')
@ApiBearerAuth()
@Controller('receipts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReceiptController {
  constructor(private readonly receiptService: ReceiptService) {}

  @Post()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a receipt for a payment' })
  async createReceipt(
    @Body() dto: CreateReceiptDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.receiptService.createReceipt({
      ...dto,
      createdById: userId,
    });
  }

  @Get()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get receipts with filters and pagination' })
  @ApiQuery({ name: 'paymentId', required: false })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['ISSUED', 'VOIDED', 'REPLACED'] })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getReceipts(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('paymentId') paymentId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: ReceiptStatus,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.receiptService.getReceipts(userId, userRole, {
      paymentId,
      studentId,
      status,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get receipt statistics for dashboard' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getReceiptStatistics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.receiptService.getReceiptStatistics({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get(':id')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get receipt by ID' })
  async getReceiptById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.receiptService.getReceiptById(id, userId, userRole);
  }

  @Patch(':id/void')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Void a receipt' })
  async voidReceipt(
    @Param('id') id: string,
    @Body('voidReason') voidReason: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.receiptService.voidReceipt({
      id,
      voidedById: userId,
      userRole,
      voidReason,
    });
  }

  @Post(':id/replace')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Replace a voided receipt (re-issue)' })
  async replaceReceipt(
    @Param('id') id: string,
    @Body('notes') notes: string | undefined,
    @CurrentUser('id') userId: string,
  ) {
    return this.receiptService.replaceReceipt(id, userId, notes);
  }
}