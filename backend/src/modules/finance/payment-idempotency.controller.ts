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
import { UserRole, PaymentIdempotencyStatus, PaymentMethod } from '@prisma/client';
import {
  PaymentIdempotencyService,
  CreateIdempotencyKeyDto,
  CompleteIdempotencyKeyDto,
} from './payment-idempotency.service';

@ApiTags('Payment Idempotency')
@ApiBearerAuth()
@Controller('payment-idempotency')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentIdempotencyController {
  constructor(private readonly paymentIdempotencyService: PaymentIdempotencyService) {}

  @Post('check')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Check if idempotency key exists and return cached response' })
  async checkIdempotency(@Body('key') key: string) {
    return this.paymentIdempotencyService.checkIdempotency(key);
  }

  @Post()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create idempotency key before processing payment' })
  async createIdempotencyKey(
    @Body() dto: Omit<CreateIdempotencyKeyDto, 'createdById'>,
    @CurrentUser('id') userId: string,
  ) {
    return this.paymentIdempotencyService.createIdempotencyKey({
      ...dto,
    });
  }

  @Patch(':key/complete')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Update idempotency key with payment result' })
  async completeIdempotencyKey(
    @Param('key') key: string,
    @Body() dto: Omit<CompleteIdempotencyKeyDto, 'key'>,
  ) {
    return this.paymentIdempotencyService.completeIdempotencyKey({
      key,
      ...dto,
    });
  }

  @Get()
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Get idempotency keys with filters and pagination' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'invoiceId', required: false })
  @ApiQuery({ name: 'paymentId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['PROCESSING', 'COMPLETED', 'FAILED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getIdempotencyKeys(
    @Query('studentId') studentId?: string,
    @Query('invoiceId') invoiceId?: string,
    @Query('paymentId') paymentId?: string,
    @Query('status') status?: PaymentIdempotencyStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.paymentIdempotencyService.getIdempotencyKeys({
      studentId,
      invoiceId,
      paymentId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get(':id')
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Get idempotency key by ID' })
  async getIdempotencyKeyById(@Param('id') id: string) {
    return this.paymentIdempotencyService.getIdempotencyKeyById(id);
  }

  @Post('cleanup')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Clean up expired idempotency keys' })
  async cleanupExpiredKeys(@CurrentUser('id') userId: string) {
    return this.paymentIdempotencyService.cleanupExpiredKeys(userId);
  }

  @Post('generate')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Generate a secure idempotency key' })
  async generateIdempotencyKey() {
    return { key: this.paymentIdempotencyService.generateIdempotencyKey() };
  }
}