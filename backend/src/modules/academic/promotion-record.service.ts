import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  PromotionStatus,
  PromotionRecord,
  Student,
  AcademicYear,
  GradeLevel,
  User,
  AnnualResult,
  PromotionPolicyVersion,
  Class,
} from '@prisma/client';

export interface CreatePromotionRecordDto {
  studentId: string;
  academicYearId: string;
  fromGradeLevelId: string;
  toGradeLevelId?: string;
  annualResultId?: string;
  promotionPolicyVersionId?: string;
  proposedById: string;
}

export interface ReviewPromotionRecordDto {
  id: string;
  reviewedById: string;
  userRole: UserRole;
  action: 'APPROVE' | 'REJECT' | 'REVIEW_REQUIRED';
  reviewNotes?: string;
}

export interface ApprovePromotionRecordDto {
  id: string;
  approvedById: string;
  userRole: UserRole;
  approvalNotes?: string;
}

export interface PromotionRecordWithRelations extends PromotionRecord {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  academicYear: AcademicYear;
  fromGradeLevel: GradeLevel;
  toGradeLevel?: GradeLevel | null;
  annualResult?: AnnualResult | null;
  promotionPolicyVersion?: PromotionPolicyVersion | null;
  proposedBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
  reviewedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

@Injectable()
export class PromotionRecordService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Get promotion rules from PromotionPolicyVersion
   */
  private getPromotionRules(promotionPolicy: PromotionPolicyVersion): any {
    return promotionPolicy.rules as any || {
      minimumGPA: 2.0,
      minimumOverallScore: 50,
      maximumFailures: 2,
      requireAllCoreSubjects: true,
      allowConditionalPromotion: false,
    };
  }

  /**
   * Check if student meets promotion criteria
   */
  private async checkPromotionEligibility(
    studentId: string,
    academicYearId: string,
    fromGradeLevelId: string,
    promotionPolicy: PromotionPolicyVersion,
  ): Promise<{ eligible: boolean; decision: string; reasons: string[] }> {
    const rules = this.getPromotionRules(promotionPolicy);
    const reasons: string[] = [];

    // Get annual result
    const annualResult = await this.prisma.annualResult.findUnique({
      where: {
        studentId_academicYearId: {
          studentId,
          academicYearId,
        },
      },
    });

    if (!annualResult) {
      return {
        eligible: false,
        decision: 'REVIEW_REQUIRED',
        reasons: ['No annual result found for this academic year'],
      };
    }

    // Check overall score
    if (annualResult.overallScore !== null && annualResult.overallScore < (rules.minimumOverallScore || 50)) {
      reasons.push(`Overall score ${annualResult.overallScore} below minimum ${rules.minimumOverallScore || 50}`);
    }

    // Check GPA
    if (annualResult.gpa !== null && annualResult.gpa < (rules.minimumGPA || 2.0)) {
      reasons.push(`GPA ${annualResult.gpa} below minimum ${rules.minimumGPA || 2.0}`);
    }

    // Check pass/fail status
    if (annualResult.passFailStatus === 'FAIL') {
      reasons.push('Annual result shows FAIL status');
    }

    // Check number of failed subjects
    if (annualResult.subjectResults) {
      const subjectResults = annualResult.subjectResults as Array<{ annualGrade: string }>;
      const failedSubjects = subjectResults.filter((s) => s.annualGrade === 'F').length;
      if (failedSubjects > (rules.maximumFailures || 2)) {
        reasons.push(`Too many failed subjects: ${failedSubjects} (max allowed: ${rules.maximumFailures || 2})`);
      }
    }

    const eligible = reasons.length === 0;
    let decision: string;

    if (eligible) {
      decision = 'PROMOTED';
    } else if (rules.allowConditionalPromotion && reasons.length <= 2) {
      decision = 'REVIEW_REQUIRED';
    } else {
      decision = 'REPEATING';
    }

    return { eligible, decision, reasons };
  }

  /**
   * Determine target grade level based on current grade and decision
   */
  private async determineTargetGradeLevel(
    fromGradeLevelId: string,
    decision: string,
  ): Promise<string | null> {
    if (decision === 'PROMOTED') {
      const currentGrade = await this.prisma.gradeLevel.findUnique({
        where: { id: fromGradeLevelId },
        select: { order: true },
      });

      if (!currentGrade) return null;

      // Grade 12 students graduate, don't promote to next grade
      if (currentGrade.order >= 12) {
        return null; // Graduation - no next grade level
      }

      const nextGrade = await this.prisma.gradeLevel.findFirst({
        where: { order: currentGrade.order + 1 },
        select: { id: true },
      });

      return nextGrade?.id || null;
    }

    // For REPEATING or REVIEW_REQUIRED, student stays in same grade
    return fromGradeLevelId;
  }

  // ============================================
  // PROMOTION RECORD METHODS
  // ============================================

  /**
   * Create a promotion record (propose promotion)
   */
  async createPromotionRecord(
    dto: CreatePromotionRecordDto,
  ): Promise<PromotionRecord> {
    // Validate student exists and is active
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: { class: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (student.status !== 'ACTIVE') {
      throw new BadRequestException('Student is not active');
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate from grade level
    const fromGradeLevel = await this.prisma.gradeLevel.findUnique({
      where: { id: dto.fromGradeLevelId },
    });
    if (!fromGradeLevel) {
      throw new NotFoundException('From grade level not found');
    }

    // Check if student already has a promotion record for this academic year
    const existingRecord = await this.prisma.promotionRecord.findUnique({
      where: {
        studentId_academicYearId: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
        },
      },
    });

    if (existingRecord) {
      throw new BadRequestException('Promotion record already exists for this student and academic year');
    }

    // Determine initial decision based on annual result and promotion policy
    let initialDecision = 'PROPOSED';
    let targetGradeLevelId: string | undefined = dto.toGradeLevelId;

    if (dto.promotionPolicyVersionId && dto.annualResultId) {
      const promotionPolicy = await this.prisma.promotionPolicyVersion.findUnique({
        where: { id: dto.promotionPolicyVersionId },
      });

      if (promotionPolicy) {
        const eligibility = await this.checkPromotionEligibility(
          dto.studentId,
          dto.academicYearId,
          dto.fromGradeLevelId,
          promotionPolicy,
        );
        initialDecision = eligibility.decision;
        const targetGrade = await this.determineTargetGradeLevel(dto.fromGradeLevelId, eligibility.decision);
        targetGradeLevelId = targetGrade || undefined;
      }
    }

    // Create promotion record
    const promotionRecord = await this.prisma.promotionRecord.create({
      data: {
        studentId: dto.studentId,
        academicYearId: dto.academicYearId,
        fromGradeLevelId: dto.fromGradeLevelId,
        toGradeLevelId: targetGradeLevelId || undefined,
        annualResultId: dto.annualResultId,
        promotionPolicyVersionId: dto.promotionPolicyVersionId,
        status: 'PROPOSED',
        decision: initialDecision,
        proposedById: dto.proposedById,
        proposedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.proposedById,
        action: 'CREATE',
        entity: 'PromotionRecord',
        entityId: promotionRecord.id,
        newData: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          fromGradeLevelId: dto.fromGradeLevelId,
          toGradeLevelId: targetGradeLevelId,
          decision: initialDecision,
          status: 'PROPOSED',
        },
      },
    });

    return promotionRecord;
  }

  /**
   * Get promotion record by ID
   */
  async getPromotionRecordById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<PromotionRecordWithRelations> {
    const record = await this.prisma.promotionRecord.findUnique({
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
        fromGradeLevel: true,
        toGradeLevel: true,
        annualResult: true,
        promotionPolicyVersion: true,
        proposedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        reviewedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Promotion record not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || record.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own promotion records');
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
        where: { parentId: parent.id, studentId: record.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s promotion records');
      }
    }

    return record;
  }

  /**
   * Get promotion records with filters and pagination
   */
  async getPromotionRecords(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      fromGradeLevelId?: string;
      status?: PromotionStatus;
      decision?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: PromotionRecordWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      fromGradeLevelId,
      status,
      decision,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (fromGradeLevelId) where.fromGradeLevelId = fromGradeLevelId;
    if (status) where.status = status;
    if (decision) where.decision = decision;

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
      // Get students in these classes
      const studentsInClasses = await this.prisma.student.findMany({
        where: { classId: { in: teacherClasses.map((c) => c.id) } },
        select: { id: true },
      });
      if (studentsInClasses.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.studentId = { in: studentsInClasses.map((s) => s.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.promotionRecord.findMany({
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
          fromGradeLevel: true,
          toGradeLevel: true,
          annualResult: true,
          promotionPolicyVersion: true,
          proposedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          reviewedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { proposedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.promotionRecord.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review promotion record (Registrar, Academic Director, Principal)
   */
  async reviewPromotionRecord(
    dto: ReviewPromotionRecordDto,
  ): Promise<PromotionRecord> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(dto.userRole)) {
      throw new ForbiddenException('Only authorized staff can review promotion records');
    }

    const record = await this.prisma.promotionRecord.findUnique({
      where: { id: dto.id },
    });

    if (!record) {
      throw new NotFoundException('Promotion record not found');
    }

    if (record.status !== 'PROPOSED' && record.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot review promotion record with status: ${record.status}`);
    }

    let newStatus: PromotionStatus = 'UNDER_REVIEW';
    let newDecision = record.decision;

    switch (dto.action) {
      case 'APPROVE':
        newStatus = 'REVIEW_REQUIRED'; // Ready for final approval
        newDecision = 'PROMOTED';
        break;
      case 'REJECT':
        newStatus = 'REVIEW_REQUIRED';
        newDecision = 'REPEATING';
        break;
      case 'REVIEW_REQUIRED':
        newStatus = 'UNDER_REVIEW';
        newDecision = 'REVIEW_REQUIRED';
        break;
    }

    const updated = await this.prisma.promotionRecord.update({
      where: { id: dto.id },
      data: {
        status: newStatus,
        decision: newDecision,
        reviewedById: dto.reviewedById,
        reviewedAt: new Date(),
        reviewNotes: dto.reviewNotes,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.reviewedById,
        action: 'UPDATE',
        entity: 'PromotionRecord',
        entityId: dto.id,
        oldData: { status: record.status, decision: record.decision },
        newData: { status: newStatus, decision: newDecision, reviewNotes: dto.reviewNotes },
      },
    });

    return updated;
  }

  /**
   * Approve promotion record (Admin, Principal, Academic Director)
   */
  async approvePromotionRecord(
    dto: ApprovePromotionRecordDto,
  ): Promise<PromotionRecord> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR'].includes(dto.userRole)) {
      throw new ForbiddenException('Only admins, principals, and academic directors can approve promotions');
    }

    const record = await this.prisma.promotionRecord.findUnique({
      where: { id: dto.id },
    });

    if (!record) {
      throw new NotFoundException('Promotion record not found');
    }

    if (record.status !== 'REVIEW_REQUIRED' && record.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot approve promotion record with status: ${record.status}`);
    }

    // Determine final decision
    let finalDecision = record.decision;
    if (record.decision === 'REVIEW_REQUIRED') {
      finalDecision = 'PROMOTED'; // Default to promoted after review
    }

    const updated = await this.prisma.promotionRecord.update({
      where: { id: dto.id },
      data: {
        status: 'APPROVED',
        decision: finalDecision,
        approvedById: dto.approvedById,
        approvedAt: new Date(),
        approvalNotes: dto.approvalNotes,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: dto.approvedById,
        action: 'UPDATE',
        entity: 'PromotionRecord',
        entityId: dto.id,
        oldData: { status: record.status, decision: record.decision },
        newData: { status: 'APPROVED', decision: finalDecision, approvalNotes: dto.approvalNotes },
      },
    });

    return updated;
  }

  /**
   * Execute promotion - create next year enrollment
   */
  async executePromotion(
    id: string,
    executedById: string,
    userRole: UserRole,
  ): Promise<{ promotionRecord: PromotionRecord; enrollmentHistory?: any }> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can execute promotions');
    }

    const record = await this.prisma.promotionRecord.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!record) {
      throw new NotFoundException('Promotion record not found');
    }

    if (record.status !== 'APPROVED') {
      throw new BadRequestException(`Only approved promotions can be executed. Current status: ${record.status}`);
    }

    if (record.nextEnrollmentCreated) {
      throw new BadRequestException('Next year enrollment already created for this promotion');
    }

    if (!record.toGradeLevelId) {
      throw new BadRequestException('Cannot execute promotion - no target grade level (student may be graduating)');
    }

    // Find next academic year
    const currentAcademicYear = await this.prisma.academicYear.findUnique({
      where: { id: record.academicYearId },
    });

    if (!currentAcademicYear) {
      throw new NotFoundException('Current academic year not found');
    }

    const nextAcademicYear = await this.prisma.academicYear.findFirst({
      where: {
        startDate: { gt: currentAcademicYear.endDate },
        status: { in: ['DRAFT', 'ACTIVE'] },
      },
      orderBy: { startDate: 'asc' },
    });

    if (!nextAcademicYear) {
      throw new BadRequestException('No next academic year available for enrollment');
    }

    // Find or create class for next year
    let targetClass: Class | null = null;

    if (record.student.classId) {
      // Try to find a class in the next academic year for the target grade level
      targetClass = await this.prisma.class.findFirst({
        where: {
          gradeLevelId: record.toGradeLevelId,
          academicYearId: nextAcademicYear.id,
        },
      });
    }

    // Create enrollment history for next year
    const enrollmentHistory = await this.prisma.enrollmentHistory.create({
      data: {
        studentId: record.studentId,
        academicYearId: nextAcademicYear.id,
        gradeLevelId: record.toGradeLevelId,
        classId: targetClass?.id || null,
        status: 'ACTIVE',
        enrolledAt: new Date(),
        isActive: true,
      },
    });

    // Update student's grade level and class
    await this.prisma.student.update({
      where: { id: record.studentId },
      data: {
        gradeLevelId: record.toGradeLevelId,
        classId: targetClass?.id || null,
      },
    });

    // Update promotion record
    const updatedRecord = await this.prisma.promotionRecord.update({
      where: { id },
      data: {
        nextEnrollmentCreated: true,
        effectiveDate: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: executedById,
        action: 'UPDATE',
        entity: 'PromotionRecord',
        entityId: id,
        oldData: { nextEnrollmentCreated: false },
        newData: {
          nextEnrollmentCreated: true,
          effectiveDate: new Date(),
          enrollmentHistoryId: enrollmentHistory.id,
        },
      },
    });

    return { promotionRecord: updatedRecord, enrollmentHistory };
  }

  /**
   * Get promotion statistics
   */
  async getPromotionStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    proposed: number;
    underReview: number;
    reviewRequired: number;
    approved: number;
    rejected: number;
    promoted: number;
    repeating: number;
    reviewRequiredDecision: number;
    graduated: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; promoted: number; repeating: number; total: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [total, proposed, underReview, reviewRequiredStatus, approved, cancelled, allRecords] = await Promise.all([
      this.prisma.promotionRecord.count({ where }),
      this.prisma.promotionRecord.count({ where: { ...where, status: 'PROPOSED' } }),
      this.prisma.promotionRecord.count({ where: { ...where, status: 'UNDER_REVIEW' } }),
      this.prisma.promotionRecord.count({ where: { ...where, status: 'REVIEW_REQUIRED' } }),
      this.prisma.promotionRecord.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.promotionRecord.count({ where: { ...where, status: 'CANCELLED' } }),
      this.prisma.promotionRecord.findMany({
        where,
        select: { decision: true, fromGradeLevelId: true },
      }),
    ]);

    const promoted = allRecords.filter((r) => r.decision === 'PROMOTED').length;
    const repeating = allRecords.filter((r) => r.decision === 'REPEATING').length;
    const reviewRequiredDecision = allRecords.filter((r) => r.decision === 'REVIEW_REQUIRED').length;
    const graduated = allRecords.filter((r) => r.decision === 'GRADUATED').length;

    // Group by grade level
    const gradeLevelStats = new Map<string, { promoted: number; repeating: number; total: number }>();
    for (const record of allRecords) {
      if (!record.fromGradeLevelId) continue;
      const stats = gradeLevelStats.get(record.fromGradeLevelId) || { promoted: 0, repeating: 0, total: 0 };
      if (record.decision === 'PROMOTED') stats.promoted++;
      if (record.decision === 'REPEATING') stats.repeating++;
      stats.total++;
      gradeLevelStats.set(record.fromGradeLevelId, stats);
    }

    const gradeLevelIds = Array.from(gradeLevelStats.keys());
    const gradeLevels = await this.prisma.gradeLevel.findMany({
      where: { id: { in: gradeLevelIds } },
      select: { id: true, name: true },
    });

    const gradeLevelMap = new Map(gradeLevels.map((g) => [g.id, g.name]));

    return {
      total,
      proposed,
      underReview,
      reviewRequired: reviewRequiredStatus,
      approved,
      rejected: cancelled,
      promoted,
      repeating,
      reviewRequiredDecision,
      graduated,
      byGradeLevel: gradeLevelIds.map((id) => ({
        gradeLevelId: id,
        gradeLevelName: gradeLevelMap.get(id) || 'Unknown',
        ...gradeLevelStats.get(id)!,
      })),
    };
  }

  /**
   * Bulk propose promotions for all students in a grade level
   */
  async bulkProposePromotions(
    academicYearId: string,
    gradeLevelId: string,
    promotionPolicyVersionId: string,
    proposedById: string,
  ): Promise<{ created: number; skipped: number; errors: string[] }> {
    const students = await this.prisma.student.findMany({
      where: {
        gradeLevelId,
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const student of students) {
      try {
        // Check if already exists
        const existing = await this.prisma.promotionRecord.findUnique({
          where: {
            studentId_academicYearId: {
              studentId: student.id,
              academicYearId,
            },
          },
        });

        if (existing) {
          skipped++;
          continue;
        }

        await this.createPromotionRecord({
          studentId: student.id,
          academicYearId,
          fromGradeLevelId: gradeLevelId,
          promotionPolicyVersionId,
          proposedById,
        });

        created++;
      } catch (error) {
        errors.push(`Student ${student.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return { created, skipped, errors };
  }
}