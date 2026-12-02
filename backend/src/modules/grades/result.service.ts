import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  ResultStatus,
  SemesterResult,
  AnnualResult,
  Student,
  Class,
  GradeLevel,
  AcademicYear,
  Semester,
  Subject,
  User,
  GradingPolicyVersion,
  PromotionPolicyVersion,
  Grade,
  Assessment,
  ClassSubject,
} from '@prisma/client';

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
  }> {
    const gradingScale = gradingPolicy.gradingScale as Array<{
      min: number;
      max: number;
      grade: string;
      gpa: number;
    }>;
    return gradingScale || [
      { min: 90, max: 100, grade: 'A+', gpa: 4.0 },
      { min: 85, max: 89, grade: 'A', gpa: 3.75 },
      { min: 80, max: 84, grade: 'A-', gpa: 3.5 },
      { min: 75, max: 79, grade: 'B+', gpa: 3.25 },
      { min: 70, max: 74, grade: 'B', gpa: 3.0 },
      { min: 65, max: 69, grade: 'B-', gpa: 2.75 },
      { min: 60, max: 64, grade: 'C+', gpa: 2.5 },
      { min: 55, max: 59, grade: 'C', gpa: 2.25 },
      { min: 50, max: 54, grade: 'C-', gpa: 2.0 },
      { min: 45, max: 49, grade: 'D', gpa: 1.5 },
      { min: 0, max: 44, grade: 'F', gpa: 0.0 },
    ];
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
    // Default to lowest grade
    const lowest = gradingScale.reduce((a, b) => (a.min < b.min ? a : b));
    return { grade: lowest.grade, gpa: lowest.gpa };
  }

  /**
   * Get assessment weights from GradingPolicyVersion
   */
  private getAssessmentWeights(gradingPolicy: GradingPolicyVersion): Record<string, number> {
    const weights = gradingPolicy.assessmentWeights as Record<string, number>;
    return weights || {
      QUIZ: 0.1,
      ASSIGNMENT: 0.15,
      CLASSWORK: 0.1,
      PROJECT: 0.15,
      MIDTERM: 0.2,
      FINAL: 0.3,
    };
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
            date: {
              gte: semester.startDate,
              lte: semester.endDate,
            },
          },
          include: {
            type: true, // Include AssessmentType relation
            grades: {
              where: { studentId: dto.studentId },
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
      if (assessments.length === 0) continue;

      const assessmentScores = [];
      let subjectTotalScore = 0;
      let subjectTotalMaxScore = 0;

      for (const assessment of assessments) {
        const grade = assessment.grades[0];
        if (!grade) continue;

        const assessmentTypeName = assessment.type?.name || assessment.typeId;
        const weight = assessmentWeights[assessment.typeId] || assessmentWeights[assessmentTypeName] || 0;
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

      const percentage = (subjectTotalScore / subjectTotalMaxScore) * 100;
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

    if (existingResult) {
      semesterResult = await this.prisma.semesterResult.update({
        where: { id: existingResult.id },
        data: {
          subjectResults: subjectResultsJson,
          overallScore: Math.round(overallPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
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
          classId: dto.classId,
          gradingPolicyVersionId: dto.gradingPolicyVersionId,
          subjectResults: subjectResultsJson,
          overallScore: Math.round(overallPercentage * 100) / 100,
          overallGrade,
          gpa: Math.round(overallGPA * 100) / 100,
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
        where: { parentId: parent.id, studentId: result.studentId },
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
        where: { parentId: parent.id },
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

    const updated = await this.prisma.semesterResult.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById,
        approvedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: approvedById,
        action: 'UPDATE',
        entity: 'SemesterResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: 'APPROVED' },
      },
    });

    return updated;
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

    const updated = await this.prisma.semesterResult.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: publishedById,
        action: 'UPDATE',
        entity: 'SemesterResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: 'PUBLISHED' },
      },
    });

    return updated;
  }

  /**
   * Get semester result statistics
   */
  async getSemesterResultStatistics(
    academicYearId?: string,
    semesterId?: string,
  ): Promise<{
    total: number;
    draft: number;
    calculated: number;
    underReview: number;
    approved: number;
    published: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; count: number }[];
    averageGPA: number;
    passRate: number;
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (semesterId) where.semesterId = semesterId;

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
        select: { gpa: true, overallScore: true },
      }),
    ]);

    // Calculate average GPA
    const validGPAs = allResults.filter((r) => r.gpa !== null).map((r) => r.gpa!);
    const averageGPA = validGPAs.length > 0
      ? validGPAs.reduce((a, b) => a + b, 0) / validGPAs.length
      : 0;

    // Calculate pass rate (assuming 50% is passing)
    const passingResults = allResults.filter((r) => r.overallScore !== null && r.overallScore! >= 50);
    const passRate = allResults.length > 0 ? (passingResults.length / allResults.length) * 100 : 0;

    // Get grade level names
    const gradeLevelIds = byGradeLevel.map((g) => g.gradeLevelId);
    const gradeLevels = await this.prisma.gradeLevel.findMany({
      where: { id: { in: gradeLevelIds } },
      select: { id: true, name: true },
    });

    const gradeLevelMap = new Map(gradeLevels.map((g) => [g.id, g.name]));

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
      passRate: Math.round(passRate * 100) / 100,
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

    // Get semester weights
    const semesterWeights = gradingPolicy.semesterWeights as Record<string, number> || {
      SEMESTER_1: 0.5,
      SEMESTER_2: 0.5,
    };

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
        const semesterWeight = semesterWeights[semResult.semester.name] || 0.5;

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

    // Calculate annual percentages and grades
    const gradingScale = this.getGradingScale(gradingPolicy);
    let totalWeightedPercentage = 0;
    let totalCredits = 0;

    for (const [, subject] of subjectMap) {
      const sem1Score = subject.semester1Score || 0;
      const sem2Score = subject.semester2Score || 0;
      const sem1Weight = semesterWeights['SEMESTER_1'] || 0.5;
      const sem2Weight = semesterWeights['SEMESTER_2'] || 0.5;

      subject.annualPercentage = Math.round((sem1Score * sem1Weight + sem2Score * sem2Weight) * 100) / 100;
      const { grade, gpa } = this.calculateGradeAndGPA(subject.annualPercentage, gradingScale);
      subject.annualGrade = grade;
      subject.annualGPA = gpa;

      totalWeightedPercentage += subject.annualPercentage;
      totalCredits += 1;
    }

    // Calculate overall annual GPA and grade
    const overallAnnualPercentage = totalCredits > 0 ? totalWeightedPercentage / totalCredits : 0;
    const { grade: overallGrade, gpa: overallGPA } = this.calculateGradeAndGPA(overallAnnualPercentage, gradingScale);

    // Determine pass/fail status based on promotion policy
    let passFailStatus: string = 'PASS';
    if (promotionPolicy) {
      const rules = promotionPolicy.rules as any;
      // This would implement the actual promotion logic
      // For now, assume passing if overall >= 50
      passFailStatus = overallAnnualPercentage >= 50 ? 'PASS' : 'FAIL';
    } else {
      passFailStatus = overallAnnualPercentage >= 50 ? 'PASS' : 'FAIL';
    }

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

    if (existingResult) {
      annualResult = await this.prisma.annualResult.update({
        where: { id: existingResult.id },
        data: {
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
        where: { parentId: parent.id, studentId: result.studentId },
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
        where: { parentId: parent.id },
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

    const updated = await this.prisma.annualResult.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById,
        approvedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: approvedById,
        action: 'UPDATE',
        entity: 'AnnualResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: 'APPROVED' },
      },
    });

    return updated;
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

    const updated = await this.prisma.annualResult.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: publishedById,
        action: 'UPDATE',
        entity: 'AnnualResult',
        entityId: id,
        oldData: { status: result.status },
        newData: { status: 'PUBLISHED' },
      },
    });

    return updated;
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