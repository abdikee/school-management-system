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
import { UserRole, ReconciliationStatus } from '@prisma/client';
import {
  ReconciliationService,
  CreateReconciliationDto,
  AddReconciliationItemDto,
  UpdateReconciliationItemDto,
} from './reconciliation.service';

@ApiTags('Reconciliations')
@ApiBearerAuth()
@Controller('reconciliations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Post()
  @Roles('ADMIN', 'ACCOUNTANT')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new reconciliation period' })
  async createReconciliation(
    @Body() dto: CreateReconciliationDto,
  ) {
    return this.reconciliationService.createReconciliation(dto);
  }

  @Get()
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get reconciliations with filters and pagination' })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'MATCHED', 'UNMATCHED', 'RESOLVED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getReconciliations(
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: ReconciliationStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.reconciliationService.getReconciliations({
      academicYearId,
      status,
      page: Number(page),
      limit: Number(limit),
    });
  }

  @Get(':id')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get reconciliation by ID' })
  async getReconciliationById(@Param('id') id: string) {
    return this.reconciliationService.getReconciliationById(id);
  }

  @Get(':id/summary')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get reconciliation summary' })
  async getReconciliationSummary(@Param('id') id: string) {
    return this.reconciliationService.getReconciliationSummary(id);
  }

  @Post(':id/items')
  @Roles('ADMIN', 'ACCOUNTANT', 'CASHIER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an invoice or payment to reconciliation' })
  async addReconciliationItem(
    @Param('id') id: string,
    @Body() dto: Omit<AddReconciliationItemDto, 'reconciliationId' | 'reconciledById' | 'userRole'>,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reconciliationService.addReconciliationItem({
      ...dto,
      reconciliationId: id,
      reconciledById: userId,
      userRole,
    });
  }

  @Patch('items/:itemId')
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Update a reconciliation item' })
  async updateReconciliationItem(
    @Param('itemId') itemId: string,
    @Body() dto: Omit<UpdateReconciliationItemDto, 'id' | 'reconciledById' | 'userRole'>,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reconciliationService.updateReconciliationItem({
      ...dto,
      id: itemId,
      reconciledById: userId,
      userRole,
    });
  }

  @Delete('items/:itemId')
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Remove an item from reconciliation' })
  async removeReconciliationItem(
    @Param('itemId') itemId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reconciliationService.removeReconciliationItem(itemId, userId, userRole);
  }

  @Patch(':id/resolve')
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Resolve reconciliation' })
  async resolveReconciliation(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reconciliationService.resolveReconciliation(id, userId, userRole);
  }

  @Post(':id/auto-match')
  @Roles('ADMIN', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Auto-match invoices and payments for reconciliation period' })
  async autoMatch(
    @Param('id') id: string,
    @CurrentUser('role') userRole: UserRole,
  ) {
    return this.reconciliationService.autoMatch(id, userRole);
  }
}