import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole, AdmissionStatus, AdmissionApplication, Student, Parent, AcademicYear, GradeLevel, Class, EnrollmentStatus, User, AdmissionParent } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { StudentIdService } from './student-id.service';

export interface CreateAdmissionApplicationDto {
  academicYearId: string;
  gradeLevelId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  gender: 'MALE' | 'FEMALE';
  address?: string;
  previousSchool?: string;
  previousGrade?: string;
  phone?: string;
  email?: string;
  parentFirstName?: string;
  parentLastName?: string;
  parentRelationship?: string;
  parentPhone?: string;
  parentEmail?: string;
  parentOccupation?: string;
  parentAddress?: string;
}

export interface CreateEmergencyContactDto {
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary?: boolean;
}

export interface ReviewAdmissionApplicationDto {
  status: 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'CORRECTION_REQUESTED';
  reviewNotes?: string;
  rejectionReason?: string;
  classId?: string;
}

export interface AdmissionApplicationWithRelations extends AdmissionApplication {
  academicYear: AcademicYear;
  gradeLevel: GradeLevel;
  student?: Student | null;
  reviewedBy?: Pick<User, 'id' | 'firstName' | 'lastName'> | null;
  documents?: any[];
  parentRelations?: AdmissionParent[];
  emergencyContacts?: any[];
}

@Injectable()
export class AdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly studentIdService: StudentIdService,
  ) {}

  /**
   * Generate a unique application number
   * Format: ADM-{year}-{sequence}
   */
  private async generateApplicationNumber(academicYearId: string): Promise<string> {
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
      select: { name: true },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    const year = academicYear.name.split('-')[0]; // e.g., "2024" from "2024-2025"

    // Find the latest application for this academic year
    const latestApplication = await this.prisma.admissionApplication.findFirst({
      where: { academicYearId },
      orderBy: { applicationNo: 'desc' },
      select: { applicationNo: true },
    });

    let sequence = 1;
    if (latestApplication?.applicationNo) {
      const match = latestApplication.applicationNo.match(/ADM-\d{4}-(\d+)/);
      if (match) {
        sequence = parseInt(match[1], 10) + 1;
      }
    }

    return `ADM-${year}-${sequence.toString().padStart(4, '0')}`;
  }

  /**
   * Create a new admission application
   */
  async createAdmissionApplication(
    dto: CreateAdmissionApplicationDto,
    createdById: string,
  ): Promise<AdmissionApplication> {
    // Validate academic year exists and is open for admissions
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    if (academicYear.status !== 'ACTIVE') {
      throw new BadRequestException('Admissions are only open for active academic years');
    }

    // Validate grade level exists and belongs to school
    const gradeLevel = await this.prisma.gradeLevel.findUnique({
      where: { id: dto.gradeLevelId },
    });

    if (!gradeLevel) {
      throw new NotFoundException('Grade level not found');
    }

    // Check if student already has an application for this academic year
    const existingApplication = await this.prisma.admissionApplication.findFirst({
      where: {
        academicYearId: dto.academicYearId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        dateOfBirth: dto.dateOfBirth,
      },
    });

    if (existingApplication) {
      throw new BadRequestException('An application with the same student details already exists for this academic year');
    }

    // Generate application number
    const applicationNo = await this.generateApplicationNumber(dto.academicYearId);

    // Create admission application with parent relations
    const application = await this.prisma.admissionApplication.create({
      data: {
        applicationNo,
        academicYearId: dto.academicYearId,
        gradeLevelId: dto.gradeLevelId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        dateOfBirth: dto.dateOfBirth,
        gender: dto.gender,
        address: dto.address,
        previousSchool: dto.previousSchool,
        previousGrade: dto.previousGrade,
        phone: dto.phone,
        email: dto.email,
        status: 'SUBMITTED',
        submittedAt: new Date(),
        parentRelations: dto.parentFirstName && dto.parentLastName ? {
          create: {
            firstName: dto.parentFirstName,
            lastName: dto.parentLastName,
            relationship: dto.parentRelationship || 'Guardian',
            phone: dto.parentPhone || '',
            email: dto.parentEmail,
            occupation: dto.parentOccupation,
            address: dto.parentAddress,
            isPrimary: true,
            isVerified: false,
          },
        } : undefined,
      },
      include: {
        academicYear: true,
        gradeLevel: true,
        parentRelations: true,
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: createdById,
        action: 'CREATE',
        entity: 'AdmissionApplication',
        entityId: application.id,
        newData: {
          applicationNo: application.applicationNo,
          academicYearId: dto.academicYearId,
          gradeLevelId: dto.gradeLevelId,
          studentName: `${dto.firstName} ${dto.lastName}`,
          status: 'SUBMITTED',
        },
      },
    });

    return application;
  }

  /**
   * Get admission application by ID
   */
  async getAdmissionApplicationById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<AdmissionApplicationWithRelations> {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
      include: {
        academicYear: true,
        gradeLevel: true,
        student: true,
        reviewedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        documents: true,
        parentRelations: true,
        emergencyContacts: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    // Check authorization for parents
    if (userRole === 'PARENT') {
      const parentUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (!parentUser?.email) {
        throw new ForbiddenException('Parent profile not found');
      }
      // Check if parent is linked to this application
      const isLinked = application.parentRelations.some(
        (pr: AdmissionParent) => pr.email === parentUser.email
      );
      if (!isLinked) {
        throw new ForbiddenException('You can only view your own children\'s applications');
      }
    }

    return application;
  }

  /**
   * Get admission applications with filters and pagination
   */
  async getAdmissionApplications(
    userId: string,
    userRole: UserRole,
    filters: {
      academicYearId?: string;
      gradeLevelId?: string;
      status?: AdmissionStatus;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: AdmissionApplicationWithRelations[]; total: number; page: number; limit: number }> {
    const { academicYearId, gradeLevelId, status, page = 1, limit = 20 } = filters;

    const where: Record<string, unknown> = {};

    if (academicYearId) where.academicYearId = academicYearId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (status) where.status = status;

    // Scope by role
    if (userRole === 'PARENT') {
      const parentUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (!parentUser?.email) {
        return { data: [], total: 0, page, limit };
      }
      where.parentRelations = {
        some: { email: parentUser.email },
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.admissionApplication.findMany({
        where,
        include: {
          academicYear: true,
          gradeLevel: true,
          student: true,
          reviewedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          parentRelations: true,
        },
        orderBy: { submittedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.admissionApplication.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Review an admission application (approve/reject/waitlist/correction)
   * Only registrars, academic directors, principals, and admins can review
   */
  async reviewAdmissionApplication(
    id: string,
    dto: ReviewAdmissionApplicationDto,
    reviewedById: string,
    userRole: UserRole,
  ): Promise<AdmissionApplication> {
    // Check authorization
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can review admission applications');
    }

    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
      include: { academicYear: true, gradeLevel: true, student: true, parentRelations: true },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    const validStatuses: AdmissionStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUESTED'];
    if (!validStatuses.includes(application.status)) {
      throw new BadRequestException(`Cannot review application with status: ${application.status}`);
    }

    // Validate class if approving
    if (dto.status === 'APPROVED') {
      if (!dto.classId) {
        throw new BadRequestException('Class assignment is required when approving an application');
      }

      const classEntity = await this.prisma.class.findUnique({
        where: { id: dto.classId },
        include: { gradeLevel: true },
      });

      if (!classEntity) {
        throw new NotFoundException('Class not found');
      }

      if (classEntity.gradeLevelId !== application.gradeLevelId) {
        throw new BadRequestException('Class grade level does not match application grade level');
      }

      if (classEntity.academicYearId !== application.academicYearId) {
        throw new BadRequestException('Class academic year does not match application academic year');
      }

      // Check class capacity
      const currentEnrollment = await this.prisma.student.count({
        where: { classId: dto.classId, status: 'ACTIVE' },
      });

      if (currentEnrollment >= classEntity.capacity) {
        throw new BadRequestException('Class is at full capacity');
      }
    }

    const updatedApplication = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.admissionApplication.update({
        where: { id },
        data: {
          status: dto.status,
          reviewedById,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes,
          rejectionReason: dto.rejectionReason,
        },
        include: {
          academicYear: true,
          gradeLevel: true,
          student: true,
          parentRelations: true,
        },
      });

      // Create audit log
      await tx.auditLog.create({
        data: {
          userId: reviewedById,
          action: 'UPDATE',
          entity: 'AdmissionApplication',
          entityId: id,
          oldData: { status: application.status },
          newData: { status: dto.status, reviewNotes: dto.reviewNotes, rejectionReason: dto.rejectionReason },
        },
      });

      // If approved, create student record and enrollment
      if (dto.status === 'APPROVED') {
        // Create student if not exists
        let student = application.student;
        if (!student) {
          // Get primary parent from application
          const primaryParent = application.parentRelations.find((p) => p.isPrimary);
          let parentId: string | undefined;

          if (primaryParent && primaryParent.email) {
            // Check if parent exists in system
            const existingParent = await tx.parent.findFirst({
              where: {
                user: {
                  email: primaryParent.email,
                },
              },
            });
            if (existingParent) {
              parentId = existingParent.id;
            } else {
              // Create parent user and parent record
              const parentUser = await tx.user.create({
                data: {
                  email: primaryParent.email,
                  passwordHash: 'temp_password_change_on_login',
                  firstName: primaryParent.firstName,
                  lastName: primaryParent.lastName,
                  phone: primaryParent.phone,
                  role: 'PARENT',
                  status: 'PENDING',
                },
              });
              const parent = await tx.parent.create({
                data: {
                  userId: parentUser.id,
                  occupation: primaryParent.occupation,
                  phone: primaryParent.phone,
                  address: primaryParent.address,
                },
              });
              parentId = parent.id;
            }
          }

          // Create student user first
          const studentUser = await tx.user.create({
            data: {
              email: `${application.firstName.toLowerCase()}.${application.lastName.toLowerCase()}.${application.id.substring(0, 8)}@student.school.local`,
              passwordHash: 'temp_password_change_on_login',
              firstName: application.firstName,
              lastName: application.lastName,
              phone: application.phone,
              role: 'STUDENT',
              status: 'PENDING',
            },
          });

          student = await tx.student.create({
            data: {
              studentId: await this.studentIdService.generateStudentId(application.academicYearId),
              userId: studentUser.id,
              dateOfBirth: application.dateOfBirth,
              gender: application.gender,
              address: application.address,
              previousSchool: application.previousSchool,
              parentId,
              classId: dto.classId,
              gradeLevelId: application.gradeLevelId,
              enrollmentDate: new Date(),
              status: 'ACTIVE',
            },
          });

          // Update application with student ID
          await tx.admissionApplication.update({
            where: { id },
            data: { studentId: student.id },
          });
        } else {
          // Update existing student
          await tx.student.update({
            where: { id: student.id },
            data: {
              classId: dto.classId,
              gradeLevelId: application.gradeLevelId,
              status: 'ACTIVE',
              enrollmentDate: new Date(),
            },
          });
        }

        // Create enrollment history
        await tx.enrollmentHistory.create({
          data: {
            studentId: student.id,
            academicYearId: application.academicYearId,
            gradeLevelId: application.gradeLevelId,
            classId: dto.classId!,
            enrolledAt: new Date(),
            status: 'ACTIVE',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });

        // Update application status - keep as APPROVED
        // The enrollment is tracked separately via EnrollmentHistory
      }

      return updated;
    });

    return updatedApplication;
  }

  /**
   * Get admission statistics for dashboard
   */
  async getAdmissionStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    draft: number;
    submitted: number;
    underReview: number;
    correctionRequested: number;
    approved: number;
    rejected: number;
    waitlisted: number;
    cancelled: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; count: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [
      total,
      draft,
      submitted,
      underReview,
      correctionRequested,
      approved,
      rejected,
      waitlisted,
      cancelled,
      byGradeLevel,
    ] = await Promise.all([
      this.prisma.admissionApplication.count({ where }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'SUBMITTED' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'UNDER_REVIEW' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'CORRECTION_REQUESTED' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'REJECTED' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'WAITLISTED' } }),
      this.prisma.admissionApplication.count({ where: { ...where, status: 'CANCELLED' } }),
      this.prisma.admissionApplication.groupBy({
        by: ['gradeLevelId'],
        where,
        _count: true,
      }),
    ]);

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
      submitted,
      underReview,
      correctionRequested,
      approved,
      rejected,
      waitlisted,
      cancelled,
      byGradeLevel: byGradeLevel.map((g) => ({
        gradeLevelId: g.gradeLevelId,
        gradeLevelName: gradeLevelMap.get(g.gradeLevelId) || 'Unknown',
        count: g._count,
      })),
    };
  }

  /**
   * Update application status to UNDER_REVIEW
   */
  async setUnderReview(id: string, userId: string): Promise<AdmissionApplication> {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    if (application.status !== 'SUBMITTED') {
      throw new BadRequestException('Only submitted applications can be set to under review');
    }

    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: 'UNDER_REVIEW',
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'UPDATE',
        entity: 'AdmissionApplication',
        entityId: id,
        oldData: { status: application.status },
        newData: { status: 'UNDER_REVIEW' },
      },
    });

    return updated;
  }

  /**
   * Request correction on an application
   */
  async requestCorrection(id: string, userId: string, notes: string): Promise<AdmissionApplication> {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(application.status)) {
      throw new BadRequestException('Only submitted or under review applications can have corrections requested');
    }

    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: 'CORRECTION_REQUESTED',
        reviewedById: userId,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'UPDATE',
        entity: 'AdmissionApplication',
        entityId: id,
        oldData: { status: application.status },
        newData: { status: 'CORRECTION_REQUESTED', reviewNotes: notes },
      },
    });

    return updated;
  }

  /**
   * Cancel an application
   */
  async cancelApplication(id: string, userId: string): Promise<AdmissionApplication> {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    if (!['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUESTED'].includes(application.status)) {
      throw new BadRequestException('Cannot cancel application with current status');
    }

    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'UPDATE',
        entity: 'AdmissionApplication',
        entityId: id,
        oldData: { status: application.status },
        newData: { status: 'CANCELLED' },
      },
    });

    return updated;
  }

  // ============================================
  // EMERGENCY CONTACT METHODS
  // ============================================

  /**
   * Add an emergency contact to an admission application
   */
  async addEmergencyContact(
    applicationId: string,
    dto: CreateEmergencyContactDto,
    userId: string,
  ) {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    // Split name into firstName / lastName (best-effort: last word is lastName)
    const nameParts = dto.name.trim().split(/\s+/);
    const lastName = nameParts.length > 1 ? nameParts.pop()! : '';
    const firstName = nameParts.join(' ') || dto.name.trim();

    const contact = await this.prisma.admissionEmergencyContact.create({
      data: {
        applicationId,
        firstName,
        lastName,
        relationship: dto.relationship,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        isPrimary: dto.isPrimary ?? false,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'CREATE',
        entity: 'AdmissionEmergencyContact',
        entityId: contact.id,
        newData: { applicationId, name: dto.name, relationship: dto.relationship, phone: dto.phone },
      },
    });

    return contact;
  }

  /**
   * List emergency contacts for an application
   */
  async getEmergencyContacts(applicationId: string) {
    const application = await this.prisma.admissionApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundException('Admission application not found');
    }

    return this.prisma.admissionEmergencyContact.findMany({
      where: { applicationId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Remove an emergency contact
   */
  async removeEmergencyContact(id: string, userId: string) {
    const contact = await this.prisma.admissionEmergencyContact.findUnique({
      where: { id },
    });

    if (!contact) {
      throw new NotFoundException('Emergency contact not found');
    }

    await this.prisma.admissionEmergencyContact.delete({ where: { id } });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'DELETE',
        entity: 'AdmissionEmergencyContact',
        entityId: id,
        oldData: { applicationId: contact.applicationId, relationship: contact.relationship },
      },
    });

    return { deleted: true, id };
  }
}