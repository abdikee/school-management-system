import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  DiscountType,
  Discount,
  InvoiceDiscount,
  Student,
  User,
  FeeStructure,
  Invoice,
  GradeLevel,
} from '@prisma/client';

export interface CreateDiscountDto {
  code: string;
  name: string;
  type: DiscountType;
  description?: string;
  value: number; // Percentage (e.g., 10.0 for 10%) or fixed amount
  isPercentage: boolean;
  applicableGrades?: string[]; // Grade level IDs or empty for all
  applicableFees?: string[]; // Fee structure IDs or empty for all
  maxAmount?: number; // Cap for percentage discounts
  startDate: Date;
  endDate: Date;
  usageLimit?: number; // Max number of uses
  requiresApproval: boolean;
  approvedById?: string;
  createdById: string;
}

export interface ApplyDiscountDto {
  invoiceId: string;
  discountId: string;
  appliedById: string;
}

export interface DiscountWithRelations extends Discount {
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  invoiceDiscounts?: InvoiceDiscount[];
}

@Injectable()
export class DiscountService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Calculate discount amount based on type
   */
  private calculateDiscountAmount(
    discount: Discount,
    baseAmount: number,
  ): number {
    if (discount.isPercentage) {
      const calculated = (baseAmount * discount.value) / 100;
      return discount.maxAmount ? Math.min(calculated, discount.maxAmount) : calculated;
    }
    return Math.min(discount.value, baseAmount);
  }

  /**
   * Check if discount is valid for a given date and invoice
   */
  private isDiscountValid(
    discount: Discount,
    invoice: Invoice & { student: Student & { gradeLevel: GradeLevel | null } | null },
    date: Date = new Date(),
  ): boolean {
    if (!discount.isActive) return false;
    if (date < discount.startDate || date > discount.endDate) return false;
    if (discount.usageLimit && discount.usageCount >= discount.usageLimit) return false;

    // Check grade applicability
    if (discount.applicableGrades && discount.applicableGrades.length > 0) {
      if (!invoice.student?.gradeLevel?.id || !discount.applicableGrades.includes(invoice.student.gradeLevel.id)) {
        return false;
      }
    }

    // Check fee structure applicability
    if (discount.applicableFees && discount.applicableFees.length > 0) {
      if (!discount.applicableFees.includes(invoice.feeStructureId)) {
        return false;
      }
    }

    return true;
  }

  // ============================================
  // DISCOUNT METHODS
  // ============================================

  /**
   * Create a discount
   */
  async createDiscount(
    dto: CreateDiscountDto,
  ): Promise<Discount> {
    // Check if code already exists
    const existing = await this.prisma.discount.findUnique({
      where: { code: dto.code },
    });
    if (existing) {
      throw new BadRequestException('Discount code already exists');
    }

    // Validate dates
    if (dto.startDate >= dto.endDate) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Determine initial status
    const isActive = dto.requiresApproval ? false : true;

    const discount = await this.prisma.discount.create({
      data: {
        code: dto.code,
        name: dto.name,
        type: dto.type,
        description: dto.description,
        value: dto.value,
        isPercentage: dto.isPercentage,
        applicableGrades: dto.applicableGrades || [],
        applicableFees: dto.applicableFees || [],
        maxAmount: dto.maxAmount,
        startDate: dto.startDate,
        endDate: dto.endDate,
        isActive,
        approvedById: dto.approvedById,
        approvedAt: dto.approvedById ? new Date() : null,
        usageLimit: dto.usageLimit,
        usageCount: 0,
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.createdById,
        action: 'CREATE',
        entity: 'Discount',
        entityId: discount.id,
        newData: {
          code: dto.code,
          name: dto.name,
          type: dto.type,
          value: dto.value,
          isPercentage: dto.isPercentage,
          isActive,
        },
      },
    });

    return discount;
  }

  /**
   * Get discount by ID
   */
  async getDiscountById(
    id: string,
  ): Promise<DiscountWithRelations> {
    const discount = await this.prisma.discount.findUnique({
      where: { id },
      include: {
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        invoiceDiscounts: {
          include: {
            invoice: {
              include: {
                student: {
                  include: {
                    user: {
                      select: { id: true, firstName: true, lastName: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!discount) {
      throw new NotFoundException('Discount not found');
    }

    return discount;
  }

  /**
   * Get discounts with filters and pagination
   */
  async getDiscounts(
    filters: {
      type?: DiscountType;
      isActive?: boolean;
      code?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: DiscountWithRelations[]; total: number; page: number; limit: number }> {
    const {
      type,
      isActive,
      code,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (type) where.type = type;
    if (isActive !== undefined) where.isActive = isActive;
    if (code) where.code = { contains: code, mode: 'insensitive' };

    const [data, total] = await Promise.all([
      this.prisma.discount.findMany({
        where,
        include: {
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          invoiceDiscounts: {
            include: {
              invoice: {
                include: {
                  student: {
                    include: {
                      user: {
                        select: { id: true, firstName: true, lastName: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.discount.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Approve a discount
   */
  async approveDiscount(
    id: string,
    approvedById: string,
    userRole: UserRole,
  ): Promise<Discount> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'ACCOUNTANT'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can approve discounts');
    }

    const discount = await this.prisma.discount.findUnique({
      where: { id },
    });

    if (!discount) {
      throw new NotFoundException('Discount not found');
    }

    if (discount.isActive) {
      throw new BadRequestException('Discount is already active');
    }

    const updated = await this.prisma.discount.update({
      where: { id },
      data: {
        isActive: true,
        approvedById,
        approvedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: approvedById,
        action: 'UPDATE',
        entity: 'Discount',
        entityId: id,
        oldData: { isActive: false },
        newData: { isActive: true, approvedById, approvedAt: new Date() },
      },
    });

    return updated;
  }

  /**
   * Apply discount to invoice
   */
  async applyDiscountToInvoice(
    dto: ApplyDiscountDto,
  ): Promise<InvoiceDiscount> {
    const discount = await this.prisma.discount.findUnique({
      where: { id: dto.discountId },
    });

    if (!discount) {
      throw new NotFoundException('Discount not found');
    }

    if (!discount.isActive) {
      throw new BadRequestException('Discount is not active');
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: dto.invoiceId },
      include: { student: { include: { gradeLevel: true } }, discounts: { include: { discount: true } } },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (!this.isDiscountValid(discount, invoice)) {
      throw new BadRequestException('Discount is not valid for this invoice');
    }

    // Check if discount already applied to this invoice
    const existing = await this.prisma.invoiceDiscount.findUnique({
      where: {
        invoiceId_discountId: {
          invoiceId: dto.invoiceId,
          discountId: dto.discountId,
        },
      },
    });

    if (existing) {
      throw new BadRequestException('Discount already applied to this invoice');
    }

    // Calculate discount amount
    const baseAmount = invoice.totalAmount;
    const discountAmount = this.calculateDiscountAmount(discount, baseAmount);

    // Check if invoice would go negative
    const existingDiscounts = invoice.discounts.reduce((sum, d) => sum + d.amount, 0);
    if (existingDiscounts + discountAmount > invoice.totalAmount) {
      throw new BadRequestException('Total discounts would exceed invoice amount');
    }

    // Apply discount
    const invoiceDiscount = await this.prisma.invoiceDiscount.create({
      data: {
        invoiceId: dto.invoiceId,
        discountId: dto.discountId,
        amount: discountAmount,
        appliedById: dto.appliedById,
      },
    });

    // Update discount usage count
    await this.prisma.discount.update({
      where: { id: dto.discountId },
      data: {
        usageCount: { increment: 1 },
      },
    });

    // Update invoice discount total
    const newDiscountTotal = existingDiscounts + discountAmount;
    await this.prisma.invoice.update({
      where: { id: dto.invoiceId },
      data: {
        discount: newDiscountTotal,
        totalAmount: invoice.amount + invoice.tax - newDiscountTotal,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.appliedById,
        action: 'CREATE',
        entity: 'InvoiceDiscount',
        entityId: invoiceDiscount.id,
        newData: {
          invoiceId: dto.invoiceId,
          discountId: dto.discountId,
          amount: discountAmount,
        },
      },
    });

    return invoiceDiscount;
  }

  /**
   * Get discount statistics
   */
  async getDiscountStatistics(): Promise<{
    total: number;
    active: number;
    inactive: number;
    byType: { type: DiscountType; count: number }[];
    totalUsage: number;
  }> {
    const [total, active, inactive, allDiscounts] = await Promise.all([
      this.prisma.discount.count(),
      this.prisma.discount.count({ where: { isActive: true } }),
      this.prisma.discount.count({ where: { isActive: false } }),
      this.prisma.discount.findMany({
        select: { type: true, usageCount: true, isActive: true },
      }),
    ]);

    const typeStats = new Map<DiscountType, { count: number }>();

    for (const d of allDiscounts) {
      const stats = typeStats.get(d.type) || { count: 0 };
      stats.count++;
      typeStats.set(d.type, stats);
    }

    const totalUsage = allDiscounts.reduce((sum, d) => sum + d.usageCount, 0);

    return {
      total,
      active,
      inactive,
      byType: Array.from(typeStats.entries()).map(([type, stats]) => ({
        type,
        ...stats,
      })),
      totalUsage,
    };
  }
}