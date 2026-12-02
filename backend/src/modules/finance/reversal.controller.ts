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
import { UserRole } from '@prisma/client';
import { ReversalService, CreateReversalDto, ApproveReversalDto } from './reversal.service';

@ApiTags('Reversals')
@ApiBearerAuth()
@Controller('reversals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReversalController {
  constructor(private readonly reversalService: ReversalService) {}

  @Post()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a payment reversal' })
  async createReversal(
    @Body() dto: CreateReversalDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.reversalService.createReversal({
      ...dto,
      reversedById: userId,
    });
  }

  @Get()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get reversals with filters and pagination' })
  @ApiQuery({ name: 'paymentId', required: false })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getReversals(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Query('paymentId') paymentId?: string,
    @Query('studentId') studentId?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.reversalService.getReversals(userId, userRole, {
      paymentId,
      studentId,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get('statistics')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get reversal statistics for dashboard' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getReversalStatistics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reversalService.getReversalStatistics({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get(':id')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER', 'STUDENT', 'PARENT')
  @ApiOperation({ summary: 'Get reversal by ID' })
  async getReversalById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reversalService.getReversalById(id, userId, userRole);
  }

  @Patch(':id/approve')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Approve a reversal' })
  async approveReversal(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reversalService.approveReversal({ id, approvedById: userId, userRole });
  }
}