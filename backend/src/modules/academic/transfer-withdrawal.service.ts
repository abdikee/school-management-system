import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  TransferStatus,
  WithdrawalStatus,
  TransferRequest,
  WithdrawalRequest,
  Student,
  Class,
  AcademicYear,
  User,
  UserStatus,
} from '@prisma/client';

export interface CreateTransferRequestDto {
  studentId: string;
  fromClassId: string;
  toClassId: string;
  academicYearId: string;
  reason: string;
}

export interface ReviewTransferRequestDto {
  status: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
}

export interface CreateWithdrawalRequestDto {
  studentId: string;
  academicYearId: string;
  reason: string;
  effectiveDate: Date;
  refundRequired?: boolean;
}

export interface ReviewWithdrawalRequestDto {
  status: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
}

export interface TransferRequestWithRelations extends TransferRequest {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  fromClass: Class;
  toClass: Class;
  academicYear: AcademicYear;
  requestedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

export interface WithdrawalRequestWithRelations extends WithdrawalRequest {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  academicYear: AcademicYear;
  requestedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

@Injectable()
export class TransferWithdrawalService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // TRANSFER REQUEST METHODS
  // ============================================

  /**
   * Create a new transfer request
   */
  async createTransferRequest(
    dto: CreateTransferRequestDto,
    requestedById: string,
    userRole: UserRole,
  ): Promise<TransferRequest> {
    // Check authorization - students can only request for themselves, parents for their children
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId: requestedById },
        select: { id: true },
      });
      if (!student || student.id !== dto.studentId) {
        throw new ForbiddenException('Students can only request transfers for themselves');
      }
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId: requestedById },
        select: { id: true },
      });
      if (!parent) {
        throw new ForbiddenException('Parent profile not found');
      }
      const isLinked = await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId: dto.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only request transfers for your children');
      }
    } else if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER'].includes(userRole)) {
      throw new ForbiddenException('Not authorized to create transfer requests');
    }

    // Validate student exists
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Validate from class exists and student is currently enrolled there
    const fromClass = await this.prisma.class.findUnique({
      where: { id: dto.fromClassId },
    });

    if (!fromClass) {
      throw new NotFoundException('From class not found');
    }

    if (student.classId !== dto.fromClassId) {
      throw new BadRequestException('Student is not currently enrolled in the from class');
    }

    // Validate to class exists
    const toClass = await this.prisma.class.findUnique({
      where: { id: dto.toClassId },
    });

    if (!toClass) {
      throw new NotFoundException('To class not found');
    }

    if (fromClass.id === toClass.id) {
      throw new BadRequestException('From class and to class cannot be the same');
    }

    if (fromClass.academicYearId !== toClass.academicYearId) {
      throw new BadRequestException('From class and to class must be in the same academic year');
    }

    if (fromClass.gradeLevelId !== toClass.gradeLevelId) {
      throw new BadRequestException('From class and to class must be in the same grade level');
    }

    // Check to class capacity
    const currentEnrollment = await this.prisma.student.count({
      where: { classId: dto.toClassId, status: 'ACTIVE' },
    });

    if (currentEnrollment >= toClass.capacity) {
      throw new BadRequestException('Destination class is at full capacity');
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    if (academicYear.id !== fromClass.academicYearId) {
      throw new BadRequestException('Academic year does not match class academic year');
    }

    // Check if student already has a pending transfer request
    const existingRequest = await this.prisma.transferRequest.findFirst({
      where: {
        studentId: dto.studentId,
        status: { in: ['REQUESTED', 'APPROVED'] },
      },
    });

    if (existingRequest) {
      throw new BadRequestException('Student already has a pending or approved transfer request');
    }

    const transferRequest = await this.prisma.transferRequest.create({
      data: {
        studentId: dto.studentId,
        fromClassId: dto.fromClassId,
        toClassId: dto.toClassId,
        academicYearId: dto.academicYearId,
        reason: dto.reason,
        requestedById,
        status: 'REQUESTED',
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: requestedById,
        action: 'CREATE',
        entity: 'TransferRequest',
        entityId: transferRequest.id,
        newData: {
          studentId: dto.studentId,
          fromClassId: dto.fromClassId,
          toClassId: dto.toClassId,
          academicYearId: dto.academicYearId,
          reason: dto.reason,
          status: 'REQUESTED',
        },
      },
    });

    return transferRequest;
  }

  /**
   * Get transfer request by ID
   */
  async getTransferRequestById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<TransferRequestWithRelations> {
    const transferRequest = await this.prisma.transferRequest.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        fromClass: true,
        toClass: true,
        academicYear: true,
        requestedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!transferRequest) {
      throw new NotFoundException('Transfer request not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || transferRequest.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own transfer requests');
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
        where: { parentId: parent.id, studentId: transferRequest.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s transfer requests');
      }
    } else if (userRole === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!teacher) {
        throw new ForbiddenException('Teacher profile not found');
      }
      const isAssigned = await this.prisma.class.findFirst({
        where: {
          OR: [
            { id: transferRequest.fromClassId },
            { id: transferRequest.toClassId },
          ],
          AND: [
            {
              OR: [
                { homeroomTeacherId: teacher.id },
                { classSubjects: { some: { teacherId: teacher.id } } },
              ],
            },
          ],
        },
      });
      if (!isAssigned) {
        throw new ForbiddenException('You can only view transfer requests for your assigned classes');
      }
    }

    return transferRequest;
  }

  /**
   * Get transfer requests with filters and pagination
   */
  async getTransferRequests(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      fromClassId?: string;
      toClassId?: string;
      status?: TransferStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: TransferRequestWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      fromClassId,
      toClassId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (fromClassId) where.fromClassId = fromClassId;
    if (toClassId) where.toClassId = toClassId;
    if (status) where.status = status;

    // Scope by role
    if (userRole === 'STUDENT') {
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
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!teacher) {
        return { data: [], total: 0, page, limit };
      }
      const teacherClasses = await this.prisma.class.findMany({
        where: {
          OR: [
            { homeroomTeacherId: teacher.id },
            { classSubjects: { some: { teacherId: teacher.id } } },
          ],
          ...(academicYearId ? { academicYearId } : {}),
        },
        select: { id: true },
      });
      if (teacherClasses.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.OR = [
        { fromClassId: { in: teacherClasses.map((c) => c.id) } },
        { toClassId: { in: teacherClasses.map((c) => c.id) } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.transferRequest.findMany({
        where,
        include: {
          student: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
          fromClass: true,
          toClass: true,
          academicYear: true,
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.transferRequest.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review a transfer request (approve/reject)
   */
  async reviewTransferRequest(
    id: string,
    dto: ReviewTransferRequestDto,
    reviewedById: string,
    userRole: UserRole,
  ): Promise<TransferRequest> {
    // Check authorization
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can review transfer requests');
    }

    const transferRequest = await this.prisma.transferRequest.findUnique({
      where: { id },
      include: { fromClass: true, toClass: true },
    });

    if (!transferRequest) {
      throw new NotFoundException('Transfer request not found');
    }

    if (transferRequest.status !== 'REQUESTED') {
      throw new BadRequestException(`Cannot review transfer request with status: ${transferRequest.status}`);
    }

    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.transferRequest.update({
        where: { id },
        data: {
          status: dto.status,
          approvedById: reviewedById,
          approvedAt: new Date(),
          rejectionReason: dto.rejectionReason,
        },
        include: {
          student: true,
          fromClass: true,
          toClass: true,
          academicYear: true,
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      });

      // Create audit log
      await tx.auditLog.create({
        data: {
          userId: reviewedById,
          action: 'UPDATE',
          entity: 'TransferRequest',
          entityId: id,
          oldData: { status: transferRequest.status },
          newData: { status: dto.status, rejectionReason: dto.rejectionReason },
        },
      });

      // If approved, update student's class and create enrollment history
      if (dto.status === 'APPROVED') {
        // Update student's class
        await tx.student.update({
          where: { id: transferRequest.studentId },
          data: {
            classId: transferRequest.toClassId,
            updatedAt: new Date(),
          },
        });

        // Deactivate old enrollment history
        await tx.enrollmentHistory.updateMany({
          where: {
            studentId: transferRequest.studentId,
            classId: transferRequest.fromClassId,
            isActive: true,
          },
          data: {
            isActive: false,
            exitedAt: new Date(),
            exitReason: `Transferred to ${transferRequest.toClass.name}`,
            status: 'TRANSFERRED',
            updatedAt: new Date(),
          },
        });

        // Create new enrollment history
        await tx.enrollmentHistory.create({
          data: {
            studentId: transferRequest.studentId,
            academicYearId: transferRequest.academicYearId,
            gradeLevelId: transferRequest.toClass.gradeLevelId,
            classId: transferRequest.toClassId,
            enrolledAt: new Date(),
            status: 'ACTIVE',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });

        // Update transfer request status to COMPLETED
        await tx.transferRequest.update({
          where: { id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
          },
        });
      }

      return updated;
    });

    return updatedRequest;
  }

  /**
   * Get transfer statistics for dashboard
   */
  async getTransferStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    requested: number;
    approved: number;
    rejected: number;
    completed: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; count: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [total, requested, approved, rejected, completed, byGradeLevel] = await Promise.all([
      this.prisma.transferRequest.count({ where }),
      this.prisma.transferRequest.count({ where: { ...where, status: 'REQUESTED' } }),
      this.prisma.transferRequest.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.transferRequest.count({ where: { ...where, status: 'REJECTED' } }),
      this.prisma.transferRequest.count({ where: { ...where, status: 'COMPLETED' } }),
      this.prisma.transferRequest.groupBy({
        by: ['fromClassId'],
        where,
        _count: true,
      }),
    ]);

    // Get grade level names via fromClass
    const classIds = byGradeLevel.map((g) => g.fromClassId);
    const classes = await this.prisma.class.findMany({
      where: { id: { in: classIds } },
      select: { id: true, gradeLevel: { select: { id: true, name: true } } },
    });

    const classGradeMap = new Map(classes.map((c) => [c.id, c.gradeLevel]));
    const gradeLevelMap = new Map();
    classes.forEach((c) => {
      if (c.gradeLevel) {
        gradeLevelMap.set(c.gradeLevel.id, c.gradeLevel.name);
      }
    });

    const gradeLevelCounts = new Map<string, number>();
    byGradeLevel.forEach((g) => {
      const gradeLevel = classGradeMap.get(g.fromClassId);
      if (gradeLevel) {
        const existing = gradeLevelCounts.get(gradeLevel.id) || 0;
        gradeLevelCounts.set(gradeLevel.id, existing + g._count);
      }
    });

    return {
      total,
      requested,
      approved,
      rejected,
      completed,
      byGradeLevel: Array.from(gradeLevelCounts.entries()).map(([gradeLevelId, count]) => ({
        gradeLevelId,
        gradeLevelName: gradeLevelMap.get(gradeLevelId) || 'Unknown',
        count,
      })),
    };
  }

  // ============================================
  // WITHDRAWAL REQUEST METHODS
  // ============================================

  /**
   * Create a new withdrawal request
   */
  async createWithdrawalRequest(
    dto: CreateWithdrawalRequestDto,
    requestedById: string,
    userRole: UserRole,
  ): Promise<WithdrawalRequest> {
    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId: requestedById },
        select: { id: true },
      });
      if (!student || student.id !== dto.studentId) {
        throw new ForbiddenException('Students can only request withdrawals for themselves');
      }
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId: requestedById },
        select: { id: true },
      });
      if (!parent) {
        throw new ForbiddenException('Parent profile not found');
      }
      const isLinked = await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId: dto.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only request withdrawals for your children');
      }
    } else if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR', 'TEACHER'].includes(userRole)) {
      throw new ForbiddenException('Not authorized to create withdrawal requests');
    }

    // Validate student exists
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Validate academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Check if student is currently enrolled
    if (student.status !== 'ACTIVE') {
      throw new BadRequestException('Student is not currently active');
    }

    // Check if student already has a pending withdrawal request
    const existingRequest = await this.prisma.withdrawalRequest.findFirst({
      where: {
        studentId: dto.studentId,
        status: { in: ['REQUESTED', 'APPROVED'] },
      },
    });

    if (existingRequest) {
      throw new BadRequestException('Student already has a pending or approved withdrawal request');
    }

    // Validate effective date is not in the past
    if (dto.effectiveDate < new Date()) {
      throw new BadRequestException('Effective date cannot be in the past');
    }

    // If refund is required, check if student has any outstanding payments
    if (dto.refundRequired) {
      const outstandingInvoices = await this.prisma.invoice.count({
        where: {
          studentId: dto.studentId,
          status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
        },
      });
      // This is just a warning - we'll allow the request but note it
    }

    const withdrawalRequest = await this.prisma.withdrawalRequest.create({
      data: {
        studentId: dto.studentId,
        academicYearId: dto.academicYearId,
        reason: dto.reason,
        requestedById,
        effectiveDate: dto.effectiveDate,
        refundRequired: dto.refundRequired || false,
        status: 'REQUESTED',
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: requestedById,
        action: 'CREATE',
        entity: 'WithdrawalRequest',
        entityId: withdrawalRequest.id,
        newData: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          reason: dto.reason,
          effectiveDate: dto.effectiveDate,
          refundRequired: dto.refundRequired || false,
          status: 'REQUESTED',
        },
      },
    });

    return withdrawalRequest;
  }

  /**
   * Get withdrawal request by ID
   */
  async getWithdrawalRequestById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<WithdrawalRequestWithRelations> {
    const withdrawalRequest = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        academicYear: true,
        requestedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!withdrawalRequest) {
      throw new NotFoundException('Withdrawal request not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || withdrawalRequest.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own withdrawal requests');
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
        where: { parentId: parent.id, studentId: withdrawalRequest.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s withdrawal requests');
      }
    } else if (userRole === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!teacher) {
        throw new ForbiddenException('Teacher profile not found');
      }
      // Check if teacher is assigned to student's class
      const student = await this.prisma.student.findUnique({
        where: { id: withdrawalRequest.studentId },
        select: { classId: true },
      });
      if (student?.classId) {
        const isAssigned = await this.prisma.class.findFirst({
          where: {
            id: student.classId,
            OR: [
              { homeroomTeacherId: teacher.id },
              { classSubjects: { some: { teacherId: teacher.id } } },
            ],
          },
        });
        if (!isAssigned) {
          throw new ForbiddenException('You can only view withdrawal requests for your assigned classes');
        }
      }
    }

    return withdrawalRequest;
  }

  /**
   * Get withdrawal requests with filters and pagination
   */
  async getWithdrawalRequests(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      status?: WithdrawalStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: WithdrawalRequestWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (status) where.status = status;

    // Scope by role
    if (userRole === 'STUDENT') {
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
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!teacher) {
        return { data: [], total: 0, page, limit };
      }
      const teacherStudents = await this.prisma.student.findMany({
        where: {
          class: {
            OR: [
              { homeroomTeacherId: teacher.id },
              { classSubjects: { some: { teacherId: teacher.id } } },
            ],
          },
        },
        select: { id: true },
      });
      if (teacherStudents.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.studentId = { in: teacherStudents.map((s) => s.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where,
        include: {
          student: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
          academicYear: true,
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review a withdrawal request (approve/reject)
   */
  async reviewWithdrawalRequest(
    id: string,
    dto: ReviewWithdrawalRequestDto,
    reviewedById: string,
    userRole: UserRole,
  ): Promise<WithdrawalRequest> {
    // Check authorization
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can review withdrawal requests');
    }

    const withdrawalRequest = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!withdrawalRequest) {
      throw new NotFoundException('Withdrawal request not found');
    }

    if (withdrawalRequest.status !== 'REQUESTED') {
      throw new BadRequestException(`Cannot review withdrawal request with status: ${withdrawalRequest.status}`);
    }

    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.withdrawalRequest.update({
        where: { id },
        data: {
          status: dto.status,
          approvedById: reviewedById,
          approvedAt: new Date(),
          rejectionReason: dto.rejectionReason,
        },
        include: {
          student: true,
          academicYear: true,
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      });

      // Create audit log
      await tx.auditLog.create({
        data: {
          userId: reviewedById,
          action: 'UPDATE',
          entity: 'WithdrawalRequest',
          entityId: id,
          oldData: { status: withdrawalRequest.status },
          newData: { status: dto.status, rejectionReason: dto.rejectionReason },
        },
      });

      // If approved, process the withdrawal
      if (dto.status === 'APPROVED') {
        // Deactivate student's current enrollment
        const currentEnrollment = await tx.enrollmentHistory.findFirst({
          where: { studentId: withdrawalRequest.studentId, isActive: true },
        });

        if (currentEnrollment) {
          await tx.enrollmentHistory.update({
            where: { id: currentEnrollment.id },
            data: {
              isActive: false,
              exitedAt: withdrawalRequest.effectiveDate,
              exitReason: withdrawalRequest.reason,
              status: 'WITHDRAWN',
              updatedAt: new Date(),
            },
          });
        }

        // Update student status to INACTIVE (UserStatus enum doesn't have WITHDRAWN)
        await tx.student.update({
          where: { id: withdrawalRequest.studentId },
          data: {
            status: 'INACTIVE',
            updatedAt: new Date(),
          },
        });

        // Update withdrawal request status to COMPLETED
        await tx.withdrawalRequest.update({
          where: { id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
          },
        });

        // If refund required, create a refund record (placeholder for finance integration)
        if (withdrawalRequest.refundRequired) {
          // This would integrate with the finance module's refund service
          // For now, just log it
          await tx.auditLog.create({
            data: {
              userId: reviewedById,
              action: 'CREATE',
              entity: 'Refund',
              entityId: `withdrawal-${id}`,
              newData: {
                studentId: withdrawalRequest.studentId,
                reason: `Withdrawal refund: ${withdrawalRequest.reason}`,
                status: 'PENDING',
              },
            },
          });
        }
      }

      return updated;
    });

    return updatedRequest;
  }

  /**
   * Get withdrawal statistics for dashboard
   */
  async getWithdrawalStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    requested: number;
    approved: number;
    rejected: number;
    completed: number;
    byReason: { reason: string; count: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [total, requested, approved, rejected, completed, byReason] = await Promise.all([
      this.prisma.withdrawalRequest.count({ where }),
      this.prisma.withdrawalRequest.count({ where: { ...where, status: 'REQUESTED' } }),
      this.prisma.withdrawalRequest.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.withdrawalRequest.count({ where: { ...where, status: 'REJECTED' } }),
      this.prisma.withdrawalRequest.count({ where: { ...where, status: 'COMPLETED' } }),
      this.prisma.withdrawalRequest.groupBy({
        by: ['reason'],
        where,
        _count: true,
      }),
    ]);

    return {
      total,
      requested,
      approved,
      rejected,
      completed,
      byReason: byReason.map((r) => ({ reason: r.reason, count: r._count })),
    };
  }
}