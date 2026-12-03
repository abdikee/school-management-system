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
  decision?: 'PROMOTED' | 'REPEATING' | 'GRADUATED';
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

  async getGrade12Eligibility(studentId: string, academicYearId: string, userId: string, userRole: UserRole) {
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({ where: { userId }, select: { id: true } });
      if (!student || student.id !== studentId) throw new ForbiddenException('You can only view your own eligibility');
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({ where: { userId }, select: { id: true } });
      const link = parent && await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId, isVerified: true }, select: { id: true },
      });
      if (!link) throw new ForbiddenException('You can only view verified child eligibility');
    }
    const eligibility = await this.prisma.grade12Eligibility.findUnique({
      where: { studentId_academicYearId: { studentId, academicYearId } },
    });
    if (!eligibility) throw new NotFoundException('Grade 12 eligibility checklist not found');
    return eligibility;
  }

  async updateGrade12Eligibility(input: {
    studentId: string;
    academicYearId: string;
    requiredSubjectsMet: boolean;
    attendanceMet: boolean;
    feesCleared: boolean;
    externalExamRegistered: boolean;
    externalExamDetails?: object;
    notes?: string;
  }, verifiedById: string, userRole: UserRole) {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized academic staff can update Grade 12 eligibility');
    }
    if (!input || typeof input !== 'object') throw new BadRequestException('Eligibility checklist is required');
    for (const field of ['requiredSubjectsMet', 'attendanceMet', 'feesCleared', 'externalExamRegistered'] as const) {
      if (typeof input[field] !== 'boolean') throw new BadRequestException(`${field} must be a boolean`);
    }
    if (input.notes !== undefined && (typeof input.notes !== 'string' || input.notes.length > 2000)) {
      throw new BadRequestException('Eligibility notes must be text with no more than 2000 characters');
    }
    if (input.externalExamDetails !== undefined && (typeof input.externalExamDetails !== 'object' || Array.isArray(input.externalExamDetails))) {
      throw new BadRequestException('External examination details must be an object');
    }
    const [student, academicYear] = await Promise.all([
      this.prisma.student.findUnique({ where: { id: input.studentId }, include: { gradeLevel: true } }),
      this.prisma.academicYear.findUnique({ where: { id: input.academicYearId } }),
    ]);
    if (!student) throw new NotFoundException('Student not found');
    if (!academicYear) throw new NotFoundException('Academic year not found');
    if (student.gradeLevel?.order !== 12) throw new BadRequestException('Eligibility checklist is only for Grade 12 students');

    const previousYear = await this.prisma.academicYear.findFirst({
      where: { endDate: { lt: academicYear.startDate } },
      orderBy: { endDate: 'desc' },
    });
    const grade11 = previousYear && await this.prisma.annualResult.findFirst({
      where: {
        studentId: input.studentId,
        academicYearId: previousYear.id,
        gradeLevel: { order: 11 },
        status: 'PUBLISHED',
        passFailStatus: 'PASS',
      },
      select: { id: true },
    });
    const hasCompletedGrade11 = Boolean(grade11);
    const schoolChecks = [hasCompletedGrade11, input.requiredSubjectsMet, input.attendanceMet, input.feesCleared];
    const eligibilityStatus = schoolChecks.every(Boolean)
      ? (input.externalExamRegistered ? 'ELIGIBLE' : 'CONDITIONAL')
      : 'NOT_ELIGIBLE';
    if (input.externalExamRegistered && !input.externalExamDetails) {
      throw new BadRequestException('External examination details are required when registration is confirmed');
    }
    return this.prisma.$transaction(async (tx) => {
      const eligibility = await tx.grade12Eligibility.upsert({
      where: { studentId_academicYearId: { studentId: input.studentId, academicYearId: input.academicYearId } },
      update: {
        hasCompletedGrade11,
        requiredSubjectsMet: input.requiredSubjectsMet,
        attendanceMet: input.attendanceMet,
        feesCleared: input.feesCleared,
        externalExamRegistered: input.externalExamRegistered,
        externalExamDetails: input.externalExamDetails as any,
        eligibilityStatus,
        notes: input.notes,
        verifiedById,
        verifiedAt: new Date(),
      },
      create: {
        studentId: input.studentId,
        academicYearId: input.academicYearId,
        hasCompletedGrade11,
        requiredSubjectsMet: input.requiredSubjectsMet,
        attendanceMet: input.attendanceMet,
        feesCleared: input.feesCleared,
        externalExamRegistered: input.externalExamRegistered,
        externalExamDetails: input.externalExamDetails as any,
        eligibilityStatus,
        notes: input.notes,
        verifiedById,
        verifiedAt: new Date(),
      },
      });
      await tx.auditLog.create({
        data: {
          userId: verifiedById,
          action: 'UPDATE',
          entity: 'Grade12Eligibility',
          entityId: eligibility.id,
          newData: {
            studentId: input.studentId,
            academicYearId: input.academicYearId,
            eligibilityStatus,
          },
        },
      });
      return eligibility;
    });
  }

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Get promotion rules from PromotionPolicyVersion
   */
  private getPromotionRules(promotionPolicy: PromotionPolicyVersion): any {
    const rules = promotionPolicy.rules as Record<string, unknown>;
    if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
      throw new BadRequestException('The selected promotion policy has no valid rules');
    }
    return rules;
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
    let failedSubjects = 0;
    const maximumConditionalFailures = rules.maxFailedForConditional ?? rules.maxFailedSubjectsForConditional ?? 0;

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

    if (!['APPROVED', 'PUBLISHED'].includes(annualResult.status) ||
      annualResult.gradeLevelId !== fromGradeLevelId || annualResult.overallScore === null ||
      annualResult.passFailStatus === 'INCOMPLETE') {
      return { eligible: false, decision: 'REVIEW_REQUIRED', reasons: ['Annual result is incomplete or not approved'] };
    }
    if (!Array.isArray(annualResult.subjectResults) || annualResult.subjectResults.length === 0) {
      return { eligible: false, decision: 'REVIEW_REQUIRED', reasons: ['Annual result has no subject results'] };
    }

    // Check overall score
    const passThreshold = rules.minimumOverallScore ?? rules.passThreshold ?? rules.minimumPassMark ?? 50;
    if (annualResult.overallScore < passThreshold) {
      reasons.push(`Overall score ${annualResult.overallScore} below minimum ${passThreshold}`);
    }

    // Check GPA
    if (rules.minimumGPA !== undefined && annualResult.gpa !== null && annualResult.gpa < rules.minimumGPA) {
      reasons.push(`GPA ${annualResult.gpa} below minimum ${rules.minimumGPA}`);
    }

    // Check pass/fail status
    if (annualResult.passFailStatus === 'FAIL') {
      reasons.push('Annual result shows FAIL status');
    }

    // Check number of failed subjects
    if (annualResult.subjectResults) {
      const subjectResults = annualResult.subjectResults as Array<{ annualGrade?: string; annualPercentage?: number }>;
      failedSubjects = subjectResults.filter((subject) =>
        typeof subject.annualPercentage === 'number'
          ? subject.annualPercentage < (rules.passThreshold ?? rules.minimumPassMark ?? 50)
          : subject.annualGrade === 'F',
      ).length;
      const maxFailedForPromotion = rules.maxFailedForPromotion ?? rules.maximumFailures ?? 0;
      if (failedSubjects > maxFailedForPromotion) {
        reasons.push(`Too many failed subjects: ${failedSubjects} (max allowed: ${maxFailedForPromotion})`);
      }
    }

    const eligible = reasons.length === 0;
    let decision: string;

    if (eligible) {
      decision = 'PROMOTED';
    } else if ((rules.allowConditionalPromotion === true || Boolean(rules.conditionalPromotion) ||
      rules.maxFailedForConditional !== undefined || rules.maxFailedSubjectsForConditional !== undefined) &&
      failedSubjects > (rules.maxFailedForPromotion ?? rules.maximumFailures ?? 0) &&
      failedSubjects <= maximumConditionalFailures) {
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

    if (!dto.promotionPolicyVersionId || !dto.annualResultId) {
      throw new BadRequestException('An approved annual result and promotion policy are required to propose a promotion');
    }
    {
      const promotionPolicy = await this.prisma.promotionPolicyVersion.findUnique({
        where: { id: dto.promotionPolicyVersionId },
      });

      if (!promotionPolicy) throw new NotFoundException('Promotion policy version not found');
      if (promotionPolicy.academicYearId !== dto.academicYearId ||
        (promotionPolicy.gradeLevelId && promotionPolicy.gradeLevelId !== dto.fromGradeLevelId)) {
        throw new BadRequestException('Promotion policy does not apply to this academic year and grade');
      }
      const annualResult = await this.prisma.annualResult.findUnique({ where: { id: dto.annualResultId } });
      if (!annualResult || annualResult.studentId !== dto.studentId || annualResult.academicYearId !== dto.academicYearId) {
        throw new BadRequestException('Annual result does not match the student and academic year');
      }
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
        if (eligibility.decision === 'PROMOTED' && !targetGrade) initialDecision = 'GRADUATED';
      }
    }

    // Create promotion record
    return this.prisma.$transaction(async (tx) => {
      const promotionRecord = await tx.promotionRecord.create({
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
      await tx.auditLog.create({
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
    });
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
        where: { parentId: parent.id, studentId: record.studentId, isVerified: true },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s promotion records');
      }
    }

    if ((userRole === 'STUDENT' || userRole === 'PARENT') && record.annualResult?.status !== 'PUBLISHED') {
      throw new ForbiddenException('Promotion details are not available before the annual result is published');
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
      where.annualResult = { status: 'PUBLISHED' };
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!parent) {
        return { data: [], total: 0, page, limit };
      }
      const linkedStudents = await this.prisma.parentStudent.findMany({
        where: { parentId: parent.id, isVerified: true },
        select: { studentId: true },
      });
      if (linkedStudents.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.studentId = { in: linkedStudents.map((ls) => ls.studentId) };
      where.annualResult = { status: 'PUBLISHED' };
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

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.promotionRecord.update({
      where: { id: dto.id },
      data: {
        status: newStatus,
        decision: newDecision,
        reviewedById: dto.reviewedById,
        reviewedAt: new Date(),
        reviewNotes: dto.reviewNotes,
      },
    });

      await tx.auditLog.create({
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
    });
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
    const finalDecision = dto.decision ?? record.decision;
    if (finalDecision === 'REVIEW_REQUIRED' || !finalDecision) {
      throw new BadRequestException('Select promoted, repeating, or graduated before final approval');
    }
    const targetGradeLevelId = finalDecision === 'GRADUATED'
      ? null
      : await this.determineTargetGradeLevel(record.fromGradeLevelId, finalDecision);
    if (finalDecision === 'PROMOTED' && !targetGradeLevelId) {
      throw new BadRequestException('This student has no next grade; select graduated if graduation requirements are met');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.promotionRecord.update({
      where: { id: dto.id },
      data: {
        status: 'APPROVED',
        decision: finalDecision,
        toGradeLevelId: targetGradeLevelId,
        approvedById: dto.approvedById,
        approvedAt: new Date(),
        approvalNotes: dto.approvalNotes,
      },
    });

      await tx.auditLog.create({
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
    });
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

    if (!record.toGradeLevelId && record.decision !== 'GRADUATED') {
      throw new BadRequestException('Cannot execute promotion without an approved target grade or graduation decision');
    }

    // Find next academic year
    const currentAcademicYear = await this.prisma.academicYear.findUnique({
      where: { id: record.academicYearId },
    });

    if (!currentAcademicYear) {
      throw new NotFoundException('Current academic year not found');
    }

    if (record.decision === 'GRADUATED') {
      const eligibility = await this.prisma.grade12Eligibility.findUnique({
        where: { studentId_academicYearId: { studentId: record.studentId, academicYearId: record.academicYearId } },
        select: { eligibilityStatus: true },
      });
      if (eligibility?.eligibilityStatus !== 'ELIGIBLE') {
        throw new BadRequestException('Grade 12 eligibility must be verified before graduation can be recorded');
      }
      const completedAt = new Date();
      const outcome = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.promotionRecord.updateMany({
          where: { id, status: 'APPROVED', nextEnrollmentCreated: false },
          data: { nextEnrollmentCreated: true, effectiveDate: completedAt },
        });
        if (claimed.count !== 1) throw new BadRequestException('Promotion was already executed or changed');
        const completionRecord = await tx.completionRecord.create({
          data: {
            studentId: record.studentId,
            academicYearId: record.academicYearId,
            completionType: 'GRADUATION',
            issuedAt: completedAt,
            issuedById: executedById,
            notes: record.approvalNotes ?? undefined,
          },
        });
        await tx.enrollmentHistory.updateMany({
          where: { studentId: record.studentId, academicYearId: record.academicYearId, isActive: true },
          data: { status: 'GRADUATED', isActive: false, exitedAt: completedAt, exitReason: 'Graduated' },
        });
        await tx.student.update({ where: { id: record.studentId }, data: { status: 'INACTIVE', classId: null } });
        const promotionRecord = await tx.promotionRecord.findUniqueOrThrow({ where: { id } });
        await tx.auditLog.create({
          data: {
            userId: executedById,
            action: 'UPDATE',
            entity: 'PromotionRecord',
            entityId: id,
            oldData: { nextEnrollmentCreated: false },
            newData: { decision: 'GRADUATED', completionRecordId: completionRecord.id, effectiveDate: completedAt },
          },
        });
        return { promotionRecord, completionRecord };
      });
      return outcome;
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

    if (record.student.classId && record.toGradeLevelId) {
      targetClass = await this.prisma.class.findFirst({
        where: {
          gradeLevelId: record.toGradeLevelId,
          academicYearId: nextAcademicYear.id,
        },
      });
    }

    // Create enrollment history for next year
    const effectiveDate = new Date();
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.promotionRecord.updateMany({
        where: { id, status: 'APPROVED', nextEnrollmentCreated: false },
        data: { nextEnrollmentCreated: true, effectiveDate },
      });
      if (claimed.count !== 1) throw new BadRequestException('Promotion was already executed or changed');
      const enrollmentHistory = await tx.enrollmentHistory.create({
        data: {
          studentId: record.studentId,
          academicYearId: nextAcademicYear.id,
          gradeLevelId: record.toGradeLevelId!,
          classId: targetClass?.id || null,
          status: 'ACTIVE',
          enrolledAt: effectiveDate,
          isActive: true,
        },
      });
      await tx.enrollmentHistory.updateMany({
        where: { studentId: record.studentId, academicYearId: record.academicYearId, isActive: true },
        data: {
          status: record.decision === 'REPEATING' ? 'REPEATING' : 'COMPLETED',
          isActive: false,
          exitedAt: effectiveDate,
        },
      });
      await tx.student.update({
        where: { id: record.studentId },
        data: { gradeLevelId: record.toGradeLevelId!, classId: targetClass?.id || null },
      });
      const updatedRecord = await tx.promotionRecord.findUniqueOrThrow({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId: executedById,
          action: 'UPDATE',
          entity: 'PromotionRecord',
          entityId: id,
          oldData: { nextEnrollmentCreated: false },
          newData: { decision: record.decision, nextEnrollmentCreated: true, effectiveDate, enrollmentHistoryId: enrollmentHistory.id },
        },
      });
      return { promotionRecord: updatedRecord, enrollmentHistory };
    });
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
