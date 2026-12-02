import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  PaymentIdempotencyStatus,
  PaymentIdempotencyKey,
  Payment,
  Invoice,
  User,
  Student,
  PaymentMethod,
} from '@prisma/client';

export interface CreateIdempotencyKeyDto {
  invoiceId?: string;
  studentId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  expiresAt: Date;
}

export interface CompleteIdempotencyKeyDto {
  key: string;
  paymentId: string;
  errorMessage?: string;
}

export interface IdempotencyKeyWithRelations extends PaymentIdempotencyKey {
  invoice?: Invoice | null;
  payment?: Payment | null;
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
}

@Injectable()
export class PaymentIdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // IDEMPOTENCY METHODS
  // ============================================

  /**
   * Check if idempotency key exists and return cached response
   */
  async checkIdempotency(
    key: string,
  ): Promise<{ exists: boolean; paymentId?: string; status?: PaymentIdempotencyStatus; errorMessage?: string }> {
    const idempotencyKey = await this.prisma.paymentIdempotencyKey.findUnique({
      where: { key },
    });

    if (!idempotencyKey) {
      return { exists: false };
    }

    // Check if key has expired
    if (new Date() > idempotencyKey.expiresAt) {
      // Key expired, delete it
      await this.prisma.paymentIdempotencyKey.delete({
        where: { id: idempotencyKey.id },
      });
      return { exists: false };
    }

    return {
      exists: true,
      paymentId: idempotencyKey.paymentId || undefined,
      status: idempotencyKey.status,
      errorMessage: idempotencyKey.errorMessage || undefined,
    };
  }

  /**
   * Create idempotency key before processing payment
   */
  async createIdempotencyKey(
    dto: CreateIdempotencyKeyDto,
  ): Promise<PaymentIdempotencyKey> {
    // Validate invoice if provided
    if (dto.invoiceId) {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
      });
      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }
    }

    // Validate student
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Generate unique key
    const key = this.generateIdempotencyKey();

    const idempotencyKey = await this.prisma.paymentIdempotencyKey.create({
      data: {
        key,
        invoiceId: dto.invoiceId,
        studentId: dto.studentId,
        amount: dto.amount,
        method: dto.method,
        reference: dto.reference,
        status: 'PROCESSING',
        expiresAt: dto.expiresAt,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entity: 'PaymentIdempotencyKey',
        entityId: idempotencyKey.id,
        newData: {
          key,
          invoiceId: dto.invoiceId,
          studentId: dto.studentId,
          amount: dto.amount,
          method: dto.method,
          status: 'PROCESSING',
        },
      },
    });

    return idempotencyKey;
  }

  /**
   * Complete idempotency key with payment result
   */
  async completeIdempotencyKey(
    dto: CompleteIdempotencyKeyDto,
  ): Promise<PaymentIdempotencyKey> {
    const idempotencyKey = await this.prisma.paymentIdempotencyKey.findUnique({
      where: { key: dto.key },
    });

    if (!idempotencyKey) {
      throw new NotFoundException('Idempotency key not found');
    }

    if (idempotencyKey.status === 'COMPLETED' || idempotencyKey.status === 'FAILED') {
      // Already completed
      return idempotencyKey;
    }

    // Check if expired
    if (new Date() > idempotencyKey.expiresAt) {
      throw new BadRequestException('Idempotency key has expired');
    }

    const status = dto.errorMessage ? 'FAILED' : 'COMPLETED';

    const updated = await this.prisma.paymentIdempotencyKey.update({
      where: { id: idempotencyKey.id },
      data: {
        paymentId: dto.paymentId,
        status,
        errorMessage: dto.errorMessage,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        entity: 'PaymentIdempotencyKey',
        entityId: idempotencyKey.id,
        oldData: { status: idempotencyKey.status, paymentId: null },
        newData: { status, paymentId: dto.paymentId, errorMessage: dto.errorMessage },
      },
    });

    return updated;
  }

  /**
   * Get idempotency key by ID
   */
  async getIdempotencyKeyById(
    id: string,
  ): Promise<IdempotencyKeyWithRelations> {
    const idempotencyKey = await this.prisma.paymentIdempotencyKey.findUnique({
      where: { id },
      include: {
        invoice: true,
        payment: true,
        student: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    });

    if (!idempotencyKey) {
      throw new NotFoundException('Idempotency key not found');
    }

    return idempotencyKey;
  }

  /**
   * Get idempotency keys with filters and pagination
   */
  async getIdempotencyKeys(
    filters: {
      studentId?: string;
      invoiceId?: string;
      paymentId?: string;
      status?: PaymentIdempotencyStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: IdempotencyKeyWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      invoiceId,
      paymentId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (invoiceId) where.invoiceId = invoiceId;
    if (paymentId) where.paymentId = paymentId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.paymentIdempotencyKey.findMany({
        where,
        include: {
          invoice: true,
          payment: true,
          student: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.paymentIdempotencyKey.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Clean up expired idempotency keys
   */
  async cleanupExpiredKeys(
    deletedById: string,
  ): Promise<{ deleted: number }> {
    const result = await this.prisma.paymentIdempotencyKey.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: deletedById,
        action: 'DELETE',
        entity: 'PaymentIdempotencyKey',
        newData: { deletedCount: result.count, cutoffDate: new Date() },
      },
    });

    return { deleted: result.count };
  }

  /**
   * Generate a secure idempotency key
   */
  generateIdempotencyKey(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 15);
    return `idem_${timestamp}_${randomPart}`;
  }
}