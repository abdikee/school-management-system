import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  ReconciliationStatus,
  Reconciliation,
  Payment,
  Invoice,
  User,
  Student,
  ReconciliationItem,
  AcademicYear,
} from '@prisma/client';

export interface CreateReconciliationDto {
  academicYearId: string;
  periodStart: Date;
  periodEnd: Date;
  notes?: string;
}

export interface AddReconciliationItemDto {
  reconciliationId: string;
  invoiceId?: string;
  paymentId?: string;
  expectedAmount: number;
  actualAmount: number;
  status: ReconciliationStatus;
  reconciledById: string;
  userRole: UserRole;
  notes?: string;
}

export interface UpdateReconciliationItemDto {
  id: string;
  reconciledById: string;
  userRole: UserRole;
  actualAmount?: number;
  status?: ReconciliationStatus;
  notes?: string;
}

export interface ReconciliationWithRelations extends Reconciliation {
  academicYear: AcademicYear;
  reconciledBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  items: (ReconciliationItem & {
    invoice?: (Invoice & {
      student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
    }) | null;
    payment?: (Payment & {
      invoice: Invoice & {
        student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
      };
    }) | null;
  })[];
}

@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // RECONCILIATION METHODS
  // ============================================

  /**
   * Create a new reconciliation period
   */
  async createReconciliation(
    dto: CreateReconciliationDto,
  ): Promise<Reconciliation> {
    // Validate period
    if (dto.periodStart >= dto.periodEnd) {
      throw new BadRequestException('Period start must be before period end');
    }

    // Validate academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Check for overlapping reconciliation periods for the same academic year
    const overlapping = await this.prisma.reconciliation.findFirst({
      where: {
        academicYearId: dto.academicYearId,
        status: { in: ['PENDING', 'MATCHED', 'UNMATCHED'] },
        OR: [
          {
            periodStart: { lte: dto.periodEnd },
            periodEnd: { gte: dto.periodStart },
          },
        ],
      },
    });

    if (overlapping) {
      throw new BadRequestException('Overlapping reconciliation period exists for this academic year');
    }

    const reconciliation = await this.prisma.reconciliation.create({
      data: {
        academicYearId: dto.academicYearId,
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
        status: 'PENDING',
        totalInvoiced: 0,
        totalCollected: 0,
        totalRefunded: 0,
        totalReversed: 0,
        difference: 0,
        notes: dto.notes,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entity: 'Reconciliation',
        entityId: reconciliation.id,
        newData: {
          academicYearId: dto.academicYearId,
          periodStart: dto.periodStart,
          periodEnd: dto.periodEnd,
          status: 'PENDING',
        },
      },
    });

    return reconciliation;
  }

  /**
   * Get reconciliation by ID
   */
  async getReconciliationById(
    id: string,
  ): Promise<ReconciliationWithRelations> {
    const reconciliation = await this.prisma.reconciliation.findUnique({
      where: { id },
      include: {
        academicYear: true,
        reconciledBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        items: {
          include: {
            invoice: {
              include: {
                student: {
                  include: {
                    user: {
                      select: { id: true, firstName: true, lastName: true, email: true },
                    },
                  },
                },
              },
            },
            payment: {
              include: {
                invoice: {
                  include: {
                    student: {
                      include: {
                        user: {
                          select: { id: true, firstName: true, lastName: true, email: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!reconciliation) {
      throw new NotFoundException('Reconciliation not found');
    }

    return reconciliation;
  }

  /**
   * Get reconciliations with filters and pagination
   */
  async getReconciliations(
    filters: {
      academicYearId?: string;
      status?: ReconciliationStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: ReconciliationWithRelations[]; total: number; page: number; limit: number }> {
    const {
      academicYearId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.reconciliation.findMany({
        where,
        include: {
          academicYear: true,
          reconciledBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          items: {
            include: {
              invoice: {
                include: {
                  student: {
                    include: {
                      user: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                      },
                    },
                  },
                },
              },
              payment: {
                include: {
                  invoice: {
                    include: {
                      student: {
                        include: {
                          user: {
                            select: { id: true, firstName: true, lastName: true, email: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { periodStart: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.reconciliation.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Add an item to reconciliation (invoice or payment)
   */
  async addReconciliationItem(
    dto: AddReconciliationItemDto,
  ): Promise<Reconciliation> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can add reconciliation items');
    }

    const reconciliation = await this.prisma.reconciliation.findUnique({
      where: { id: dto.reconciliationId },
    });

    if (!reconciliation) {
      throw new NotFoundException('Reconciliation not found');
    }

    if (reconciliation.status === 'RESOLVED') {
      throw new BadRequestException('Cannot add items to resolved reconciliation');
    }

    // Validate either invoiceId or paymentId is provided
    if (!dto.invoiceId && !dto.paymentId) {
      throw new BadRequestException('Either invoiceId or paymentId must be provided');
    }

    if (dto.invoiceId && dto.paymentId) {
      throw new BadRequestException('Cannot provide both invoiceId and paymentId');
    }

    let invoice: Invoice | null = null;
    let payment: Payment | null = null;

    if (dto.invoiceId) {
      invoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
        include: { payments: true },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      // Check if invoice is in the reconciliation period
      if (invoice.dueDate < reconciliation.periodStart || invoice.dueDate > reconciliation.periodEnd) {
        throw new BadRequestException('Invoice due date is outside reconciliation period');
      }

      // Check if invoice is already in this reconciliation
      const existingItem = await this.prisma.reconciliationItem.findFirst({
        where: {
          reconciliationId: dto.reconciliationId,
          invoiceId: dto.invoiceId,
        },
      });

      if (existingItem) {
        throw new BadRequestException('Invoice is already in this reconciliation');
      }
    }

    if (dto.paymentId) {
      payment = await this.prisma.payment.findUnique({
        where: { id: dto.paymentId },
        include: { invoice: true },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      // Check if payment is in the reconciliation period
      if (payment.paidAt < reconciliation.periodStart || payment.paidAt > reconciliation.periodEnd) {
        throw new BadRequestException('Payment date is outside reconciliation period');
      }

      // Check if payment is already in this reconciliation
      const existingItem = await this.prisma.reconciliationItem.findFirst({
        where: {
          reconciliationId: dto.reconciliationId,
          paymentId: dto.paymentId,
        },
      });

      if (existingItem) {
        throw new BadRequestException('Payment is already in this reconciliation');
      }
    }

    // Add item to reconciliation
    await this.prisma.reconciliationItem.create({
      data: {
        reconciliationId: dto.reconciliationId,
        invoiceId: dto.invoiceId,
        paymentId: dto.paymentId,
        expectedAmount: dto.expectedAmount,
        actualAmount: dto.actualAmount,
        difference: dto.actualAmount - dto.expectedAmount,
        status: dto.status,
      },
    });

    // Recalculate reconciliation totals
    await this.recalculateTotals(dto.reconciliationId);

    // Update reconciliation status if it was PENDING
    if (reconciliation.status === 'PENDING') {
      await this.prisma.reconciliation.update({
        where: { id: dto.reconciliationId },
        data: { status: 'MATCHED' },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        userId: dto.reconciledById,
        action: 'CREATE',
        entity: 'ReconciliationItem',
        entityId: dto.invoiceId || dto.paymentId,
        newData: {
          reconciliationId: dto.reconciliationId,
          invoiceId: dto.invoiceId,
          paymentId: dto.paymentId,
          expectedAmount: dto.expectedAmount,
          actualAmount: dto.actualAmount,
          status: dto.status,
        },
      },
    });

    return this.getReconciliationById(dto.reconciliationId);
  }

  /**
   * Update a reconciliation item
   */
  async updateReconciliationItem(
    dto: UpdateReconciliationItemDto,
  ): Promise<Reconciliation> {
    if (!['ADMIN', 'ACCOUNTANT'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins and accountants can update reconciliation items');
    }

    const item = await this.prisma.reconciliationItem.findUnique({
      where: { id: dto.id },
      include: { reconciliation: true },
    });

    if (!item) {
      throw new NotFoundException('Reconciliation item not found');
    }

    if (item.reconciliation.status === 'RESOLVED') {
      throw new BadRequestException('Cannot update items in resolved reconciliation');
    }

    const data: Record<string, unknown> = {};
    if (dto.actualAmount !== undefined) {
      data.actualAmount = dto.actualAmount;
      data.difference = dto.actualAmount - item.expectedAmount;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
    }
    if (dto.notes !== undefined) {
      data.notes = dto.notes;
    }

    await this.prisma.reconciliationItem.update({
      where: { id: dto.id },
      data,
    });

    // Recalculate reconciliation totals
    await this.recalculateTotals(item.reconciliationId);

    await this.prisma.auditLog.create({
      data: {
        userId: dto.reconciledById,
        action: 'UPDATE',
        entity: 'ReconciliationItem',
        entityId: dto.id,
        newData: { ...data, notes: dto.notes },
      },
    });

    return this.getReconciliationById(item.reconciliationId);
  }

  /**
   * Remove an item from reconciliation
   */
  async removeReconciliationItem(
    id: string,
    removedById: string,
    userRole: UserRole,
  ): Promise<Reconciliation> {
    if (!['ADMIN', 'ACCOUNTANT'].includes(userRole)) {
      throw new ForbiddenException('Only admins and accountants can remove reconciliation items');
    }

    const item = await this.prisma.reconciliationItem.findUnique({
      where: { id },
      include: { reconciliation: true },
    });

    if (!item) {
      throw new NotFoundException('Reconciliation item not found');
    }

    if (item.reconciliation.status === 'RESOLVED') {
      throw new BadRequestException('Cannot remove items from resolved reconciliation');
    }

    const reconciliationId = item.reconciliationId;

    await this.prisma.reconciliationItem.delete({
      where: { id },
    });

    // Recalculate reconciliation totals
    await this.recalculateTotals(reconciliationId);

    await this.prisma.auditLog.create({
      data: {
        userId: removedById,
        action: 'DELETE',
        entity: 'ReconciliationItem',
        entityId: id,
        oldData: {
          reconciliationId,
          invoiceId: item.invoiceId,
          paymentId: item.paymentId,
        },
      },
    });

    return this.getReconciliationById(reconciliationId);
  }

  /**
   * Recalculate reconciliation totals
   */
  private async recalculateTotals(reconciliationId: string): Promise<void> {
    const reconciliation = await this.prisma.reconciliation.findUnique({
      where: { id: reconciliationId },
      select: { periodStart: true, periodEnd: true },
    });

    const items = await this.prisma.reconciliationItem.findMany({
      where: { reconciliationId },
      include: {
        invoice: {
          include: { payments: true },
        },
        payment: true,
      },
    });

    let totalInvoiced = 0;
    let totalCollected = 0;
    let totalRefunded = 0;
    let totalReversed = 0;

    const periodStart = reconciliation?.periodStart;
    const periodEnd = reconciliation?.periodEnd;

    for (const item of items) {
      if (item.invoice) {
        totalInvoiced += item.invoice.totalAmount;
        totalCollected += item.invoice.payments
          ?.filter((p) => periodStart && periodEnd && p.paidAt >= periodStart && p.paidAt <= periodEnd)
          .reduce((sum, p) => sum + p.amount, 0) || 0;
      }
      if (item.payment) {
        totalCollected += item.payment.amount;
        // Check for refund
        const refund = await this.prisma.refund.findUnique({
          where: { paymentId: item.paymentId || undefined },
        });
        if (refund && refund.status === 'PROCESSED') {
          totalRefunded += refund.amount;
        }
        // Check for reversal
        const reversal = await this.prisma.reversal.findUnique({
          where: { paymentId: item.paymentId || undefined },
        });
        if (reversal && reversal.approvedAt) {
          totalReversed += item.payment.amount;
        }
      }
    }

    const difference = totalCollected - totalInvoiced - totalRefunded - totalReversed;

    await this.prisma.reconciliation.update({
      where: { id: reconciliationId },
      data: {
        totalInvoiced,
        totalCollected,
        totalRefunded,
        totalReversed,
        difference,
      },
    });
  }

  /**
   * Resolve reconciliation
   */
  async resolveReconciliation(
    id: string,
    resolvedById: string,
    userRole: UserRole,
  ): Promise<Reconciliation> {
    if (!['ADMIN', 'ACCOUNTANT'].includes(userRole)) {
      throw new ForbiddenException('Only admins and accountants can resolve reconciliations');
    }

    const reconciliation = await this.prisma.reconciliation.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!reconciliation) {
      throw new NotFoundException('Reconciliation not found');
    }

    if (reconciliation.status === 'RESOLVED') {
      throw new BadRequestException('Reconciliation is already resolved');
    }

    // Must have at least one item
    if (reconciliation.items.length === 0) {
      throw new BadRequestException('Cannot resolve empty reconciliation');
    }

    // Recalculate totals one more time
    await this.recalculateTotals(id);

    const updated = await this.prisma.reconciliation.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        reconciledById: resolvedById,
        reconciledAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: resolvedById,
        action: 'UPDATE',
        entity: 'Reconciliation',
        entityId: id,
        oldData: { status: reconciliation.status },
        newData: { status: 'RESOLVED', reconciledById: resolvedById, reconciledAt: new Date() },
      },
    });

    return updated;
  }

  /**
   * Get reconciliation summary
   */
  async getReconciliationSummary(
    reconciliationId: string,
  ): Promise<{
    reconciliation: Reconciliation;
    itemsCount: number;
    matchedCount: number;
    unmatchedCount: number;
    variance: number;
    itemsByStatus: { status: ReconciliationStatus; count: number }[];
  }> {
    const reconciliation = await this.getReconciliationById(reconciliationId);

    const itemsCount = reconciliation.items.length;
    const matchedCount = reconciliation.items.filter((i) => i.status === 'MATCHED').length;
    const unmatchedCount = reconciliation.items.filter((i) => i.status === 'UNMATCHED').length;
    const variance = reconciliation.difference;

    const statusStats = new Map<ReconciliationStatus, number>();
    for (const item of reconciliation.items) {
      statusStats.set(item.status, (statusStats.get(item.status) || 0) + 1);
    }

    return {
      reconciliation,
      itemsCount,
      matchedCount,
      unmatchedCount,
      variance,
      itemsByStatus: Array.from(statusStats.entries()).map(([status, count]) => ({ status, count })),
    };
  }

  /**
   * Auto-match invoices and payments for a reconciliation period
   */
  async autoMatch(
    reconciliationId: string,
    userRole: UserRole,
  ): Promise<{ matched: number; skipped: number; errors: string[] }> {
    if (!['ADMIN', 'ACCOUNTANT'].includes(userRole)) {
      throw new ForbiddenException('Only admins and accountants can auto-match');
    }

    const reconciliation = await this.prisma.reconciliation.findUnique({
      where: { id: reconciliationId },
    });

    if (!reconciliation) {
      throw new NotFoundException('Reconciliation not found');
    }

    if (reconciliation.status === 'RESOLVED') {
      throw new BadRequestException('Cannot auto-match resolved reconciliation');
    }

    // Find all invoices in the period
    const invoices = await this.prisma.invoice.findMany({
      where: {
        dueDate: {
          gte: reconciliation.periodStart,
          lte: reconciliation.periodEnd,
        },
        status: { in: ['PAID', 'PARTIAL'] },
      },
      include: { payments: true },
    });

    // Find all payments in the period
    const payments = await this.prisma.payment.findMany({
      where: {
        paidAt: {
          gte: reconciliation.periodStart,
          lte: reconciliation.periodEnd,
        },
      },
    });

    let matched = 0;
    let skipped = 0;
    const errors: string[] = [];

    // Match invoices
    for (const invoice of invoices) {
      try {
        const existing = await this.prisma.reconciliationItem.findFirst({
          where: { reconciliationId, invoiceId: invoice.id },
        });

        if (existing) {
          skipped++;
          continue;
        }

        const expectedAmount = invoice.totalAmount;
        const actualAmount = invoice.payments?.reduce((sum, p) => sum + p.amount, 0) || 0;

        await this.prisma.reconciliationItem.create({
          data: {
            reconciliationId,
            invoiceId: invoice.id,
            expectedAmount,
            actualAmount,
            difference: actualAmount - expectedAmount,
            status: actualAmount >= expectedAmount ? 'MATCHED' : 'UNMATCHED',
          },
        });

        matched++;
      } catch (error) {
        errors.push(`Invoice ${invoice.invoiceNumber}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        skipped++;
      }
    }

    // Match payments
    for (const payment of payments) {
      try {
        const existing = await this.prisma.reconciliationItem.findFirst({
          where: { reconciliationId, paymentId: payment.id },
        });

        if (existing) {
          skipped++;
          continue;
        }

        await this.prisma.reconciliationItem.create({
          data: {
            reconciliationId,
            paymentId: payment.id,
            expectedAmount: payment.amount,
            actualAmount: payment.amount,
            difference: 0,
            status: 'MATCHED',
          },
        });

        matched++;
      } catch (error) {
        errors.push(`Payment ${payment.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        skipped++;
      }
    }

    // Recalculate totals
    await this.recalculateTotals(reconciliationId);

    // Update status
    if (matched > 0 && reconciliation.status === 'PENDING') {
      await this.prisma.reconciliation.update({
        where: { id: reconciliationId },
        data: { status: 'MATCHED' },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        entity: 'Reconciliation',
        entityId: reconciliationId,
        newData: { autoMatched: matched, skipped, errors: errors.length },
      },
    });

    return { matched, skipped, errors };
  }
}