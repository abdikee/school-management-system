import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationType,
  UserRole,
  ResultStatus,
  SemesterResult,
  AnnualResult,
  Student,
  Class,
  GradeLevel,
  AcademicYear,
  Semester,
  User,
  GradingPolicyVersion,
  PromotionPolicyVersion,
} from '@prisma/client';
import { createInAppNotifications } from '../../common/utils/in-app-notifications';

export interface CalculateSemesterResultDto {
  studentId: string;
  academicYearId: string;
  semesterId: string;
  gradeLevelId: string;
  classId: string;
  gradingPolicyVersionId: string;
  calculatedById: string;
}

export interface CalculateAnnualResultDto {
  studentId: string;
  academicYearId: string;
  gradeLevelId: string;
  classId?: string;
  streamId?: string;
  gradingPolicyVersionId: string;
  promotionPolicyVersionId?: string;
  calculatedById: string;
}

export interface SubjectResult {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  assessmentScores: {
    assessmentId: string;
    assessmentName: string;
    assessmentType: string;
    score: number;
    maxScore: number;
    weight: number;
    weightedScore: number;
  }[];
  totalScore: number;
  totalMaxScore: number;
  percentage: number;
  grade: string;
  gpaPoints: number;
}

export interface SemesterResultWithRelations extends SemesterResult {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  academicYear: AcademicYear;
  semester: Semester;
  gradeLevel: GradeLevel;
  class?: Class | null;
  gradingPolicyVersion?: GradingPolicyVersion | null;
  calculatedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  reviewedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

export interface AnnualResultWithRelations extends AnnualResult {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  academicYear: AcademicYear;
  gradeLevel: GradeLevel;
  class?: Class | null;
  stream?: any | null;
  gradingPolicyVersion?: GradingPolicyVersion | null;
  promotionPolicyVersion?: PromotionPolicyVersion | null;
  calculatedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  reviewedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  approvedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
}

@Injectable()
export class ResultService {
  constructor(private readonly prisma: PrismaService) {}

  async getTranscript(studentId: string, userId: string, userRole: UserRole) {
    const where: Record<string, any> = { studentId, status: 'PUBLISHED' };
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({ where: { userId }, select: { id: true } });
      if (!student || student.id !== studentId) throw new ForbiddenException('You can only view your own transcript');
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({ where: { userId }, select: { id: true } });
      const relation = parent && await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId, isVerified: true }, select: { id: true },
      });
      if (!relation) throw new ForbiddenException('You can only view a verified child transcript');
    } else if (userRole === 'TEACHER' || userRole === 'HOMEROOM_TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({ where: { userId }, select: { id: true } });
      if (!teacher) throw new ForbiddenException('Teacher profile not found');
      const classes = await this.prisma.class.findMany({
        where: { OR: [
          { homeroomTeacherId: teacher.id },
          { classSubjects: { some: { teacherId: teacher.id } } },
        ] }, select: { id: true },
      });
      where.classId = { in: classes.map((item) => item.id) };
      if (classes.length === 0) return { studentId, results: [] };
    }

    const results = await this.prisma.annualResult.findMany({
      where,
      include: { academicYear: true, gradeLevel: true },
      orderBy: { academicYear: { startDate: 'asc' } },
    });
    return {
      studentId,
      results: results.map((result) => ({
        academicYear: result.academicYear.name,
        grade: result.gradeLevel.name,
        overallScore: result.overallScore,
        overallGrade: result.overallGrade,
        gpa: result.gpa,
        passFailStatus: result.passFailStatus,
        subjects: result.subjectResults,
        publishedAt: result.publishedAt,
      })),
    };
  }

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Get grading scale from GradingPolicyVersion
   */
  private getGradingScale(gradingPolicy: GradingPolicyVersion): Array<{
    min: number;
    max: number;
    grade: string;
    gpa: number;
    points?: number;
    pass?: boolean;
    label?: string;
  }> {
    const gradingScale = gradingPolicy.gradingScale as Array<{
      min: number;
      max: number;
      grade: string;
      gpa?: number;
      points?: number;
      pass?: boolean;
      label?: string;
    }>;
    if (!Array.isArray(gradingScale) || gradingScale.length === 0 || gradingScale.some(
      (item) => !Number.isFinite(item.min) || !Number.isFinite(item.max) || item.min > item.max || !item.grade ||
        (typeof item.pass !== 'boolean' && typeof item.label !== 'string'),
    )) {
      throw new BadRequestException('The selected grading policy has no valid grading scale');
    }
    return [...gradingScale].map((item) => ({ ...item, gpa: item.gpa ?? item.points ?? 0 }))
      .sort((a, b) => b.min - a.min);
  }

  /**
   * Calculate grade and GPA from percentage
   */
  private calculateGradeAndGPA(percentage: number, gradingScale: Array<{ min: number; max: number; grade: string; gpa: number }>): { grade: string; gpa: number } {
    for (const scale of gradingScale) {
      if (percentage >= scale.min && percentage <= scale.max) {
        return { grade: scale.grade, gpa: scale.gpa };
      }
    }
    throw new BadRequestException(`No grade configured for score ${percentage}`);
  }

  private isPassingGrade(grade: string, gradingScale: Array<{ grade: string; pass?: boolean; label?: string }>): boolean {
    const scale = gradingScale.find((entry) => entry.grade === grade);
    if (!scale) throw new BadRequestException(`Grade ${grade} is not configured in the grading scale`);
    if (typeof scale.pass === 'boolean') return scale.pass;
    if (typeof scale.label === 'string') return !/fail/i.test(scale.label);
    throw new BadRequestException(`The grading scale has no pass/fail rule for grade ${grade}`);
  }

  /**
   * Get assessment weights from GradingPolicyVersion
   */
  private getAssessmentWeights(gradingPolicy: GradingPolicyVersion): Record<string, number> {
    const weights = gradingPolicy.assessmentWeights as Record<string, number>;
    if (!weights || typeof weights !== 'object' || Array.isArray(weights)) {
      throw new BadRequestException('The selected grading policy has no assessment weights');
    }
    return weights;
  }

  // ============================================
  // SEMESTER RESULT METHODS
  // ============================================

  /**
   * Calculate semester result for a student
   */
  async calculateSemesterResult(
    dto: CalculateSemesterResultDto,
  ): Promise<SemesterResult> {
    // Validate student exists
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: { class: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Validate class if provided
    if (dto.classId) {
      if (student.classId !== dto.classId) {
        throw new BadRequestException('Student is not enrolled in the specified class');
      }
    }

    // Validate academic year and semester
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    const semesterRecord = await this.prisma.semester.findUnique({
      where: { id: dto.semesterId },
    });
    if (!semesterRecord) {
      throw new NotFoundException('Semester not found');
    }
    if (semesterRecord.academicYearId !== dto.academicYearId) {
      throw new BadRequestException('Semester does not belong to the specified academic year');
    }

    // Validate grading policy
    const gradingPolicy = await this.prisma.gradingPolicyVersion.findUnique({
      where: { id: dto.gradingPolicyVersionId },
    });
    if (!gradingPolicy) {
      throw new NotFoundException('Grading policy version not found');
    }
    if (gradingPolicy.academicYearId !== dto.academicYearId ||
      (gradingPolicy.gradeLevelId && gradingPolicy.gradeLevelId !== dto.gradeLevelId)) {
      throw new BadRequestException('Grading policy does not apply to this academic year and grade');
    }

    // Get class subjects for this class
    const classId = dto.classId || student.classId;
    if (!classId) {
      throw new BadRequestException('Student is not enrolled in a class');
    }

    // Get semester dates for filtering assessments
    const semester = await this.prisma.semester.findUnique({
      where: { id: dto.semesterId },
      select: { startDate: true, endDate: true },
    });
    if (!semester) {
      throw new NotFoundException('Semester not found');
    }

    const classSubjects = await this.prisma.classSubject.findMany({
      where: { classId },
      include: {
        subject: true,
        assessments: {
          where: {
            classSubject: {
              class: {
                academicYearId: dto.academicYearId,
              },
            },
            isPublished: true,
            gradingPolicyVersionId: dto.gradingPolicyVersionId,
            date: {
              gte: semester.startDate,
              lte: semester.endDate,
            },
          },
          include: {
            type: true, // Include AssessmentType relation
            grades: {
              where: { studentId: dto.studentId, isPublished: true, markStatus: 'PUBLISHED' },
            },
          },
        },
      },
    });

    // Get assessment weights and grading scale
    const assessmentWeights = this.getAssessmentWeights(gradingPolicy);
    const gradingScale = this.getGradingScale(gradingPolicy);

    // Calculate subject results
    const subjectResults: SubjectResult[] = [];
    let totalWeightedPercentage = 0;
    let totalCredits = 0;

    for (const classSubject of classSubjects) {
      const subject = classSubject.subject;
      const assessments = classSubject.assessments;
      if (assessments.length === 0) {
        throw new BadRequestException(`Result is incomplete: no published assessments exist for ${subject.name}`);
      }

      const assessmentScores: SubjectResult['assessmentScores'] = [];
      let subjectTotalScore = 0;
      let subjectTotalMaxScore = 0;
      const categoryTotals = new Map<string, { score: number; count: number; weight: number; label: string }>();

      for (const assessment of assessments) {
        const grade = assessment.grades[0];
        if (!grade) {
          throw new BadRequestException(`Result is incomplete: ${assessment.name} has no published mark for ${subject.name}`);
        }
        if (assessment.maxScore <= 0 || grade.score < 0 || grade.score > assessment.maxScore) {
          throw new BadRequestException(`Invalid mark recorded for ${assessment.name}`);
        }

        const assessmentTypeName = assessment.type?.name || assessment.typeId;
        const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
        const configuredWeight = Object.entries(assessmentWeights).find(([name]) =>
          key(name) === key(assessment.typeId) || key(name) === key(assessmentTypeName),
        )?.[1];
        if (typeof configuredWeight !== 'number' || !Number.isFinite(configuredWeight) || configuredWeight <= 0) {
          throw new BadRequestException(`No positive assessment weight is configured for ${assessmentTypeName}`);
        }
        const weight = configuredWeight > 1 ? configuredWeight / 100 : configuredWeight;
        const categoryKey = key(assessmentTypeName);
        const category = categoryTotals.get(categoryKey) || { score: 0, count: 0, weight, label: assessmentTypeName };
        if (Math.abs(category.weight - weight) > 0.000001) {
          throw new BadRequestException(`Conflicting configured weights for ${assessmentTypeName}`);
        }
        category.score += (grade.score / assessment.maxScore) * 100;
        category.count += 1;
        categoryTotals.set(categoryKey, category);
        const weightedScore = (grade.score / assessment.maxScore) * 100 * weight;

        assessmentScores.push({
          assessmentId: assessment.id,
          assessmentName: assessment.name,
          assessmentType: assessmentTypeName,
          score: grade.score,
          maxScore: assessment.maxScore,
          weight,
          weightedScore,
        });

        subjectTotalScore += grade.score;
        subjectTotalMaxScore += assessment.maxScore;
      }

      if (assessmentScores.length === 0) continue;

      const totalConfiguredWeight = [...categoryTotals.values()].reduce((sum, item) => sum + item.weight, 0);
      if (Math.abs(totalConfiguredWeight - 1) > 0.000001) {
        throw new BadRequestException(`Assessment weights for ${subject.name} must total 100%`);
      }
      const percentage = [...categoryTotals.values()].reduce(
        (sum, item) => sum + (item.score / item.count) * item.weight,
        0,
      ) / totalConfiguredWeight;
      const { grade: letterGrade, gpa: gpaPoints } = this.calculateGradeAndGPA(percentage, gradingScale);

      subjectResults.push({
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        assessmentScores,
        totalScore: subjectTotalScore,
        totalMaxScore: subjectTotalMaxScore,
        percentage: Math.round(percentage * 100) / 100,
        grade: letterGrade,
        gpaPoints,
      });

      totalWeightedPercentage += percentage * (subject.credits || 1);
      totalCredits += subject.credits || 1;
    }

    // Calculate overall score and GPA
    const overallPercentage = totalCredits > 0 ? totalWeightedPercentage / totalCredits : 0;
    const { grade: overallGrade, gpa: overallGPA } = this.calculateGradeAndGPA(overallPercentage, gradingScale);
    const passFailStatus = this.isPassingGrade(overallGrade, gradingScale) ? 'PASS' : 'FAIL';

    // Calculate rank in class
    const classStudents = await this.prisma.student.findMany({
      where: { classId: dto.classId || student.classId, status: 'ACTIVE' },
      select: { id: true },
    });

    let rankInClass: number | null = null;
    if (classStudents.length > 0) {
      // This would require calculating all students' results to rank properly
      // For now, we'll set it to null and calculate later
      rankInClass = null;
    }

    // Create or update semester result (unique constraint is studentId + semesterId)
    const existingResult = await this.prisma.semesterResult.findUnique({
      where: {
        studentId_semesterId: {
          studentId: dto.studentId,
          semesterId: dto.semesterId,
        },
      },
    });

    const subjectResultsJson = subjectResults.map((sr) => ({
      subjectId: sr.subjectId,
      subjectName: sr.subjectName,
      subjectCode: sr.subjectCode,
      assessmentScores: sr.assessmentScores,
      totalScore: sr.totalScore,
      totalMaxScore: sr.totalMaxScore,
      percentage: sr.percentage,
      grade: sr.grade,
      gpaPoints: sr.gpaPoints,
    }));

    let semesterResult: SemesterResult;

    if (existingResult && existingResult.status !== 'DRAFT' && existingResult.status !== 'CALCULATED') {
      throw new BadRequestException('Approved or published result snapshots are immutable; result correction is not currently available');
    }
    if (existingResult) {
      semesterResult = await this.prisma.semesterResult.update({
        where: { id: existingResult.id },
        data: {
          academicYearId: dto.academicYearId,
          gradeLevelId: dto.gradeLevelId,
          classId: dto.classId || student.classId,
          gradingPolicyVersionId: dto.gradingPolicyVersionId,
          subjectResults: subjectResultsJson,
          overallScore: Math.round(overallPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
          passFailStatus,
          rankInClass,
          calculatedAt: new Date(),
          calculatedById: dto.calculatedById,
          status: 'CALCULATED',
        },
      });
    } else {
      semesterResult = await this.prisma.semesterResult.create({
        data: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          semesterId: dto.semesterId,
          gradeLevelId: dto.gradeLevelId,
          classId: dto.classId || student.classId,
          gradingPolicyVersionId: dto.gradingPolicyVersionId,
          subjectResults: subjectResultsJson,
          overallScore: Math.round(overallPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
          passFailStatus,
          rankInClass,
          calculatedAt: new Date(),
          calculatedById: dto.calculatedById,
          status: 'CALCULATED',
        },
      });
    }

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.calculatedById,
        action: existingResult ? 'UPDATE' : 'CREATE',
        entity: 'SemesterResult',
        entityId: semesterResult.id,
        newData: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          semesterId: dto.semesterId,
          overallScore: semesterResult.overallScore,
          overallGrade: semesterResult.overallGrade,
          gpa: semesterResult.gpa,
          status: 'CALCULATED',
        },
      },
    });

    return semesterResult;
  }

  /**
   * Get semester result by ID
   */
  async getSemesterResultById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<SemesterResultWithRelations> {
    const result = await this.prisma.semesterResult.findUnique({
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
        semester: true,
        gradeLevel: true,
        class: true,
        gradingPolicyVersion: true,
        calculatedBy: {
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

    if (!result) {
      throw new NotFoundException('Semester result not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || result.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own results');
      }
      // Students can only see published results
      if (result.status !== 'PUBLISHED') {
        throw new ForbiddenException('Results are not yet published');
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
        where: { parentId: parent.id, studentId: result.studentId, isVerified: true },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s results');
      }
      if (result.status !== 'PUBLISHED') {
        throw new ForbiddenException('Results are not yet published');
      }
    }

    return result;
  }

  /**
   * Get semester results with filters and pagination
   */
  async getSemesterResults(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      semesterId?: string;
      gradeLevelId?: string;
      classId?: string;
      status?: ResultStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: SemesterResultWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      semesterId,
      gradeLevelId,
      classId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (semesterId) where.semesterId = semesterId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (classId) where.classId = classId;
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
      where.status = 'PUBLISHED';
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
      where.status = 'PUBLISHED';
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
      where.classId = { in: teacherClasses.map((c) => c.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.semesterResult.findMany({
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
          semester: true,
          gradeLevel: true,
          class: true,
          gradingPolicyVersion: true,
          calculatedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          reviewedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { calculatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.semesterResult.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review semester result (set to UNDER_REVIEW)
   */
  async reviewSemesterResult(
    id: string,
    reviewedById: string,
    userRole: UserRole,
    action: 'APPROVE' | 'REJECT',
  ): Promise<SemesterResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can review results');
    }

    const result = await this.prisma.semesterResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Semester result not found');
    }

    if (result.status !== 'DRAFT' && result.status !== 'CALCULATED' && result.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot review result with status: ${result.status}`);
    }

    const newStatus = action === 'APPROVE' ? 'APPROVED' : 'CALCULATED';

    const updated = await this.prisma.semesterResult.update({
      where: { id },
      data: {
        status: newStatus,
        reviewedById,
        reviewedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: reviewedById,
        action: 'UPDATE',
        entity: 'SemesterResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: newStatus },
      },
    });

    return updated;
  }

  /**
   * Approve semester result (final approval for publishing)
   */
  async approveSemesterResult(
    id: string,
    approvedById: string,
    userRole: UserRole,
  ): Promise<SemesterResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR'].includes(userRole)) {
      throw new ForbiddenException('Only admins, principals, and academic directors can approve results');
    }

    const result = await this.prisma.semesterResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Semester result not found');
    }

    if (result.status !== 'APPROVED' && result.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot approve result with status: ${result.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const approvedAt = new Date();
      const updated = await tx.semesterResult.update({
        where: { id },
        data: { status: 'APPROVED', approvedById, approvedAt },
      });
      await tx.auditLog.create({
        data: {
          userId: approvedById,
          action: 'UPDATE',
          entity: 'SemesterResult',
          entityId: id,
          oldData: { status: result.status },
          newData: { status: 'APPROVED', approvedAt },
        },
      });
      const student = await tx.student.findUnique({
        where: { id: result.studentId },
        select: {
          userId: true,
          parentRelations: {
            where: { isVerified: true },
            select: { parent: { select: { userId: true } } },
          },
        },
      });
      if (student) {
        const recipients = [
          student.userId,
          ...student.parentRelations.map(({ parent }) => parent.userId),
        ];
        await createInAppNotifications(
          tx,
          recipients.map((userId) => ({
            userId,
            type: NotificationType.RESULT_PUBLISHED,
            title: 'Semester results published',
            body: 'Your semester result is now available.',
            data: { resultId: id, studentId: result.studentId },
          })),
        );
      }
      return updated;
    });
  }

  /**
   * Publish semester result
   */
  async publishSemesterResult(
    id: string,
    publishedById: string,
    userRole: UserRole,
  ): Promise<SemesterResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR'].includes(userRole)) {
      throw new ForbiddenException('Only admins, principals, and academic directors can publish results');
    }

    const result = await this.prisma.semesterResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Semester result not found');
    }

    if (result.status !== 'APPROVED') {
      throw new BadRequestException(`Only approved results can be published. Current status: ${result.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const publishedAt = new Date();
      const updated = await tx.semesterResult.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt },
      });
      await tx.auditLog.create({
        data: {
          userId: publishedById,
          action: 'UPDATE',
          entity: 'SemesterResult',
          entityId: id,
          oldData: { status: result.status },
          newData: { status: 'PUBLISHED', publishedAt },
        },
      });
      const student = await tx.student.findUnique({
        where: { id: result.studentId },
        select: {
          userId: true,
          parentRelations: {
            where: { isVerified: true },
            select: { parent: { select: { userId: true } } },
          },
        },
      });
      if (student) {
        const recipients = [
          student.userId,
          ...student.parentRelations.map(({ parent }) => parent.userId),
        ];
        await createInAppNotifications(
          tx,
          recipients.map((userId) => ({
            userId,
            type: NotificationType.RESULT_PUBLISHED,
            title: 'Annual results published',
            body: 'Your annual result is now available.',
            data: { resultId: id, studentId: result.studentId },
          })),
        );
      }
      return updated;
    });
  }

  /**
   * Get semester result statistics
   */
  async getSemesterResultStatistics(
    academicYearId?: string,
    semesterId?: string,
    classId?: string,
    gradeLevelId?: string,
  ): Promise<{
    total: number;
    draft: number;
    calculated: number;
    underReview: number;
    approved: number;
    published: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; count: number }[];
    averageGPA: number;
    averageScore: number;
    passRate: number;
    classAverages: { classId: string; averageScore: number; count: number }[];
    gradeAverages: { gradeLevelId: string; gradeLevelName: string; averageScore: number; count: number }[];
    subjectAverages: { subjectId: string; subjectName: string; averageScore: number; count: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (semesterId) where.semesterId = semesterId;
    if (classId) where.classId = classId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;

    const [total, draft, calculated, underReview, approved, published, byGradeLevel, allResults] = await Promise.all([
      this.prisma.semesterResult.count({ where }),
      this.prisma.semesterResult.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.semesterResult.count({ where: { ...where, status: 'CALCULATED' } }),
      this.prisma.semesterResult.count({ where: { ...where, status: 'UNDER_REVIEW' } }),
      this.prisma.semesterResult.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.semesterResult.count({ where: { ...where, status: 'PUBLISHED' } }),
      this.prisma.semesterResult.groupBy({
        by: ['gradeLevelId'],
        where,
        _count: true,
      }),
      this.prisma.semesterResult.findMany({
        where: { ...where, status: { in: ['APPROVED', 'PUBLISHED'] } },
        select: { gpa: true, overallScore: true, passFailStatus: true, classId: true, gradeLevelId: true, subjectResults: true },
      }),
    ]);

    // Calculate average GPA
    const validGPAs = allResults.filter((r) => r.gpa !== null).map((r) => r.gpa!);
    const averageGPA = validGPAs.length > 0
      ? validGPAs.reduce((a, b) => a + b, 0) / validGPAs.length
      : 0;

    const validScores = allResults.filter((r) => r.overallScore !== null);
    const averageScore = validScores.length > 0
      ? validScores.reduce((sum, result) => sum + result.overallScore!, 0) / validScores.length
      : 0;
    const passingResults = allResults.filter((r) => r.passFailStatus === 'PASS');
    const passRate = allResults.length > 0 ? (passingResults.length / allResults.length) * 100 : 0;

    // Get grade level names
    const gradeLevelIds = byGradeLevel.map((g) => g.gradeLevelId);
    const gradeLevels = await this.prisma.gradeLevel.findMany({
      where: { id: { in: gradeLevelIds } },
      select: { id: true, name: true },
    });

    const gradeLevelMap = new Map(gradeLevels.map((g) => [g.id, g.name]));
    const gradeAverages = [...new Set(allResults.map((result) => result.gradeLevelId))].map((id) => {
      const records = allResults.filter((result) => result.gradeLevelId === id && result.overallScore !== null);
      return {
        gradeLevelId: id,
        gradeLevelName: gradeLevelMap.get(id) ?? id,
        averageScore: records.length ? records.reduce((sum, result) => sum + result.overallScore!, 0) / records.length : 0,
        count: records.length,
      };
    });
    const classAverages = [...new Set(allResults.map((result) => result.classId).filter((id): id is string => Boolean(id)))].map((id) => {
      const records = allResults.filter((result) => result.classId === id && result.overallScore !== null);
      return {
        classId: id,
        averageScore: records.length ? records.reduce((sum, result) => sum + result.overallScore!, 0) / records.length : 0,
        count: records.length,
      };
    });
    const subjects = new Map<string, { name: string; scores: number[] }>();
    for (const result of allResults) {
      const rows = result.subjectResults as Array<{ subjectId?: string; subjectName?: string; percentage?: number }>;
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!row.subjectId || typeof row.percentage !== 'number') continue;
        const subject = subjects.get(row.subjectId) ?? { name: row.subjectName ?? row.subjectId, scores: [] };
        subject.scores.push(row.percentage);
        subjects.set(row.subjectId, subject);
      }
    }
    const subjectAverages = [...subjects.entries()].map(([subjectId, value]) => ({
      subjectId,
      subjectName: value.name,
      averageScore: value.scores.reduce((sum, score) => sum + score, 0) / value.scores.length,
      count: value.scores.length,
    }));

    return {
      total,
      draft,
      calculated,
      underReview,
      approved,
      published,
      byGradeLevel: byGradeLevel.map((g) => ({
        gradeLevelId: g.gradeLevelId,
        gradeLevelName: gradeLevelMap.get(g.gradeLevelId) || 'Unknown',
        count: g._count,
      })),
      averageGPA: Math.round(averageGPA * 100) / 100,
      averageScore: Math.round(averageScore * 100) / 100,
      passRate: Math.round(passRate * 100) / 100,
      classAverages,
      gradeAverages,
      subjectAverages,
    };
  }

  // ============================================
  // ANNUAL RESULT METHODS
  // ============================================

  /**
   * Calculate annual result for a student (combines both semesters)
   */
  async calculateAnnualResult(
    dto: CalculateAnnualResultDto,
  ): Promise<AnnualResult> {
    // Validate student exists
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: { class: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Validate academic year
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate grading policy
    const gradingPolicy = await this.prisma.gradingPolicyVersion.findUnique({
      where: { id: dto.gradingPolicyVersionId },
    });
    if (!gradingPolicy) {
      throw new NotFoundException('Grading policy version not found');
    }

    // Validate promotion policy if provided
    let promotionPolicy: PromotionPolicyVersion | null = null;
    if (dto.promotionPolicyVersionId) {
      promotionPolicy = await this.prisma.promotionPolicyVersion.findUnique({
        where: { id: dto.promotionPolicyVersionId },
      });
      if (!promotionPolicy) {
        throw new NotFoundException('Promotion policy version not found');
      }
      if (promotionPolicy.academicYearId !== dto.academicYearId ||
        (promotionPolicy.gradeLevelId && promotionPolicy.gradeLevelId !== dto.gradeLevelId)) {
        throw new BadRequestException('Promotion policy does not apply to this academic year and grade');
      }
    }

    // Get both semesters
    const semesters = await this.prisma.semester.findMany({
      where: { academicYearId: dto.academicYearId },
      orderBy: { name: 'asc' },
    });

    if (semesters.length !== 2) {
      throw new BadRequestException('Annual results require exactly 2 semesters');
    }

    // Get semester results
    const semesterResults = await this.prisma.semesterResult.findMany({
      where: {
        studentId: dto.studentId,
        academicYearId: dto.academicYearId,
        status: { in: ['APPROVED', 'PUBLISHED'] },
      },
      include: { semester: true },
    });

    if (semesterResults.length !== 2) {
      throw new BadRequestException('Both semester results must be approved/published before calculating annual result');
    }
    if (!semesterResults.some((result) => result.semester.name === 'SEMESTER_1') ||
      !semesterResults.some((result) => result.semester.name === 'SEMESTER_2')) {
      throw new BadRequestException('Annual calculation requires one result for each configured semester');
    }
    if (semesterResults.some((result) => result.gradeLevelId !== dto.gradeLevelId || result.gradingPolicyVersionId !== dto.gradingPolicyVersionId)) {
      throw new BadRequestException('Semester results must use the same grade and grading policy as the annual result');
    }

    if (gradingPolicy.academicYearId !== dto.academicYearId ||
      (gradingPolicy.gradeLevelId && gradingPolicy.gradeLevelId !== dto.gradeLevelId)) {
      throw new BadRequestException('Grading policy does not apply to this academic year and grade');
    }
    const semesterWeights = gradingPolicy.semesterWeights as Record<string, number>;
    const normalizedSemesterWeights = ['semester1', 'semester2'].map((key) => {
      const value = Object.entries(semesterWeights ?? {}).find(([name]) => name.toLowerCase().replace(/[^a-z0-9]/g, '') === key)?.[1];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new BadRequestException(`A positive ${key} weight is required by the grading policy`);
      }
      return value > 1 ? value / 100 : value;
    });
    if (Math.abs(normalizedSemesterWeights.reduce((sum, value) => sum + value, 0) - 1) > 0.000001) {
      throw new BadRequestException('Semester weights must total 100%');
    }

    // Combine subject results from both semesters
    const subjectMap = new Map<string, {
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      semester1Score: number | null;
      semester1Grade: string | null;
      semester2Score: number | null;
      semester2Grade: string | null;
      annualPercentage: number;
      annualGrade: string;
      annualGPA: number;
    }>();

    for (const semResult of semesterResults) {
      const subResults = semResult.subjectResults as Array<{
        subjectId: string;
        subjectName: string;
        subjectCode: string;
        percentage: number;
        grade: string;
        gpaPoints: number;
      }>;

      for (const subResult of subResults) {
        const existing = subjectMap.get(subResult.subjectId);
        if (existing) {
          if (semResult.semester.name === 'SEMESTER_1') {
            existing.semester1Score = subResult.percentage;
            existing.semester1Grade = subResult.grade;
          } else {
            existing.semester2Score = subResult.percentage;
            existing.semester2Grade = subResult.grade;
          }
        } else {
          subjectMap.set(subResult.subjectId, {
            subjectId: subResult.subjectId,
            subjectName: subResult.subjectName,
            subjectCode: subResult.subjectCode,
            semester1Score: semResult.semester.name === 'SEMESTER_1' ? subResult.percentage : null,
            semester1Grade: semResult.semester.name === 'SEMESTER_1' ? subResult.grade : null,
            semester2Score: semResult.semester.name === 'SEMESTER_2' ? subResult.percentage : null,
            semester2Grade: semResult.semester.name === 'SEMESTER_2' ? subResult.grade : null,
            annualPercentage: 0,
            annualGrade: '',
            annualGPA: 0,
          });
        }
      }
    }
    if (subjectMap.size === 0) throw new BadRequestException('Annual result is incomplete: no subject results are available');

    const creditRows = await this.prisma.subject.findMany({
      where: { id: { in: [...subjectMap.keys()] } },
      select: { id: true, credits: true },
    });
    const creditsBySubject = new Map(creditRows.map((subject) => [subject.id, subject.credits || 1]));

    // Calculate annual percentages and grades
    const gradingScale = this.getGradingScale(gradingPolicy);
    let totalWeightedPercentage = 0;
    let totalCredits = 0;

    for (const [, subject] of subjectMap) {
      if (subject.semester1Score === null || subject.semester2Score === null) {
        throw new BadRequestException(`Annual result is incomplete for ${subject.subjectName}: a semester result is missing`);
      }
      const sem1Score = subject.semester1Score;
      const sem2Score = subject.semester2Score;
      const sem1Weight = normalizedSemesterWeights[0];
      const sem2Weight = normalizedSemesterWeights[1];

      subject.annualPercentage = Math.round((sem1Score * sem1Weight + sem2Score * sem2Weight) * 100) / 100;
      const { grade, gpa } = this.calculateGradeAndGPA(subject.annualPercentage, gradingScale);
      subject.annualGrade = grade;
      subject.annualGPA = gpa;

      const credits = creditsBySubject.get(subject.subjectId) ?? 1;
      totalWeightedPercentage += subject.annualPercentage * credits;
      totalCredits += credits;
    }

    // Calculate overall annual GPA and grade
    const overallAnnualPercentage = totalCredits > 0 ? totalWeightedPercentage / totalCredits : 0;
    const { grade: overallGrade, gpa: overallGPA } = this.calculateGradeAndGPA(overallAnnualPercentage, gradingScale);

    const promotionRules = promotionPolicy?.rules as {
      minimumOverallScore?: number;
      maximumFailures?: number;
      passThreshold?: number;
      minimumPassMark?: number;
      maxFailedForPromotion?: number;
    } | undefined;
    const passThreshold = promotionRules?.passThreshold ?? promotionRules?.minimumPassMark;
    const maxFailedForPromotion = promotionRules?.maxFailedForPromotion ?? promotionRules?.maximumFailures ?? 0;
    const failedSubjects = [...subjectMap.values()].filter((subject) =>
      passThreshold !== undefined
        ? subject.annualPercentage < passThreshold
        : !this.isPassingGrade(subject.annualGrade, gradingScale),
    ).length;
    const overallPass = passThreshold !== undefined
      ? overallAnnualPercentage >= passThreshold
      : this.isPassingGrade(overallGrade, gradingScale);
    const passFailStatus = overallPass && failedSubjects <= maxFailedForPromotion ? 'PASS' : 'FAIL';

    // Calculate rank in class and grade
    const rankInClass: number | null = null;
    const rankInGrade: number | null = null;

    // Create or update annual result
    const existingResult = await this.prisma.annualResult.findUnique({
      where: {
        studentId_academicYearId: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
        },
      },
    });

    const subjectResultsJson = Array.from(subjectMap.values()).map((s) => ({
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      subjectCode: s.subjectCode,
      semester1Score: s.semester1Score,
      semester1Grade: s.semester1Grade,
      semester2Score: s.semester2Score,
      semester2Grade: s.semester2Grade,
      annualPercentage: s.annualPercentage,
      annualGrade: s.annualGrade,
      annualGPA: s.annualGPA,
    }));

    const semesterResultsJson = semesterResults.map((sr) => ({
      semesterId: sr.semesterId,
      semesterName: sr.semester.name,
      overallScore: sr.overallScore,
      overallGrade: sr.overallGrade,
      gpa: sr.gpa,
      subjectResults: sr.subjectResults,
    }));

    let annualResult: AnnualResult;

    if (existingResult && existingResult.status !== 'DRAFT' && existingResult.status !== 'CALCULATED') {
      throw new BadRequestException('Approved or published annual result snapshots are immutable; result correction is not currently available');
    }
    if (existingResult) {
      annualResult = await this.prisma.annualResult.update({
        where: { id: existingResult.id },
        data: {
          gradeLevelId: dto.gradeLevelId,
          classId: dto.classId || student.classId,
          streamId: dto.streamId,
          gradingPolicyVersionId: dto.gradingPolicyVersionId,
          promotionPolicyVersionId: dto.promotionPolicyVersionId,
          subjectResults: subjectResultsJson,
          semesterResults: semesterResultsJson,
          overallScore: Math.round(overallAnnualPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
          rankInClass,
          rankInGrade,
          passFailStatus,
          calculatedAt: new Date(),
          calculatedById: dto.calculatedById,
          status: 'CALCULATED',
        },
      });
    } else {
      annualResult = await this.prisma.annualResult.create({
        data: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          gradeLevelId: dto.gradeLevelId,
          classId: dto.classId,
          streamId: dto.streamId,
          gradingPolicyVersionId: dto.gradingPolicyVersionId,
          promotionPolicyVersionId: dto.promotionPolicyVersionId,
          subjectResults: subjectResultsJson,
          semesterResults: semesterResultsJson,
          overallScore: Math.round(overallAnnualPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
          rankInClass,
          rankInGrade,
          passFailStatus,
          calculatedAt: new Date(),
          calculatedById: dto.calculatedById,
          status: 'CALCULATED',
        },
      });
    }

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: dto.calculatedById,
        action: existingResult ? 'UPDATE' : 'CREATE',
        entity: 'AnnualResult',
        entityId: annualResult.id,
        newData: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          overallScore: annualResult.overallScore,
          overallGrade: annualResult.overallGrade,
          gpa: annualResult.gpa,
          passFailStatus: annualResult.passFailStatus,
          status: 'CALCULATED',
        },
      },
    });

    return annualResult;
  }

  /**
   * Get annual result by ID
   */
  async getAnnualResultById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<AnnualResultWithRelations> {
    const result = await this.prisma.annualResult.findUnique({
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
        gradeLevel: true,
        class: true,
        stream: true,
        gradingPolicyVersion: true,
        promotionPolicyVersion: true,
        calculatedBy: {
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

    if (!result) {
      throw new NotFoundException('Annual result not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || result.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own results');
      }
      if (result.status !== 'PUBLISHED') {
        throw new ForbiddenException('Results are not yet published');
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
        where: { parentId: parent.id, studentId: result.studentId, isVerified: true },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s results');
      }
      if (result.status !== 'PUBLISHED') {
        throw new ForbiddenException('Results are not yet published');
      }
    }

    return result;
  }

  /**
   * Get annual results with filters and pagination
   */
  async getAnnualResults(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      gradeLevelId?: string;
      classId?: string;
      status?: ResultStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: AnnualResultWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      gradeLevelId,
      classId,
      status,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (classId) where.classId = classId;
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
      where.status = 'PUBLISHED';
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
      where.status = 'PUBLISHED';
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
      where.classId = { in: teacherClasses.map((c) => c.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.annualResult.findMany({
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
          gradeLevel: true,
          class: true,
          stream: true,
          gradingPolicyVersion: true,
          promotionPolicyVersion: true,
          calculatedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          reviewedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { calculatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.annualResult.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review annual result (set to UNDER_REVIEW)
   */
  async reviewAnnualResult(
    id: string,
    reviewedById: string,
    userRole: UserRole,
    action: 'APPROVE' | 'REJECT',
  ): Promise<AnnualResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can review results');
    }

    const result = await this.prisma.annualResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Annual result not found');
    }

    if (result.status !== 'DRAFT' && result.status !== 'CALCULATED' && result.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot review result with status: ${result.status}`);
    }

    const newStatus = action === 'APPROVE' ? 'APPROVED' : 'CALCULATED';

    const updated = await this.prisma.annualResult.update({
      where: { id },
      data: {
        status: newStatus,
        reviewedById,
        reviewedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: reviewedById,
        action: 'UPDATE',
        entity: 'AnnualResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: newStatus },
      },
    });

    return updated;
  }

  /**
   * Approve annual result
   */
  async approveAnnualResult(
    id: string,
    approvedById: string,
    userRole: UserRole,
  ): Promise<AnnualResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR'].includes(userRole)) {
      throw new ForbiddenException('Only admins, principals, and academic directors can approve results');
    }

    const result = await this.prisma.annualResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Annual result not found');
    }

    if (result.status !== 'APPROVED' && result.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot approve result with status: ${result.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const approvedAt = new Date();
      const updated = await tx.annualResult.update({
        where: { id },
        data: { status: 'APPROVED', approvedById, approvedAt },
      });
      await tx.auditLog.create({
        data: {
          userId: approvedById,
          action: 'UPDATE',
          entity: 'AnnualResult',
          entityId: id,
          oldData: { status: result.status },
          newData: { status: 'APPROVED', approvedAt },
        },
      });
      return updated;
    });
  }

  /**
   * Publish annual result
   */
  async publishAnnualResult(
    id: string,
    publishedById: string,
    userRole: UserRole,
  ): Promise<AnnualResult> {
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR'].includes(userRole)) {
      throw new ForbiddenException('Only admins, principals, and academic directors can publish results');
    }

    const result = await this.prisma.annualResult.findUnique({
      where: { id },
    });

    if (!result) {
      throw new NotFoundException('Annual result not found');
    }

    if (result.status !== 'APPROVED') {
      throw new BadRequestException(`Only approved results can be published. Current status: ${result.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const publishedAt = new Date();
      const updated = await tx.annualResult.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt },
      });
      await tx.auditLog.create({
        data: {
          userId: publishedById,
          action: 'UPDATE',
          entity: 'AnnualResult',
          entityId: id,
          oldData: { status: result.status },
          newData: { status: 'PUBLISHED', publishedAt },
        },
      });
      return updated;
    });
  }

  /**
   * Get annual result statistics
   */
  async getAnnualResultStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    draft: number;
    calculated: number;
    underReview: number;
    approved: number;
    published: number;
    passCount: number;
    failCount: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; pass: number; fail: number; total: number }[];
    averageGPA: number;
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [total, draft, calculated, underReview, approved, published, passCount, failCount, byGradeLevel, allResults] = await Promise.all([
      this.prisma.annualResult.count({ where }),
      this.prisma.annualResult.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.annualResult.count({ where: { ...where, status: 'CALCULATED' } }),
      this.prisma.annualResult.count({ where: { ...where, status: 'UNDER_REVIEW' } }),
      this.prisma.annualResult.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.annualResult.count({ where: { ...where, status: 'PUBLISHED' } }),
      this.prisma.annualResult.count({ where: { ...where, passFailStatus: 'PASS' } }),
      this.prisma.annualResult.count({ where: { ...where, passFailStatus: 'FAIL' } }),
      this.prisma.annualResult.groupBy({
        by: ['gradeLevelId'],
        where,
        _count: true,
      }),
      this.prisma.annualResult.findMany({
        where: { ...where, status: { in: ['APPROVED', 'PUBLISHED'] } },
        select: { gpa: true, passFailStatus: true, gradeLevelId: true },
      }),
    ]);

    // Calculate average GPA
    const validGPAs = allResults.filter((r) => r.gpa !== null).map((r) => r.gpa!);
    const averageGPA = validGPAs.length > 0
      ? validGPAs.reduce((a, b) => a + b, 0) / validGPAs.length
      : 0;

    // Get grade level names and pass/fail counts
    const gradeLevelIds = byGradeLevel.map((g) => g.gradeLevelId);
    const gradeLevels = await this.prisma.gradeLevel.findMany({
      where: { id: { in: gradeLevelIds } },
      select: { id: true, name: true },
    });

    const gradeLevelMap = new Map(gradeLevels.map((g) => [g.id, g.name]));

    const gradeLevelStats = new Map<string, { pass: number; fail: number; total: number }>();
    for (const result of allResults) {
      if (!result.gradeLevelId) continue;
      const stats = gradeLevelStats.get(result.gradeLevelId) || { pass: 0, fail: 0, total: 0 };
      if (result.passFailStatus === 'PASS') stats.pass++;
      else if (result.passFailStatus === 'FAIL') stats.fail++;
      stats.total++;
      gradeLevelStats.set(result.gradeLevelId, stats);
    }

    return {
      total,
      draft,
      calculated,
      underReview,
      approved,
      published,
      passCount,
      failCount,
      byGradeLevel: byGradeLevel.map((g) => ({
        gradeLevelId: g.gradeLevelId,
        gradeLevelName: gradeLevelMap.get(g.gradeLevelId) || 'Unknown',
        pass: gradeLevelStats.get(g.gradeLevelId)?.pass || 0,
        fail: gradeLevelStats.get(g.gradeLevelId)?.fail || 0,
        total: gradeLevelStats.get(g.gradeLevelId)?.total || g._count,
      })),
      averageGPA: Math.round(averageGPA * 100) / 100,
    };
  }
}
