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
import { UserRole, DiscountType } from '@prisma/client';
import { DiscountService, CreateDiscountDto, ApplyDiscountDto } from './discount.service';

@ApiTags('Discounts')
@ApiBearerAuth()
@Controller('discounts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DiscountController {
  constructor(private readonly discountService: DiscountService) {}

  @Post()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a discount' })
  async createDiscount(
    @Body() dto: CreateDiscountDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.discountService.createDiscount({
      ...dto,
      createdById: userId,
    });
  }

  @Get()
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get discounts with filters and pagination' })
  @ApiQuery({ name: 'type', required: false, enum: ['SIBLING', 'STAFF_CHILD', 'MERIT', 'FINANCIAL_AID', 'EARLY_PAYMENT', 'OTHER'] })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getDiscounts(
    @Query('type') type?: DiscountType,
    @Query('isActive') isActive?: boolean,
    @Query('code') code?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.discountService.getDiscounts({
      type,
      isActive,
      code,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get discount statistics for dashboard' })
  async getDiscountStatistics() {
    return this.discountService.getDiscountStatistics();
  }

  @Get(':id')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get discount by ID' })
  async getDiscountById(@Param('id') id: string) {
    return this.discountService.getDiscountById(id);
  }

  @Patch(':id/approve')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Approve a discount' })
  async approveDiscount(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.discountService.approveDiscount(id, userId, userRole);
  }

  @Post('apply')
  @Roles('ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Apply discount to an invoice' })
  async applyDiscountToInvoice(
    @Body() dto: ApplyDiscountDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.discountService.applyDiscountToInvoice({
      ...dto,
      appliedById: userId,
    });
  }
}