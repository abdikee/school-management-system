import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  Reversal,
  Payment,
  Invoice,
  Student,
  User,
  Parent,
} from '@prisma/client';

export interface CreateReversalDto {
  paymentId: string;
  reason: string;
  reversedById: string;
  notes?: string;
}

export interface ApproveReversalDto {
  id: string;
  approvedById: string;
  userRole: UserRole;
}

export interface ReversalWithRelations extends Reversal {
  payment: Payment & {
    invoice: Invoice & {
      student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
    };
  };
  invoice: Invoice;
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  reversedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

@Injectable()
export class ReversalService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // REVERSAL METHODS
  // ============================================

  /**
   * Create a payment reversal
   */
  async createReversal(
    dto: CreateReversalDto,
  ): Promise<Reversal> {
    // Validate payment exists
    const payment = await this.prisma.payment.findUnique({
      where: { id: dto.paymentId },
      include: { invoice: true, reversal: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.reversal) {
      throw new BadRequestException('Reversal already exists for this payment');
    }

    // Create the reversal
    const reversal = await this.prisma.reversal.create({
      data: {
        paymentId: dto.paymentId,
        invoiceId: payment.invoiceId,
        studentId: payment.invoice.studentId,
        reason: dto.reason,
        reversedById: dto.reversedById,
        reversedAt: new Date(),
        notes: dto.notes,
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.reversedById,
        action: 'CREATE',
        entity: 'Reversal',
        entityId: reversal.id,
        newData: {
          paymentId: dto.paymentId,
          amount: payment.amount,
          reason: dto.reason,
          reversedById: dto.reversedById,
        },
      },
    });

    return reversal;
  }

  /**
   * Get reversal by ID
   */
  async getReversalById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<ReversalWithRelations> {
    const reversal = await this.prisma.reversal.findUnique({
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
        invoice: true,
        student: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        reversedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!reversal) {
      throw new NotFoundException('Reversal not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || reversal.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own reversals');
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
        where: { parentId: parent.id, studentId: reversal.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s reversals');
      }
    } else if (userRole === 'TEACHER') {
      throw new ForbiddenException('Teachers cannot access reversals');
    }

    return reversal;
  }

  /**
   * Get reversals with filters and pagination
   */
  async getReversals(
    userId: string,
    userRole: UserRole,
    filters: {
      paymentId?: string;
      studentId?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: ReversalWithRelations[]; total: number; page: number; limit: number }> {
    const {
      paymentId,
      studentId,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (paymentId) where.paymentId = paymentId;

    // Scope by role
    if (studentId) {
      where.studentId = studentId;
    } else if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student) {
        return { data: [], total: 0, page, limit };
      }
      where.studentId = student.id;
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!parent) {
        return { data: [], total: 0, page, limit };
      }
      const linkedStudents = await this.prisma.parentStudent.findMany({
        where: { parentId: parent.id },
        select: { studentId: true },
      });
      if (linkedStudents.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.studentId = { in: linkedStudents.map((ls) => ls.studentId) };
    } else if (userRole === 'TEACHER') {
      throw new ForbiddenException('Teachers cannot access reversals');
    }

    const [data, total] = await Promise.all([
      this.prisma.reversal.findMany({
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
          invoice: true,
          student: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
          reversedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { reversedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.reversal.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Approve a reversal
   */
  async approveReversal(
    dto: ApproveReversalDto,
  ): Promise<Reversal> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can approve reversals');
    }

    const reversal = await this.prisma.reversal.findUnique({
      where: { id: dto.id },
      include: { payment: true },
    });

    if (!reversal) {
      throw new NotFoundException('Reversal not found');
    }

    if (reversal.approvedAt) {
      throw new BadRequestException('Reversal is already approved');
    }

    const updated = await this.prisma.reversal.update({
      where: { id: dto.id },
      data: {
        approvedById: dto.approvedById,
        approvedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.approvedById,
        action: 'UPDATE',
        entity: 'Reversal',
        entityId: dto.id,
        oldData: { approvedAt: null },
        newData: { approvedById: dto.approvedById, approvedAt: new Date() },
      },
    });

    return updated;
  }

  /**
   * Get reversal statistics
   */
  async getReversalStatistics(filters: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
    total: number;
    pending: number;
    approved: number;
    totalAmount: number;
    reversedAmount: number;
  }> {
    const where: Record<string, unknown> = {};
    if (filters.startDate || filters.endDate) {
      const reversedAtFilter: Record<string, Date> = {};
      if (filters.startDate) reversedAtFilter.gte = filters.startDate;
      if (filters.endDate) reversedAtFilter.lte = filters.endDate;
      where.reversedAt = reversedAtFilter;
    }

    const baseWhere = { ...where };
    const [total, allReversals] = await Promise.all([
      this.prisma.reversal.count({ where: baseWhere }),
      this.prisma.reversal.findMany({
        where: baseWhere,
        include: {
          payment: {
            select: { amount: true },
          },
        },
      }),
    ]);

    const totalAmount = allReversals.reduce((sum, r) => sum + (r.payment?.amount || 0), 0);
    const reversedAmount = allReversals
      .filter((r) => r.approvedAt)
      .reduce((sum, r) => sum + (r.payment?.amount || 0), 0);
    const approved = allReversals.filter((r) => r.approvedAt).length;
    const pending = allReversals.filter((r) => !r.approvedAt).length;

    return {
      total,
      pending,
      approved,
      totalAmount,
      reversedAmount,
    };
  }
}