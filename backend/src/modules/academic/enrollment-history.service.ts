import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole, EnrollmentStatus, EnrollmentHistory, Student, Class, GradeLevel, AcademicYear, Stream, User } from '@prisma/client';

export interface CreateEnrollmentHistoryDto {
  studentId: string;
  academicYearId: string;
  gradeLevelId: string;
  classId?: string;
  streamId?: string;
  status?: EnrollmentStatus;
  enrolledAt?: Date;
  isActive?: boolean;
}

export interface UpdateEnrollmentHistoryDto {
  status?: EnrollmentStatus;
  exitedAt?: Date;
  exitReason?: string;
  isActive?: boolean;
  classId?: string;
  streamId?: string;
}

export interface EnrollmentHistoryWithRelations extends EnrollmentHistory {
  student: Student & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email'> };
  academicYear: AcademicYear;
  gradeLevel: GradeLevel;
  class?: Class | null;
  stream?: Stream | null;
}

@Injectable()
export class EnrollmentHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new enrollment history record
   */
  async createEnrollmentHistory(
    dto: CreateEnrollmentHistoryDto,
    createdById: string,
  ): Promise<EnrollmentHistory> {
    // Validate student exists
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: { user: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Enforce one active enrollment per student per academic year
    const existingActive = await this.prisma.enrollmentHistory.findFirst({
      where: {
        studentId: dto.studentId,
        academicYearId: dto.academicYearId,
        isActive: true,
        status: 'ACTIVE',
      },
    });
    if (existingActive) {
      throw new BadRequestException(
        `Student already has an active enrollment for this academic year (enrollment ID: ${existingActive.id})`
      );
    }

    // Validate academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate grade level exists
    const gradeLevel = await this.prisma.gradeLevel.findUnique({
      where: { id: dto.gradeLevelId },
    });

    if (!gradeLevel) {
      throw new NotFoundException('Grade level not found');
    }

    // Validate class if provided
    if (dto.classId) {
      const classEntity = await this.prisma.class.findUnique({
        where: { id: dto.classId },
      });

      if (!classEntity) {
        throw new NotFoundException('Class not found');
      }

      if (classEntity.gradeLevelId !== dto.gradeLevelId) {
        throw new BadRequestException('Class grade level does not match enrollment grade level');
      }

      if (classEntity.academicYearId !== dto.academicYearId) {
        throw new BadRequestException('Class academic year does not match enrollment academic year');
      }

      // Check class capacity
      const currentEnrollment = await this.prisma.student.count({
        where: { classId: dto.classId, status: 'ACTIVE' },
      });

      if (currentEnrollment >= classEntity.capacity) {
        throw new BadRequestException('Class is at full capacity');
      }
    }

    // Validate stream if provided
    if (dto.streamId) {
      const stream = await this.prisma.stream.findUnique({
        where: { id: dto.streamId },
      });

      if (!stream) {
        throw new NotFoundException('Stream not found');
      }

      if (stream.gradeLevelId !== dto.gradeLevelId) {
        throw new BadRequestException('Stream grade level does not match enrollment grade level');
      }
    }

    // If this is an active enrollment, deactivate any existing active enrollments for this student
    if (dto.isActive !== false) {
      await this.prisma.enrollmentHistory.updateMany({
        where: {
          studentId: dto.studentId,
          isActive: true,
        },
        data: {
          isActive: false,
          exitedAt: new Date(),
          exitReason: 'New enrollment created',
        },
      });
    }

    const enrollment = await this.prisma.enrollmentHistory.create({
      data: {
        studentId: dto.studentId,
        academicYearId: dto.academicYearId,
        gradeLevelId: dto.gradeLevelId,
        classId: dto.classId,
        streamId: dto.streamId,
        status: dto.status || 'ACTIVE',
        enrolledAt: dto.enrolledAt || new Date(),
        isActive: dto.isActive !== false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: createdById,
        action: 'CREATE',
        entity: 'EnrollmentHistory',
        entityId: enrollment.id,
        newData: {
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          gradeLevelId: dto.gradeLevelId,
          classId: dto.classId,
          streamId: dto.streamId,
          status: dto.status || 'ACTIVE',
          isActive: dto.isActive !== false,
        },
      },
    });

    return enrollment;
  }

  /**
   * Get enrollment history by ID
   */
  async getEnrollmentHistoryById(
    id: string,
    userId: string,
    userRole: UserRole,
  ): Promise<EnrollmentHistoryWithRelations> {
    const enrollment = await this.prisma.enrollmentHistory.findUnique({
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
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment history not found');
    }

    // Check authorization
    if (userRole === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!student || enrollment.studentId !== student.id) {
        throw new ForbiddenException('You can only view your own enrollment history');
      }
    } else if (userRole === 'PARENT') {
      const parent = await this.prisma.parent.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!parent) {
        throw new ForbiddenException('Parent profile not found');
      }
      // Check if parent is linked to this student
      const isLinked = await this.prisma.parentStudent.findFirst({
        where: { parentId: parent.id, studentId: enrollment.studentId },
      });
      if (!isLinked) {
        throw new ForbiddenException('You can only view your children\'s enrollment history');
      }
    } else if (userRole === 'TEACHER') {
      // Teachers can view enrollments for their assigned classes
      if (enrollment.classId) {
        const teacher = await this.prisma.teacher.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (!teacher) {
          throw new ForbiddenException('Teacher profile not found');
        }
        const isAssigned = await this.prisma.class.findFirst({
          where: {
            id: enrollment.classId,
            OR: [
              { homeroomTeacherId: teacher.id },
              { classSubjects: { some: { teacherId: teacher.id } } },
            ],
          },
        });
        if (!isAssigned) {
          throw new ForbiddenException('You can only view enrollments for your assigned classes');
        }
      } else {
        // If no class, check if teacher teaches the grade level
        const teacher = await this.prisma.teacher.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (!teacher) {
          throw new ForbiddenException('Teacher profile not found');
        }
        const teachesGrade = await this.prisma.teacherAssignment.findFirst({
          where: {
            teacherId: teacher.id,
            academicYearId: enrollment.academicYearId,
          },
        });
        if (!teachesGrade) {
          throw new ForbiddenException('You can only view enrollments for your assigned grade levels');
        }
      }
    }

    return enrollment;
  }

  /**
   * Get enrollment history with filters and pagination
   */
  async getEnrollmentHistory(
    userId: string,
    userRole: UserRole,
    filters: {
      studentId?: string;
      academicYearId?: string;
      gradeLevelId?: string;
      classId?: string;
      streamId?: string;
      status?: EnrollmentStatus;
      isActive?: boolean;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ data: EnrollmentHistoryWithRelations[]; total: number; page: number; limit: number }> {
    const {
      studentId,
      academicYearId,
      gradeLevelId,
      classId,
      streamId,
      status,
      isActive,
      page = 1,
      limit = 20,
    } = filters;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (classId) where.classId = classId;
    if (streamId) where.streamId = streamId;
    if (status) where.status = status;
    if (isActive !== undefined) where.isActive = isActive;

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
      // Get classes taught by this teacher in the filtered academic year
      const academicYearFilter = academicYearId || undefined;
      const teacherClasses = await this.prisma.class.findMany({
        where: {
          OR: [
            { homeroomTeacherId: teacher.id },
            { classSubjects: { some: { teacherId: teacher.id } } },
          ],
          ...(academicYearFilter ? { academicYearId: academicYearFilter } : {}),
        },
        select: { id: true },
      });
      if (teacherClasses.length === 0) {
        return { data: [], total: 0, page, limit };
      }
      where.classId = { in: teacherClasses.map((c) => c.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.enrollmentHistory.findMany({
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
        },
        orderBy: { enrolledAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.enrollmentHistory.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Update enrollment history
   */
  async updateEnrollmentHistory(
    id: string,
    dto: UpdateEnrollmentHistoryDto,
    updatedById: string,
    userRole: UserRole,
  ): Promise<EnrollmentHistory> {
    // Check authorization - only admins, registrars, academic directors can update
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can update enrollment history');
    }

    const enrollment = await this.prisma.enrollmentHistory.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment history not found');
    }

    const oldData = { ...enrollment };

    // If setting isActive to true, deactivate other active enrollments for this student
    if (dto.isActive === true) {
      await this.prisma.enrollmentHistory.updateMany({
        where: {
          studentId: enrollment.studentId,
          isActive: true,
          id: { not: id },
        },
        data: {
          isActive: false,
          exitedAt: new Date(),
          exitReason: 'New enrollment activated',
        },
      });
    }

    const updated = await this.prisma.enrollmentHistory.update({
      where: { id },
      data: {
        ...dto,
        updatedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: updatedById,
        action: 'UPDATE',
        entity: 'EnrollmentHistory',
        entityId: id,
        oldData,
        newData: { ...dto },
      },
    });

    return updated;
  }

  /**
   * Deactivate enrollment (mark as exited)
   */
  async deactivateEnrollment(
    id: string,
    exitReason: string,
    exitedById: string,
    userRole: UserRole,
  ): Promise<EnrollmentHistory> {
    // Check authorization
    if (!['ADMIN', 'PRINCIPAL', 'ACADEMIC_DIRECTOR', 'REGISTRAR'].includes(userRole)) {
      throw new ForbiddenException('Only authorized staff can deactivate enrollments');
    }

    const enrollment = await this.prisma.enrollmentHistory.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment history not found');
    }

    if (!enrollment.isActive) {
      throw new BadRequestException('Enrollment is already inactive');
    }

    const updated = await this.prisma.enrollmentHistory.update({
      where: { id },
      data: {
        isActive: false,
        exitedAt: new Date(),
        exitReason,
        status: 'WITHDRAWN',
        updatedAt: new Date(),
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId: exitedById,
        action: 'UPDATE',
        entity: 'EnrollmentHistory',
        entityId: id,
        oldData: { isActive: true, status: enrollment.status },
        newData: { isActive: false, exitedAt: new Date(), exitReason, status: 'WITHDRAWN' },
      },
    });

    return updated;
  }

  /**
   * Get current active enrollment for a student
   */
  async getCurrentEnrollment(studentId: string): Promise<EnrollmentHistoryWithRelations | null> {
    return this.prisma.enrollmentHistory.findFirst({
      where: { studentId, isActive: true },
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
      },
    });
  }

  /**
   * Get enrollment statistics for dashboard
   */
  async getEnrollmentStatistics(
    academicYearId?: string,
  ): Promise<{
    total: number;
    active: number;
    inactive: number;
    byGradeLevel: { gradeLevelId: string; gradeLevelName: string; active: number; total: number }[];
    byStatus: { status: string; count: number }[];
  }> {
    const where: Record<string, unknown> = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const [total, active, inactive, byGradeLevel, byStatus] = await Promise.all([
      this.prisma.enrollmentHistory.count({ where }),
      this.prisma.enrollmentHistory.count({ where: { ...where, isActive: true } }),
      this.prisma.enrollmentHistory.count({ where: { ...where, isActive: false } }),
      this.prisma.enrollmentHistory.groupBy({
        by: ['gradeLevelId'],
        where,
        _count: true,
      }),
      this.prisma.enrollmentHistory.groupBy({
        by: ['status'],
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

    // Get active counts per grade level
    const activeByGrade = await this.prisma.enrollmentHistory.groupBy({
      by: ['gradeLevelId'],
      where: { ...where, isActive: true },
      _count: true,
    });
    const activeByGradeMap = new Map(activeByGrade.map((g) => [g.gradeLevelId, g._count]));

    return {
      total,
      active,
      inactive,
      byGradeLevel: byGradeLevel.map((g) => ({
        gradeLevelId: g.gradeLevelId,
        gradeLevelName: gradeLevelMap.get(g.gradeLevelId) || 'Unknown',
        active: activeByGradeMap.get(g.gradeLevelId) || 0,
        total: g._count,
      })),
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
    };
  }
}