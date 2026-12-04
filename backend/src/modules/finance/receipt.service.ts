import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  ReceiptStatus,
  Receipt,
  Payment,
  Invoice,
  Student,
  User,
  Parent,
} from '@prisma/client';

export interface CreateReceiptDto {
  paymentId: string;
  receiptNumber?: string;
  notes?: string;
  createdById: string;
}

export interface VoidReceiptDto {
  id: string;
  voidedById: string;
  userRole: UserRole;
  voidReason: string;
}

export interface ReceiptWithRelations extends Receipt {
  payment: Payment & {
    invoice: Invoice & {
      student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
    };
  };
  voidedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  receivedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  parent?: Parent | null;
}

@Injectable()
export class ReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Generate unique receipt number
   */
  private async generateReceiptNumber(): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    // Get count of receipts today
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const count = await this.prisma.receipt.count({
      where: {
        createdAt: {
          gte: startOfDay,
          lt: endOfDay,
        },
      },
    });

    const sequence = String(count + 1).padStart(4, '0');
    return `RCT-${year}${month}${day}-${sequence}`;
  }

  // ============================================
  // RECEIPT METHODS
  // ============================================

  /**
   * Create a receipt for a payment
   */
  async createReceipt(
    dto: CreateReceiptDto,
  ): Promise<Receipt> {
    // Validate payment exists
    const payment = await this.prisma.payment.findUnique({
      where: { id: dto.paymentId },
      include: { invoice: true, receipt: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.receipt) {
      throw new BadRequestException('Receipt already exists for this payment');
    }

    // Generate receipt number if not provided
    const receiptNumber = dto.receiptNumber || await this.generateReceiptNumber();

    // Check for duplicate receipt number
    const existingReceipt = await this.prisma.receipt.findUnique({
      where: { receiptNumber },
    });
    if (existingReceipt) {
      throw new BadRequestException('Receipt number already exists');
    }

    const receipt = await this.prisma.receipt.create({
      data: {
        paymentId: dto.paymentId,
        receiptNumber,
        studentId: payment.invoice.studentId,
        parentId: payment.invoice.parentId,
        amount: payment.amount,
        paymentMethod: payment.method,
        receivedById: dto.createdById,
        status: 'ISSUED',
        receivedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.createdById,
        action: 'CREATE',
        entity: 'Receipt',
        entityId: receipt.id,
        newData: {
          paymentId: dto.paymentId,
          receiptNumber,
          amount: payment.amount,
          status: 'ISSUED',
        },
      },
    });

    return receipt;
  }

  /**
   * Get receipt by ID
   */
  async getReceiptById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<ReceiptWithRelations> {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id },
      include: {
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
        voidedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        receivedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        student: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        parent: true,
      },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || receipt.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own receipts');
      }
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!parent) {
        throw new ForbiddenException('Parent profile not found');
      }
      const isLinked = await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId: receipt.studentId, isVerified: true },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s receipts');
      }
    }

    return receipt;
  }

  /**
   * Get receipts with filters and pagination
   */
  async getReceipts(
    userId: string,
    userRole: UserRole,
    filters: {
      paymentId?: string;
      studentId?: string;
      status?: ReceiptStatus;
      startDate?: Date;
      endDate?: Date;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: ReceiptWithRelations[]; total: number; page: number; limit: number }> {
    const {
      paymentId,
      studentId,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (paymentId) where.paymentId = paymentId;
    if (status) where.status = status;
    if (startDate || endDate) {
      const createdAtFilter: Record<string, Date> = {};
      if (startDate) createdAtFilter.gte = startDate;
      if (endDate) createdAtFilter.lte = endDate;
      where.createdAt = createdAtFilter;
    }

    let scopedStudentIds: string[] | undefined;
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student) {
        throw new ForbiddenException('Student profile not found');
      }
      scopedStudentIds = [student.id];
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!parent) {
        throw new ForbiddenException('Parent profile not found');
      }
      const linkedStudents = await this.prisma.parentStudent.findMany({
        where: { parentId: parent.id, isVerified: true },
        select: { studentId: true },
      });
      scopedStudentIds = linkedStudents.map((ls) => ls.studentId);
    }

    if (scopedStudentIds) {
      if (studentId && !scopedStudentIds.includes(studentId)) {
        throw new ForbiddenException('You do not have access to this student record');
      }
      where.studentId = studentId || { in: scopedStudentIds };
    } else if (studentId) {
      where.studentId = studentId;
    }

    const [data, total] = await Promise.all([
      this.prisma.receipt.findMany({
        where,
        include: {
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
          voidedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          receivedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          student: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
          parent: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.receipt.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Void a receipt
   */
  async voidReceipt(
    dto: VoidReceiptDto,
  ): Promise<Receipt> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can void receipts');
    }

    const receipt = await this.prisma.receipt.findUnique({
      where: { id: dto.id },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }

    if (receipt.status === 'VOIDED') {
      throw new BadRequestException('Receipt is already voided');
    }

    if (receipt.status === 'REPLACED') {
      throw new BadRequestException('Cannot void a replaced receipt');
    }

    const updated = await this.prisma.receipt.update({
      where: { id: dto.id },
      data: {
        status: 'VOIDED',
        voidedById: dto.voidedById,
        voidedAt: new Date(),
        voidReason: dto.voidReason,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.voidedById,
        action: 'UPDATE',
        entity: 'Receipt',
        entityId: dto.id,
        oldData: { status: receipt.status },
        newData: { status: 'VOIDED', voidReason: dto.voidReason },
      },
    });

    return updated;
  }

  /**
   * Replace a voided receipt (re-issue)
   */
  async replaceReceipt(
    voidedReceiptId: string,
    createdById: string,
    notes?: string,
  ): Promise<Receipt> {
    const voidedReceipt = await this.prisma.receipt.findUnique({
      where: { id: voidedReceiptId },
    });

    if (!voidedReceipt) {
      throw new NotFoundException('Original receipt not found');
    }

    if (voidedReceipt.status !== 'VOIDED') {
      throw new BadRequestException('Can only replace voided receipts');
    }

    // Create new receipt for the same payment
    const newReceipt = await this.createReceipt({
      paymentId: voidedReceipt.paymentId,
      notes: notes || `Replacement for voided receipt ${voidedReceipt.receiptNumber}`,
      createdById,
    });

    // Mark old receipt as replaced
    await this.prisma.receipt.update({
      where: { id: voidedReceiptId },
      data: {
        status: 'REPLACED',
        pdfUrl: newReceipt.receiptNumber, // Using pdfUrl to store replacement reference
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: createdById,
        action: 'UPDATE',
        entity: 'Receipt',
        entityId: voidedReceiptId,
        oldData: { status: 'VOIDED' },
        newData: { status: 'REPLACED', replacedById: newReceipt.id },
      },
    });

    return newReceipt;
  }

  /**
   * Get receipt statistics
   */
  async getReceiptStatistics(filters: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
    total: number;
    issued: number;
    voided: number;
    replaced: number;
    totalAmount: number;
    byPaymentMethod: { method: string; count: number; amount: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (filters.startDate || filters.endDate) {
      const createdAtFilter: Record<string, Date> = {};
      if (filters.startDate) createdAtFilter.gte = filters.startDate;
      if (filters.endDate) createdAtFilter.lte = filters.endDate;
      where.createdAt = createdAtFilter;
    }

    const baseWhere = { ...where };
    const [total, issued, voided, replaced, allReceipts] = await Promise.all([
      this.prisma.receipt.count({ where: baseWhere }),
      this.prisma.receipt.count({ where: { ...baseWhere, status: 'ISSUED' } }),
      this.prisma.receipt.count({ where: { ...baseWhere, status: 'VOIDED' } }),
      this.prisma.receipt.count({ where: { ...baseWhere, status: 'REPLACED' } }),
      this.prisma.receipt.findMany({
        where: baseWhere,
        select: { amount: true, paymentMethod: true, status: true },
      }),
    ]);

    const methodStats = new Map<string, { count: number; amount: number }>();

    for (const r of allReceipts) {
      if (r.status !== 'ISSUED') continue;
      const stats = methodStats.get(r.paymentMethod) || { count: 0, amount: 0 };
      stats.count++;
      stats.amount += r.amount;
      methodStats.set(r.paymentMethod, stats);
    }

    const totalAmount = allReceipts
      .filter((r) => r.status === 'ISSUED')
      .reduce((sum, r) => sum + r.amount, 0);

    return {
      total,
      issued,
      voided,
      replaced,
      totalAmount,
      byPaymentMethod: Array.from(methodStats.entries()).map(([method, stats]) => ({
        method,
        ...stats,
      })),
    };
  }
}