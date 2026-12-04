import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  Prisma,
  FeeFrequency,
  InvoiceStatus,
  NotificationType,
  PaymentMethod,
} from '@prisma/client';
import { createInAppNotifications } from '../../common/utils/in-app-notifications';

interface CreateFeeStructureInput {
  name: string;
  description?: string;
  amount: number;
  frequency: FeeFrequency;
  gradeLevelId?: string;
  academicYearId: string;
  schoolId: string;
  dueDay?: number;
  isActive?: boolean;
  isOptional?: boolean;
}

interface CreateInvoiceInput {
  studentId: string;
  parentId?: string;
  feeStructureId: string;
  academicYearId: string;
  amount: number;
  discount?: number;
  tax?: number;
  dueDate: Date;
  description?: string;
}

interface RecordPaymentInput {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  transactionId?: string;
  reference?: string;
  paidAt?: Date;
  recordedById: string;
  notes?: string;
  receiptUrl?: string;
  idempotencyKey?: string;
}

interface BulkGenerateInvoicesInput {
  feeStructureId: string;
  academicYearId: string;
  studentIds: string[];
  dueDate: Date;
}

interface GenerateInvoicesInput {
  feeStructureId: string;
  classId?: string;
  studentIds?: string[];
  academicYearId?: string;
  dueDate?: string;
}

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // FEE STRUCTURE OPERATIONS
  // ============================================

  async createFeeStructure(data: CreateFeeStructureInput) {
    // Validate academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: data.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate school exists
    const school = await this.prisma.school.findUnique({
      where: { id: data.schoolId },
    });
    if (!school) {
      throw new NotFoundException('School not found');
    }

    // Validate grade level if provided
    if (data.gradeLevelId) {
      const gradeLevel = await this.prisma.gradeLevel.findUnique({
        where: { id: data.gradeLevelId },
      });
      if (!gradeLevel) {
        throw new NotFoundException('Grade level not found');
      }
      if (gradeLevel.schoolId !== data.schoolId) {
        throw new BadRequestException('Grade level does not belong to this school');
      }
    }

    return this.prisma.feeStructure.create({
      data: {
        ...data,
        dueDay: data.dueDay ?? 1,
        isActive: data.isActive ?? true,
        isOptional: data.isOptional ?? false,
      },
      include: {
        gradeLevel: true,
        academicYear: true,
        school: true,
      },
    });
  }

  async getFeeStructures(params: {
    skip?: number;
    take?: number;
    schoolId?: string;
    academicYearId?: string;
    gradeLevelId?: string;
    isActive?: boolean;
  } = {}) {
    const { skip, take, schoolId, academicYearId, gradeLevelId, isActive } = params;

    const where: Prisma.FeeStructureWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (isActive !== undefined) where.isActive = isActive;

    const [data, total] = await Promise.all([
      this.prisma.feeStructure.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          gradeLevel: true,
          academicYear: true,
          school: true,
          _count: { select: { invoices: true } },
        },
      }),
      this.prisma.feeStructure.count({ where }),
    ]);

    return { data, total };
  }

  async getFeeStructureById(id: string) {
    const feeStructure = await this.prisma.feeStructure.findUnique({
      where: { id },
      include: {
        gradeLevel: true,
        academicYear: true,
        school: true,
        invoices: {
          include: {
            student: { include: { user: true } },
            parent: { include: { user: true } },
            payments: true,
          },
        },
      },
    });

    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }
    return feeStructure;
  }

  async updateFeeStructure(id: string, data: Prisma.FeeStructureUpdateInput) {
    return this.prisma.feeStructure.update({
      where: { id },
      data,
      include: {
        gradeLevel: true,
        academicYear: true,
        school: true,
      },
    });
  }

  async deleteFeeStructure(id: string) {
    const feeStructure = await this.prisma.feeStructure.findUnique({ where: { id } });
    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }

    const invoiceCount = await this.prisma.invoice.count({ where: { feeStructureId: id } });
    if (invoiceCount > 0) {
      throw new BadRequestException('Cannot delete fee structure with existing invoices');
    }

    return this.prisma.feeStructure.delete({ where: { id } });
  }

  // ============================================
  // INVOICE OPERATIONS
  // ============================================

  async createInvoice(data: CreateInvoiceInput) {
    // Validate student
    const student = await this.prisma.student.findUnique({
      where: { id: data.studentId },
      include: { parent: true, class: { include: { gradeLevel: true } } },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Validate fee structure
    const feeStructure = await this.prisma.feeStructure.findUnique({
      where: { id: data.feeStructureId },
    });
    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: data.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate parent if provided
    let parentId = data.parentId;
    if (parentId) {
      const parent = await this.prisma.parent.findUnique({ where: { id: parentId } });
      if (!parent) {
        throw new NotFoundException('Parent not found');
      }
      // Check if parent is linked to student
      const link = await this.prisma.parentStudent.findUnique({
        where: { parentId_studentId: { parentId, studentId: data.studentId } },
      });
      if (!link?.isVerified) {
        throw new BadRequestException('Parent must have a verified link to this student');
      }
    } else if (student.parentId) {
      const primaryLink = await this.prisma.parentStudent.findUnique({
        where: {
          parentId_studentId: { parentId: student.parentId, studentId: data.studentId },
        },
        select: { isVerified: true },
      });
      if (primaryLink?.isVerified) {
        parentId = student.parentId;
      }
    }

    // Calculate total amount
    const totalAmount = data.amount - (data.discount ?? 0) + (data.tax ?? 0);

    // Generate invoice number
    const count = await this.prisma.invoice.count();
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;

    // Check for existing invoice for same student/fee structure/academic year
    const existing = await this.prisma.invoice.findFirst({
      where: {
        studentId: data.studentId,
        feeStructureId: data.feeStructureId,
        academicYearId: data.academicYearId,
      },
    });
    if (existing) {
      throw new ConflictException('Invoice already exists for this student, fee structure, and academic year');
    }

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          ...data,
          parentId,
          totalAmount,
          invoiceNumber,
        },
        include: {
          student: { include: { user: true, class: true } },
          parent: { include: { user: true } },
          feeStructure: true,
        },
      });
      const recipients = [
        invoice.student.userId,
        ...(invoice.parent ? [invoice.parent.userId] : []),
      ];
      await createInAppNotifications(
        tx,
        recipients.map((userId) => ({
          userId,
          type: NotificationType.FEE_DUE,
          title: 'New school fee invoice',
          body: `Invoice ${invoice.invoiceNumber} is available for payment.`,
          data: { invoiceId: invoice.id, amount: invoice.totalAmount },
        })),
      );
      return invoice;
    });
  }

  async bulkGenerateInvoices(data: BulkGenerateInvoicesInput) {
    const { feeStructureId, academicYearId, studentIds, dueDate } = data;

    // Validate fee structure
    const feeStructure = await this.prisma.feeStructure.findUnique({
      where: { id: feeStructureId },
    });
    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate students
    const students = await this.prisma.student.findMany({
      where: { id: { in: studentIds } },
      include: { parent: true, class: { include: { gradeLevel: true } } },
    });

    if (students.length !== studentIds.length) {
      throw new NotFoundException('Some students not found');
    }

    const results = [];
    const errors = [];

    for (const student of students) {
      try {
        // Check if invoice already exists
        const existing = await this.prisma.invoice.findFirst({
          where: {
            studentId: student.id,
            feeStructureId,
            academicYearId,
          },
        });

        if (existing) {
          errors.push({ studentId: student.id, error: 'Invoice already exists' });
          continue;
        }

        // Determine parent
        let parentId = student.parentId;
        if (parentId) {
          const link = await this.prisma.parentStudent.findUnique({
          where: { parentId_studentId: { parentId, studentId: student.id } },
          select: { isVerified: true },
          });
          if (!link?.isVerified) parentId = null;
        }

        const totalAmount = feeStructure.amount + (feeStructure.isOptional ? 0 : 0); // Add tax if needed

        const count = await this.prisma.invoice.count();
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;

        const invoice = await this.prisma.$transaction(async (tx) => {
          const created = await tx.invoice.create({
            data: {
              invoiceNumber,
              studentId: student.id,
              parentId,
              feeStructureId,
              academicYearId,
              amount: feeStructure.amount,
              discount: 0,
              tax: 0,
              totalAmount,
              dueDate,
              description: feeStructure.description,
            },
            include: {
              student: { include: { user: true } },
              parent: { include: { user: true } },
              feeStructure: true,
            },
          });
          const recipients = [
            created.student.userId,
            ...(created.parent ? [created.parent.userId] : []),
          ];
          await createInAppNotifications(
            tx,
            recipients.map((userId) => ({
              userId,
              type: NotificationType.FEE_DUE,
              title: 'New school fee invoice',
              body: `Invoice ${created.invoiceNumber} is available for payment.`,
              data: { invoiceId: created.id, amount: created.totalAmount },
            })),
          );
          return created;
        });
        results.push(invoice);
      } catch (error) {
        errors.push({ studentId: student.id, error: error.message });
      }
    }

    return { generated: results.length, errors, invoices: results };
  }

  async generateInvoices(data: GenerateInvoicesInput) {
    const feeStructure = await this.prisma.feeStructure.findUnique({
      where: { id: data.feeStructureId },
    });
    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }

    let studentIds = data.studentIds;
    if (data.classId) {
      const students = await this.prisma.student.findMany({
        where: { classId: data.classId },
        select: { id: true },
      });
      studentIds = students.map((student) => student.id);
    }

    if (!studentIds?.length) {
      throw new BadRequestException('At least one student or class is required');
    }

    const dueDate = data.dueDate
      ? new Date(data.dueDate)
      : new Date(new Date().getFullYear(), new Date().getMonth(), feeStructure.dueDay);

    if (Number.isNaN(dueDate.getTime())) {
      throw new BadRequestException('Invalid due date');
    }

    return this.bulkGenerateInvoices({
      feeStructureId: data.feeStructureId,
      academicYearId: data.academicYearId ?? feeStructure.academicYearId,
      studentIds,
      dueDate,
    });
  }

  async getInvoices(params: {
    skip?: number;
    take?: number;
    studentId?: string;
    studentIds?: string[];
    parentId?: string;
    feeStructureId?: string;
    academicYearId?: string;
    status?: InvoiceStatus;
    dueDateFrom?: Date;
    dueDateTo?: Date;
  } = {}) {
    const { skip, take, studentId, studentIds, parentId, feeStructureId, academicYearId, status, dueDateFrom, dueDateTo } = params;

    const where: Prisma.InvoiceWhereInput = {};
    if (studentIds) {
      where.studentId = studentId ? studentId : { in: studentIds };
    } else if (studentId) {
      where.studentId = studentId;
    }
    if (parentId) where.parentId = parentId;
    if (feeStructureId) where.feeStructureId = feeStructureId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (status) where.status = status;
    if (dueDateFrom || dueDateTo) {
      where.dueDate = {};
      if (dueDateFrom) where.dueDate.gte = dueDateFrom;
      if (dueDateTo) where.dueDate.lte = dueDateTo;
    }

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        skip,
        take,
        where,
        orderBy: { dueDate: 'asc' },
        include: {
          student: { include: { user: true, class: true } },
          parent: { include: { user: true } },
          feeStructure: true,
          payments: { orderBy: { paidAt: 'desc' } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { data, total };
  }

  async getInvoiceById(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        student: { include: { user: true, class: { include: { gradeLevel: true } } } },
        parent: { include: { user: true } },
        feeStructure: true,
        payments: {
          orderBy: { paidAt: 'desc' },
          include: { recordedBy: true },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  async updateInvoice(id: string, data: Prisma.InvoiceUpdateInput) {
    return this.prisma.invoice.update({
      where: { id },
      data,
      include: {
        student: { include: { user: true } },
        parent: { include: { user: true } },
        feeStructure: true,
      },
    });
  }

  async deleteInvoice(id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const paymentCount = await this.prisma.payment.count({ where: { invoiceId: id } });
    if (paymentCount > 0) {
      throw new ConflictException('Cannot delete an invoice with recorded payments');
    }

    if (invoice.status === InvoiceStatus.PAID || invoice.status === InvoiceStatus.PARTIAL) {
      throw new ConflictException('Cannot delete an invoice with a paid or partially paid status');
    }

    return this.prisma.invoice.delete({ where: { id } });
  }

  async getOverdueInvoices(params: { schoolId?: string } = {}) {
    const where: Prisma.InvoiceWhereInput = {
      status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
      dueDate: { lt: new Date() },
    };

    if (params.schoolId) {
      where.student = { class: { gradeLevel: { schoolId: params.schoolId } } };
    }

    return this.prisma.invoice.findMany({
      where,
      orderBy: { dueDate: 'asc' },
      include: {
        student: { include: { user: true, class: true } },
        parent: { include: { user: true } },
        feeStructure: true,
      },
    });
  }

  // ============================================
  // PAYMENT OPERATIONS
  // ============================================

  async recordPayment(data: RecordPaymentInput) {
    if (!Number.isFinite(data.amount) || data.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const reference = data.reference?.trim() || undefined;
    const idempotencyKey = data.idempotencyKey?.trim();
    if (idempotencyKey && idempotencyKey.length > 200) {
      throw new BadRequestException('Idempotency key must be 200 characters or fewer');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const invoice = await tx.invoice.findUnique({
            where: { id: data.invoiceId },
            include: {
              student: {
                select: {
                  userId: true,
                  parentRelations: {
                    where: { isVerified: true },
                    select: { parent: { select: { userId: true } } },
                  },
                },
              },
            },
          });
          if (!invoice) {
            throw new NotFoundException('Invoice not found');
          }
          if (invoice.status === InvoiceStatus.CANCELLED) {
            throw new BadRequestException('Cannot record payment for cancelled invoice');
          }

          const recordedBy = await tx.user.findUnique({
            where: { id: data.recordedById },
            select: { id: true },
          });
          if (!recordedBy) {
            throw new NotFoundException('Recorded by user not found');
          }

          let idempotencyRecord = idempotencyKey
            ? await tx.paymentIdempotencyKey.findUnique({ where: { key: idempotencyKey } })
            : null;
          if (idempotencyRecord) {
            const sameRequest =
              idempotencyRecord.invoiceId === data.invoiceId &&
              idempotencyRecord.studentId === invoice.studentId &&
              idempotencyRecord.amount === data.amount &&
              idempotencyRecord.method === data.method &&
              idempotencyRecord.reference === (reference ?? null);
            if (!sameRequest) {
              throw new ConflictException('Idempotency key was already used for a different payment');
            }
            if (idempotencyRecord.status === 'COMPLETED' && idempotencyRecord.paymentId) {
              return tx.payment.findUniqueOrThrow({
                where: { id: idempotencyRecord.paymentId },
                include: { invoice: true, recordedBy: true, receipt: true },
              });
            }
            if (idempotencyRecord.expiresAt > new Date()) {
              throw new ConflictException('A payment request with this idempotency key is still processing');
            }
            await tx.paymentIdempotencyKey.delete({ where: { id: idempotencyRecord.id } });
            idempotencyRecord = null;
          }

          if (reference) {
            const duplicate = await tx.payment.findUnique({
              where: { reference },
              select: { id: true },
            });
            if (duplicate) {
              throw new ConflictException('Payment reference has already been recorded');
            }
          }

          const idempotency = idempotencyKey
            ? await tx.paymentIdempotencyKey.create({
                data: {
                  key: idempotencyKey,
                  invoiceId: invoice.id,
                  studentId: invoice.studentId,
                  amount: data.amount,
                  method: data.method,
                  reference,
                  status: 'PROCESSING',
                  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                },
              })
            : null;

          const payments = await tx.payment.findMany({
            where: { invoiceId: data.invoiceId },
            select: { amount: true },
          });
          const paidAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);
          const remaining = invoice.totalAmount - paidAmount;
          if (data.amount > remaining) {
            throw new BadRequestException(`Payment amount exceeds remaining balance of ${remaining}`);
          }

          const payment = await tx.payment.create({
            data: {
              invoiceId: data.invoiceId,
              amount: data.amount,
              method: data.method,
              transactionId: data.transactionId,
              reference,
              paidAt: data.paidAt ?? new Date(),
              recordedById: data.recordedById,
              notes: data.notes,
              receiptUrl: data.receiptUrl,
            },
          });

          const newPaidAmount = paidAmount + data.amount;
          const newStatus =
            newPaidAmount >= invoice.totalAmount
              ? InvoiceStatus.PAID
              : InvoiceStatus.PARTIAL;
          await tx.invoice.update({
            where: { id: data.invoiceId },
            data: {
              status: newStatus,
              paidAt: newStatus === InvoiceStatus.PAID ? new Date() : null,
            },
          });

          const receivedAt = new Date();
          const datePart = [
            receivedAt.getFullYear(),
            String(receivedAt.getMonth() + 1).padStart(2, '0'),
            String(receivedAt.getDate()).padStart(2, '0'),
          ].join('');
          await tx.receipt.create({
            data: {
              paymentId: payment.id,
              receiptNumber: `RCT-${datePart}-${payment.id}`,
              studentId: invoice.studentId,
              parentId: invoice.parentId,
              amount: payment.amount,
              paymentMethod: payment.method,
              receivedById: data.recordedById,
              receivedAt,
            },
          });

          if (idempotency) {
            await tx.paymentIdempotencyKey.update({
              where: { id: idempotency.id },
              data: { status: 'COMPLETED', paymentId: payment.id },
            });
          }

          const recipients = [
            invoice.student.userId,
            ...invoice.student.parentRelations.map(({ parent }) => parent.userId),
          ];
          await createInAppNotifications(
            tx,
            recipients.map((userId) => ({
              userId,
              type: NotificationType.PAYMENT_RECEIVED,
              title: 'Payment received',
              body: `A payment of ${data.amount.toFixed(2)} has been recorded.`,
              data: { invoiceId: invoice.id, paymentId: payment.id, amount: data.amount },
            })),
          );

          await tx.auditLog.create({
            data: {
              userId: data.recordedById,
              action: 'CREATE',
              entity: 'Payment',
              entityId: payment.id,
              newData: {
                invoiceId: invoice.id,
                amount: payment.amount,
                method: payment.method,
                reference,
                receiptNumber: `RCT-${datePart}-${payment.id}`,
              },
            },
          });

          return tx.payment.findUniqueOrThrow({
            where: { id: payment.id },
            include: { invoice: true, recordedBy: true, receipt: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        if (idempotencyKey) {
          const existing = await this.prisma.paymentIdempotencyKey.findUnique({
            where: { key: idempotencyKey },
          });
          if (existing?.status === 'COMPLETED' && existing.paymentId) {
            const sameRequest =
              existing.invoiceId === data.invoiceId &&
              existing.amount === data.amount &&
              existing.method === data.method &&
              existing.reference === (reference ?? null);
            if (!sameRequest) {
              throw new ConflictException('Idempotency key was already used for a different payment');
            }
            return this.getPaymentById(existing.paymentId);
          }
        }
        if (reference) {
          throw new ConflictException('Payment reference has already been recorded');
        }
      }
      throw error;
    }
  }

  async getPayments(params: {
    skip?: number;
    take?: number;
    invoiceId?: string;
    studentId?: string;
    studentIds?: string[];
    method?: PaymentMethod;
    paidAtFrom?: Date;
    paidAtTo?: Date;
    recordedById?: string;
  } = {}) {
    const { skip, take, invoiceId, studentId, studentIds, method, paidAtFrom, paidAtTo, recordedById } = params;

    const where: Prisma.PaymentWhereInput = {};
    if (invoiceId) where.invoiceId = invoiceId;
    if (method) where.method = method;
    if (recordedById) where.recordedById = recordedById;
    if (paidAtFrom || paidAtTo) {
      where.paidAt = {};
      if (paidAtFrom) where.paidAt.gte = paidAtFrom;
      if (paidAtTo) where.paidAt.lte = paidAtTo;
    }
    if (studentId || studentIds) {
      where.invoice = {
        studentId: studentId || (studentIds ? { in: studentIds } : undefined),
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        skip,
        take,
        where,
        orderBy: { paidAt: 'desc' },
        include: {
          invoice: {
            include: {
              student: { include: { user: true } },
              parent: { include: { user: true } },
              feeStructure: true,
            },
          },
          recordedBy: true,
          receipt: true,
        },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { data, total };
  }

  async getPaymentById(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        invoice: {
          include: {
            student: { include: { user: true, class: true } },
            parent: { include: { user: true } },
            feeStructure: true,
          },
        },
        recordedBy: true,
        receipt: true,
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }
    return payment;
  }

  async rejectPaymentDeletion(id: string): Promise<never> {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    throw new ConflictException('Payments cannot be deleted. Use an authorized refund or reversal workflow.');
  }

  // ============================================
  // FINANCE REPORTS & ANALYTICS
  // ============================================

  async getFinanceDashboard(schoolId: string, params: { academicYearId?: string } = {}) {
    const where: Prisma.InvoiceWhereInput = {};
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    if (schoolId) {
      where.student = { class: { gradeLevel: { schoolId } } };
    }

    const [
      totalInvoices,
      pendingInvoices,
      overdueInvoices,
      paidInvoices,
      partialInvoices,
      cancelledInvoices,
      totalRevenue,
      pendingRevenue,
      overdueRevenue,
      recentPayments,
    ] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.PENDING } }),
      this.prisma.invoice.count({
        where: { ...where, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] }, dueDate: { lt: new Date() } },
      }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.PAID } }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.PARTIAL } }),
      this.prisma.invoice.count({ where: { ...where, status: InvoiceStatus.CANCELLED } }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: InvoiceStatus.PAID },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] } },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] }, dueDate: { lt: new Date() } },
        _sum: { totalAmount: true },
      }),
      this.prisma.payment.findMany({
        where: { invoice: where },
        orderBy: { paidAt: 'desc' },
        take: 10,
        include: {
          invoice: { include: { student: { include: { user: true } }, feeStructure: true } },
          recordedBy: true,
        },
      }),
    ]);

    return {
      invoices: {
        total: totalInvoices,
        pending: pendingInvoices,
        overdue: overdueInvoices,
        paid: paidInvoices,
        partial: partialInvoices,
        cancelled: cancelledInvoices,
      },
      revenue: {
        collected: totalRevenue._sum.totalAmount ?? 0,
        pending: pendingRevenue._sum.totalAmount ?? 0,
        overdue: overdueRevenue._sum.totalAmount ?? 0,
      },
      recentPayments,
    };
  }

  async getStudentFeeSummary(studentId: string, params: { academicYearId?: string } = {}) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true, parent: { include: { user: true } }, class: { include: { gradeLevel: true } } },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const where: Prisma.InvoiceWhereInput = { studentId };
    if (params.academicYearId) where.academicYearId = params.academicYearId;

    const invoices = await this.prisma.invoice.findMany({
      where,
      include: {
        feeStructure: true,
        payments: { orderBy: { paidAt: 'desc' } },
      },
      orderBy: { dueDate: 'asc' },
    });

    const totalAmount = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const paidAmount = invoices.reduce((sum, i) => sum + i.payments.reduce((s, p) => s + p.amount, 0), 0);
    const pendingAmount = totalAmount - paidAmount;
    const overdueAmount = invoices
      .filter((i) => i.status !== InvoiceStatus.PAID && i.status !== InvoiceStatus.CANCELLED && i.dueDate < new Date())
      .reduce((sum, i) => sum + i.totalAmount - i.payments.reduce((s, p) => s + p.amount, 0), 0);

    return {
      student: { id: student.id, studentId: student.studentId, user: student.user, class: student.class, parent: student.parent },
      invoices,
      summary: {
        totalInvoices: invoices.length,
        totalAmount,
        paidAmount,
        pendingAmount,
        overdueAmount,
      },
    };
  }

  async getFeeStructureRevenue(feeStructureId: string) {
    const feeStructure = await this.prisma.feeStructure.findUnique({
      where: { id: feeStructureId },
      include: { invoices: { include: { payments: true } } },
    });
    if (!feeStructure) {
      throw new NotFoundException('Fee structure not found');
    }

    const totalInvoiced = feeStructure.invoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const totalCollected = feeStructure.invoices.reduce(
      (sum, i) => sum + i.payments.reduce((s, p) => s + p.amount, 0),
      0,
    );
    const pending = feeStructure.invoices
      .filter((i) => i.status !== InvoiceStatus.PAID && i.status !== InvoiceStatus.CANCELLED)
      .reduce((sum, i) => sum + i.totalAmount - i.payments.reduce((s, p) => s + p.amount, 0), 0);

    return {
      feeStructure: { id: feeStructure.id, name: feeStructure.name, amount: feeStructure.amount, frequency: feeStructure.frequency },
      totalInvoiced,
      totalCollected,
      pending,
      collectionRate: totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0,
      invoiceCount: feeStructure.invoices.length,
    };
  }
}