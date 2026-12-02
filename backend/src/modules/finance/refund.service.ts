import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  RefundStatus,
  Refund,
  Payment,
  Invoice,
  Student,
  User,
  Parent,
  PaymentMethod,
} from '@prisma/client';

export interface CreateRefundDto {
  paymentId: string;
  amount: number;
  reason: string;
  requestedById: string;
}

export interface ApproveRefundDto {
  id: string;
  approvedById: string;
  userRole: UserRole;
}

export interface RejectRefundDto {
  id: string;
  rejectedById: string;
  userRole: UserRole;
  rejectionReason: string;
}

export interface ProcessRefundDto {
  id: string;
  processedById: string;
  userRole: UserRole;
  refundMethod?: PaymentMethod;
  refundReference?: string;
}

export interface CancelRefundDto {
  id: string;
  cancelledById: string;
  userRole: UserRole;
}

export interface RefundWithRelations extends Refund {
  payment: Payment & {
    invoice: Invoice & {
      student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
    };
  };
  invoice: Invoice;
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  parent?: Parent | null;
  requestedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  processedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

@Injectable()
export class RefundService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // REFUND METHODS
  // ============================================

  /**
   * Create a refund request
   */
  async createRefund(
    dto: CreateRefundDto,
  ): Promise<Refund> {
    // Validate payment exists
    const payment = await this.prisma.payment.findUnique({
      where: { id: dto.paymentId },
      include: { invoice: true, refund: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.refund) {
      throw new BadRequestException('Refund already exists for this payment');
    }

    // Validate amount doesn't exceed payment amount
    if (dto.amount > payment.amount) {
      throw new BadRequestException(`Refund amount (${dto.amount}) exceeds payment amount (${payment.amount})`);
    }

    const refund = await this.prisma.refund.create({
      data: {
        paymentId: dto.paymentId,
        invoiceId: payment.invoiceId,
        studentId: payment.invoice.studentId,
        parentId: payment.invoice.parentId,
        amount: dto.amount,
        reason: dto.reason,
        status: 'REQUESTED',
        requestedById: dto.requestedById,
        requestedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.requestedById,
        action: 'CREATE',
        entity: 'Refund',
        entityId: refund.id,
        newData: {
          paymentId: dto.paymentId,
          amount: dto.amount,
          reason: dto.reason,
          status: 'REQUESTED',
        },
      },
    });

    return refund;
  }

  /**
   * Get refund by ID
   */
  async getRefundById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<RefundWithRelations> {
    const refund = await this.prisma.refund.findUnique({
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
        parent: true,
        requestedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        processedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || refund.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own refunds');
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
        where: { parentId: parent.id, studentId: refund.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s refunds');
      }
    } else if (userRole === 'TEACHER') {
      throw new ForbiddenException('Teachers cannot access refunds');
    }

    return refund;
  }

  /**
   * Get refunds with filters and pagination
   */
  async getRefunds(
    userId: string,
    userRole: UserRole,
    filters: {
      paymentId?: string;
      studentId?: string;
      status?: RefundStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: RefundWithRelations[]; total: number; page: number; limit: number }> {
    const {
      paymentId,
      studentId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (paymentId) where.paymentId = paymentId;
    if (status) where.status = status;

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
      throw new ForbiddenException('Teachers cannot access refunds');
    }

    const [data, total] = await Promise.all([
      this.prisma.refund.findMany({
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
          parent: true,
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          processedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { requestedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.refund.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Approve a refund request
   */
  async approveRefund(
    dto: ApproveRefundDto,
  ): Promise<Refund> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can approve refunds');
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: dto.id },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.status !== 'REQUESTED') {
      throw new BadRequestException(`Can only approve requested refunds. Current status: ${refund.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id: dto.id },
      data: {
        status: 'APPROVED',
        approvedById: dto.approvedById,
        approvedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.approvedById,
        action: 'UPDATE',
        entity: 'Refund',
        entityId: dto.id,
        oldData: { status: refund.status },
        newData: { status: 'APPROVED', approvedById: dto.approvedById, approvedAt: new Date() },
      },
    });

    return updated;
  }

  /**
   * Reject a refund request
   */
  async rejectRefund(
    dto: RejectRefundDto,
  ): Promise<Refund> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can reject refunds');
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: dto.id },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.status !== 'REQUESTED') {
      throw new BadRequestException(`Can only reject requested refunds. Current status: ${refund.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id: dto.id },
      data: {
        status: 'REJECTED',
        approvedById: dto.rejectedById,
        approvedAt: new Date(),
        rejectionReason: dto.rejectionReason,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.rejectedById,
        action: 'UPDATE',
        entity: 'Refund',
        entityId: dto.id,
        oldData: { status: refund.status },
        newData: { status: 'REJECTED', rejectionReason: dto.rejectionReason },
      },
    });

    return updated;
  }

  /**
   * Process an approved refund (mark as completed)
   */
  async processRefund(
    dto: ProcessRefundDto,
  ): Promise<Refund> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can process refunds');
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: dto.id },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.status !== 'APPROVED') {
      throw new BadRequestException(`Can only process approved refunds. Current status: ${refund.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id: dto.id },
      data: {
        status: 'PROCESSED',
        processedById: dto.processedById,
        processedAt: new Date(),
        refundMethod: dto.refundMethod,
        refundReference: dto.refundReference,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.processedById,
        action: 'UPDATE',
        entity: 'Refund',
        entityId: dto.id,
        oldData: { status: refund.status },
        newData: {
          status: 'PROCESSED',
          processedById: dto.processedById,
          processedAt: new Date(),
          refundMethod: dto.refundMethod,
          refundReference: dto.refundReference,
        },
      },
    });

    return updated;
  }

  /**
   * Cancel a refund request
   */
  async cancelRefund(
    dto: CancelRefundDto,
  ): Promise<Refund> {
    if (!['ADMIN', 'ACCOUNTANT', 'CASHIER'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, accountants, and cashiers can cancel refunds');
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: dto.id },
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (!['REQUESTED', 'APPROVED'].includes(refund.status)) {
      throw new BadRequestException(`Can only cancel requested or approved refunds. Current status: ${refund.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id: dto.id },
      data: {
        status: 'CANCELLED',
        // Note: Prisma schema doesn't have cancelledById/cancelledAt fields
        // We'll use approvedById/approvedAt for tracking
        approvedById: dto.cancelledById,
        approvedAt: new Date(),
        rejectionReason: 'Cancelled by staff',
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.cancelledById,
        action: 'UPDATE',
        entity: 'Refund',
        entityId: dto.id,
        oldData: { status: refund.status },
        newData: { status: 'CANCELLED', cancelledById: dto.cancelledById },
      },
    });

    return updated;
  }

  /**
   * Get refund statistics
   */
  async getRefundStatistics(filters: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
    total: number;
    requested: number;
    approved: number;
    rejected: number;
    processed: number;
    cancelled: number;
    totalAmount: number;
    processedAmount: number;
  }> {
    const where: Record<string, unknown> = {};
    if (filters.startDate || filters.endDate) {
      const requestedAtFilter: Record<string, Date> = {};
      if (filters.startDate) requestedAtFilter.gte = filters.startDate;
      if (filters.endDate) requestedAtFilter.lte = filters.endDate;
      where.requestedAt = requestedAtFilter;
    }

    const baseWhere = { ...where };
    const [total, requested, approved, rejected, processed, cancelled, allRefunds] = await Promise.all([
      this.prisma.refund.count({ where: baseWhere }),
      this.prisma.refund.count({ where: { ...baseWhere, status: 'REQUESTED' } }),
      this.prisma.refund.count({ where: { ...baseWhere, status: 'APPROVED' } }),
      this.prisma.refund.count({ where: { ...baseWhere, status: 'REJECTED' } }),
      this.prisma.refund.count({ where: { ...baseWhere, status: 'PROCESSED' } }),
      this.prisma.refund.count({ where: { ...baseWhere, status: 'CANCELLED' } }),
      this.prisma.refund.findMany({
        where: baseWhere,
        select: { amount: true, status: true },
      }),
    ]);

    const totalAmount = allRefunds.reduce((sum, r) => sum + r.amount, 0);
    const processedAmount = allRefunds
      .filter((r) => r.status === 'PROCESSED')
      .reduce((sum, r) => sum + r.amount, 0);

    return {
      total,
      requested,
      approved,
      rejected,
      processed,
      cancelled,
      totalAmount,
      processedAmount,
    };
  }
}