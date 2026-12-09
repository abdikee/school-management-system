import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AcademicYearStatus,
  AssignmentWorkflowStatus,
  Prisma,
  SemesterName,
  SemesterStatus,
  SubjectCategory,
  StreamType,
  TimetableStatus,
  UserRole,
} from '@prisma/client';

export interface ScopedActor {
  id: string;
  role: UserRole;
}

@Injectable()
export class AcademicService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // SCHOOL OPERATIONS
  // ============================================

  async createSchool(data: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
    academicYearStart: number;
    academicYearEnd: number;
    timezone?: string;
    currency?: string;
  }) {
    return this.prisma.school.create({ data });
  }

  async getSchools(params: {
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const { skip, take, search } = params;

    const where: Prisma.SchoolWhereInput = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.school.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.school.count({ where }),
    ]);

    return { data, total };
  }

  async getSchoolById(id: string) {
    const school = await this.prisma.school.findUnique({
      where: { id },
      include: {
        academicYears: { orderBy: { startDate: 'desc' } },
        gradeLevels: { orderBy: { order: 'asc' } },
        _count: { select: { users: true } },
      },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }
    return school;
  }

  async updateSchool(id: string, data: Prisma.SchoolUpdateInput) {
    return this.prisma.school.update({ where: { id }, data });
  }

  async deleteSchool(id: string) {
    return this.prisma.school.delete({ where: { id } });
  }

  // ============================================
  // MAINTENANCE MODE OPERATIONS
  // ============================================

  async getMaintenanceMode(): Promise<{ enabled: boolean; message?: string }> {
    const setting = await this.prisma.setting.findUnique({
      where: { key: 'maintenance_mode' },
    });
    if (!setting) {
      return { enabled: false };
    }
    const value = setting.value as { enabled: boolean; message?: string };
    return { enabled: value.enabled ?? false, message: value.message };
  }

  async setMaintenanceMode(enabled: boolean, message?: string) {
    return this.prisma.setting.upsert({
      where: { key: 'maintenance_mode' },
      create: {
        key: 'maintenance_mode',
        value: { enabled, message },
        category: 'system',
        isPublic: false,
      },
      update: {
        value: { enabled, message },
      },
    });
  }

  // ============================================
  // ACADEMIC YEAR OPERATIONS
  // ============================================

  async createAcademicYear(data: {
    name: string;
    startDate: Date;
    endDate: Date;
    schoolId: string;
    isCurrent?: boolean;
    status?: AcademicYearStatus;
    semesters?: Array<{
      name: SemesterName;
      startDate: Date;
      endDate: Date;
    }>;
  }) {
    this.validateDateRange(data.startDate, data.endDate, 'Academic year');
    const semesters = data.semesters ?? this.deriveSemesters(data.startDate, data.endDate);
    this.validateSemesters(semesters, data.startDate, data.endDate);

    const activate = data.isCurrent || data.status === AcademicYearStatus.ACTIVE;
    if (activate) {
      await this.assertNoActiveYearOverlap(
        data.schoolId,
        data.startDate,
        data.endDate,
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      if (activate) {
        await transaction.academicYear.updateMany({
          where: { schoolId: data.schoolId, isCurrent: true },
          data: { isCurrent: false },
        });
      }

      return transaction.academicYear.create({
        data: {
          name: data.name,
          startDate: data.startDate,
          endDate: data.endDate,
          schoolId: data.schoolId,
          isCurrent: Boolean(data.isCurrent),
          status: data.status ?? (data.isCurrent ? AcademicYearStatus.ACTIVE : AcademicYearStatus.DRAFT),
          semesters: {
            create: semesters,
          },
        },
        include: { semesters: true },
      });
    });
  }

  async getAcademicYears(schoolId: string, params: { skip?: number; take?: number } = {}) {
    const { skip, take } = params;
    const where: Prisma.AcademicYearWhereInput = { schoolId };

    const [data, total] = await Promise.all([
      this.prisma.academicYear.findMany({
        skip,
        take,
        where,
        orderBy: { startDate: 'desc' },
        include: {
          semesters: { orderBy: { startDate: 'asc' } },
          _count: { select: { classes: true, feeStructures: true, reportCards: true } },
        },
      }),
      this.prisma.academicYear.count({ where }),
    ]);

    return { data, total };
  }

  async getAcademicYearById(id: string) {
    const year = await this.prisma.academicYear.findUnique({
      where: { id },
      include: {
        school: true,
        classes: { include: { gradeLevel: true, homeroomTeacher: { include: { user: true } } } },
        feeStructures: true,
        semesters: { orderBy: { startDate: 'asc' } },
        gradingPolicies: { orderBy: { version: 'desc' } },
        promotionPolicies: { orderBy: { version: 'desc' } },
      },
    });

    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    return year;
  }

  async getCurrentAcademicYear(schoolId: string) {
    return this.prisma.academicYear.findFirst({
      where: { schoolId, isCurrent: true },
    });
  }

  async updateAcademicYear(id: string, data: Prisma.AcademicYearUpdateInput) {
    const year = await this.prisma.academicYear.findUnique({
      where: { id },
      include: { semesters: true },
    });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    this.assertOpenAcademicYear(year.status);

    const startDate = data.startDate instanceof Date ? data.startDate : year.startDate;
    const endDate = data.endDate instanceof Date ? data.endDate : year.endDate;
    this.validateDateRange(startDate, endDate, 'Academic year');

    const activate = data.isCurrent === true || data.status === AcademicYearStatus.ACTIVE;
    if (activate) {
      await this.assertNoActiveYearOverlap(year.schoolId, startDate, endDate, id);
    }

    if (data.isCurrent === true) {
      await this.prisma.academicYear.updateMany({
        where: { schoolId: year.schoolId, isCurrent: true, NOT: { id } },
        data: { isCurrent: false },
      });
    }
    return this.prisma.academicYear.update({ where: { id }, data });
  }

  async deleteAcademicYear(id: string) {
    const year = await this.prisma.academicYear.findUnique({ where: { id } });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    this.assertOpenAcademicYear(year.status);
    return this.prisma.academicYear.delete({ where: { id } });
  }

  async setAcademicYearStatus(id: string, status: AcademicYearStatus) {
    const year = await this.prisma.academicYear.findUnique({ where: { id } });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }

    if (status === AcademicYearStatus.ACTIVE) {
      await this.assertNoActiveYearOverlap(year.schoolId, year.startDate, year.endDate, id);
    }
    if (year.status === AcademicYearStatus.CLOSED && status !== AcademicYearStatus.ARCHIVED) {
      throw new ConflictException('Closed academic years can only be archived');
    }

    return this.prisma.$transaction(async (transaction) => {
      if (status === AcademicYearStatus.ACTIVE) {
        await transaction.academicYear.updateMany({
          where: { schoolId: year.schoolId, isCurrent: true, NOT: { id } },
          data: { isCurrent: false },
        });
      }
      return transaction.academicYear.update({
        where: { id },
        data: {
          status,
          isCurrent: status === AcademicYearStatus.ACTIVE,
        },
      });
    });
  }

  async getSemesters(academicYearId: string) {
    await this.requireAcademicYear(academicYearId);
    return this.prisma.semester.findMany({
      where: { academicYearId },
      orderBy: { startDate: 'asc' },
    });
  }

  async updateSemester(
    id: string,
    data: { startDate?: Date; endDate?: Date; status?: SemesterStatus },
  ) {
    const semester = await this.prisma.semester.findUnique({
      where: { id },
      include: { academicYear: true },
    });
    if (!semester) {
      throw new NotFoundException('Semester not found');
    }
    this.assertOpenAcademicYear(semester.academicYear.status);
    if (semester.status === SemesterStatus.CLOSED && data.status !== SemesterStatus.ARCHIVED) {
      throw new ConflictException('Closed semesters can only be archived');
    }

    const startDate = data.startDate ?? semester.startDate;
    const endDate = data.endDate ?? semester.endDate;
    const semesters = await this.prisma.semester.findMany({
      where: { academicYearId: semester.academicYearId, NOT: { id } },
    });
    this.validateDateRange(startDate, endDate, 'Semester');
    this.validateSemesters(
      [...semesters, { ...semester, startDate, endDate }],
      semester.academicYear.startDate,
      semester.academicYear.endDate,
    );

    return this.prisma.semester.update({
      where: { id },
      data: { startDate, endDate, status: data.status },
    });
  }

  async createGradingPolicy(data: {
    academicYearId: string;
    gradeLevelId?: string;
    name: string;
    assessmentWeights: Prisma.InputJsonValue;
    gradingScale: Prisma.InputJsonValue;
    semesterWeights: Prisma.InputJsonValue;
  }) {
    const year = await this.requireAcademicYear(data.academicYearId);
    this.assertOpenAcademicYear(year.status);
    const latest = await this.prisma.gradingPolicyVersion.findFirst({
      where: { academicYearId: data.academicYearId, gradeLevelId: data.gradeLevelId ?? null },
      orderBy: { version: 'desc' },
    });
    return this.prisma.gradingPolicyVersion.create({
      data: { ...data, version: (latest?.version ?? 0) + 1 },
    });
  }

  async createPromotionPolicy(data: {
    academicYearId: string;
    gradeLevelId?: string;
    name: string;
    rules: Prisma.InputJsonValue;
  }) {
    const year = await this.requireAcademicYear(data.academicYearId);
    this.assertOpenAcademicYear(year.status);
    const latest = await this.prisma.promotionPolicyVersion.findFirst({
      where: { academicYearId: data.academicYearId, gradeLevelId: data.gradeLevelId ?? null },
      orderBy: { version: 'desc' },
    });
    return this.prisma.promotionPolicyVersion.create({
      data: { ...data, version: (latest?.version ?? 0) + 1 },
    });
  }

  private deriveSemesters(startDate: Date, endDate: Date) {
    const midpoint = new Date(
      startDate.getTime() + Math.floor((endDate.getTime() - startDate.getTime()) / 2),
    );
    return [
      { name: SemesterName.SEMESTER_1, startDate, endDate: midpoint },
      { name: SemesterName.SEMESTER_2, startDate: midpoint, endDate },
    ];
  }

  private validateDateRange(startDate: Date, endDate: Date, label: string) {
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate >= endDate) {
      throw new BadRequestException(`${label} start date must be before its end date`);
    }
  }

  private validateSemesters(
    semesters: Array<{ name: SemesterName; startDate: Date; endDate: Date }>,
    yearStart: Date,
    yearEnd: Date,
  ) {
    if (semesters.length !== 2 || new Set(semesters.map((semester) => semester.name)).size !== 2) {
      throw new BadRequestException('An academic year must contain exactly two semesters');
    }
    for (const semester of semesters) {
      this.validateDateRange(semester.startDate, semester.endDate, 'Semester');
      if (semester.startDate < yearStart || semester.endDate > yearEnd) {
        throw new BadRequestException('Semester dates must be within the academic year');
      }
    }
    const ordered = [...semesters].sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
    if (ordered[0].endDate > ordered[1].startDate) {
      throw new BadRequestException('Semester dates must not overlap');
    }
  }

  private async assertNoActiveYearOverlap(
    schoolId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ) {
    const existing = await this.prisma.academicYear.findFirst({
      where: {
        schoolId,
        status: AcademicYearStatus.ACTIVE,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
        startDate: { lt: endDate },
        endDate: { gt: startDate },
      },
    });
    if (existing) {
      throw new ConflictException('An active academic year overlaps these dates');
    }
  }

  private async requireAcademicYear(id: string) {
    const year = await this.prisma.academicYear.findUnique({ where: { id } });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    return year;
  }

  private assertOpenAcademicYear(status: AcademicYearStatus) {
    if (status === AcademicYearStatus.CLOSED || status === AcademicYearStatus.ARCHIVED) {
      throw new ConflictException('Closed academic periods cannot be modified');
    }
  }

  // ============================================
  // GRADE LEVEL OPERATIONS
  // ============================================

  async createGradeLevel(data: {
    name: string;
    order: number;
    schoolId: string;
  }) {
    // Check for duplicate name or order
    const existing = await this.prisma.gradeLevel.findFirst({
      where: {
        schoolId: data.schoolId,
        OR: [{ name: data.name }, { order: data.order }],
      },
    });
    if (existing) {
      throw new ConflictException('Grade level with this name or order already exists');
    }

    return this.prisma.gradeLevel.create({ data });
  }

  async getGradeLevels(schoolId: string, params: { skip?: number; take?: number } = {}) {
    const { skip, take } = params;
    const where: Prisma.GradeLevelWhereInput = { schoolId };

    const [data, total] = await Promise.all([
      this.prisma.gradeLevel.findMany({
        skip,
        take,
        where,
        orderBy: { order: 'asc' },
        include: {
          _count: { select: { classes: true, subjects: true, students: true, feeStructures: true } },
        },
      }),
      this.prisma.gradeLevel.count({ where }),
    ]);

    return { data, total };
  }

  async getGradeLevelById(id: string) {
    const gradeLevel = await this.prisma.gradeLevel.findUnique({
      where: { id },
      include: {
        school: true,
        classes: { include: { academicYear: true, homeroomTeacher: { include: { user: true } } } },
        subjects: true,
        feeStructures: { where: { isActive: true } },
      },
    });

    if (!gradeLevel) {
      throw new NotFoundException('Grade level not found');
    }
    return gradeLevel;
  }

  async updateGradeLevel(id: string, data: Prisma.GradeLevelUpdateInput) {
    return this.prisma.gradeLevel.update({ where: { id }, data });
  }

  async deleteGradeLevel(id: string) {
    return this.prisma.gradeLevel.delete({ where: { id } });
  }

  // ============================================
  // SUBJECT OPERATIONS
  // ============================================

  async createSubject(data: {
    name: string;
    code: string;
    description?: string;
    gradeLevelId: string;
    isCore?: boolean;
    color?: string;
  }) {
    // Check for duplicate code in grade level
    const existing = await this.prisma.subject.findFirst({
      where: { gradeLevelId: data.gradeLevelId, code: data.code },
    });
    if (existing) {
      throw new ConflictException('Subject with this code already exists in this grade level');
    }

    return this.prisma.subject.create({ data });
  }

  async getSubjects(gradeLevelId: string, params: { skip?: number; take?: number } = {}) {
    const { skip, take } = params;
    const where: Prisma.SubjectWhereInput = { gradeLevelId };

    const [data, total] = await Promise.all([
      this.prisma.subject.findMany({
        skip,
        take,
        where,
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { classSubjects: true, assessments: true } },
        },
      }),
      this.prisma.subject.count({ where }),
    ]);

    return { data, total };
  }

  async getSubjectById(id: string) {
    const subject = await this.prisma.subject.findUnique({
      where: { id },
      include: {
        gradeLevel: true,
        classSubjects: {
          include: { class: { include: { gradeLevel: true, academicYear: true } }, teacher: { include: { user: true } } },
        },
      },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }
    return subject;
  }

  async updateSubject(id: string, data: Prisma.SubjectUpdateInput) {
    return this.prisma.subject.update({ where: { id }, data });
  }

  async deleteSubject(id: string) {
    return this.prisma.subject.delete({ where: { id } });
  }

  // ============================================
  // DEPARTMENT OPERATIONS
  // ============================================

  async createDepartment(data: {
    name: string;
    code: string;
    description?: string;
    schoolId: string;
    headId?: string;
  }) {
    // Check for duplicate code in school
    const existing = await this.prisma.department.findFirst({
      where: { schoolId: data.schoolId, code: data.code },
    });
    if (existing) {
      throw new ConflictException('Department with this code already exists in this school');
    }

    // If head specified, verify they're a teacher and not already heading a department
    if (data.headId) {
      const teacher = await this.prisma.teacher.findUnique({
        where: { id: data.headId },
      });
      if (!teacher) {
        throw new NotFoundException('Teacher not found');
      }
      const headedDept = await this.prisma.department.findUnique({
        where: { headId: data.headId },
      });
      if (headedDept) {
        throw new ConflictException('Teacher is already heading another department');
      }
    }

    return this.prisma.department.create({
      data,
      include: {
        school: true,
        head: { include: { user: true } },
      },
    });
  }

  async getDepartments(schoolId: string, params: { skip?: number; take?: number } = {}) {
    const { skip, take } = params;
    const where: Prisma.DepartmentWhereInput = { schoolId };

    const [data, total] = await Promise.all([
      this.prisma.department.findMany({
        skip,
        take,
        where,
        orderBy: { name: 'asc' },
        include: {
          head: { include: { user: true } },
          _count: { select: { subjects: true, teacherAssigns: true } },
        },
      }),
      this.prisma.department.count({ where }),
    ]);

    return { data, total };
  }

  async getDepartmentById(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      include: {
        school: true,
        head: { include: { user: true } },
        subjects: { include: { gradeLevel: true } },
        teacherAssigns: {
          include: { teacher: { include: { user: true } }, subject: true, academicYear: true },
        },
      },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }
    return department;
  }

  async updateDepartment(id: string, data: Prisma.DepartmentUpdateInput) {
    // If headId is being updated, verify the new head
    const headId = (data as { headId?: string | { connect?: { id: string } } }).headId;
    if (headId !== undefined) {
      const headIdValue = typeof headId === 'string' ? headId : headId?.connect?.id;
      if (headIdValue) {
        const teacher = await this.prisma.teacher.findUnique({
          where: { id: headIdValue },
        });
        if (!teacher) {
          throw new NotFoundException('Teacher not found');
        }
        const headedDept = await this.prisma.department.findFirst({
          where: { headId: headIdValue, NOT: { id } },
        });
        if (headedDept) {
          throw new ConflictException('Teacher is already heading another department');
        }
      }
    }
    return this.prisma.department.update({
      where: { id },
      data,
      include: { head: { include: { user: true } } },
    });
  }

  async deleteDepartment(id: string) {
    return this.prisma.department.delete({ where: { id } });
  }

  // ============================================
  // STREAM OPERATIONS (Grade 11-12)
  // ============================================

  async createStream(data: {
    name: string;
    code: string;
    type: StreamType;
    description?: string;
    gradeLevelId: string;
    schoolId: string;
    maxStudents?: number;
  }) {
    // Check for duplicate code in school + grade level
    const existing = await this.prisma.stream.findFirst({
      where: { schoolId: data.schoolId, gradeLevelId: data.gradeLevelId, code: data.code },
    });
    if (existing) {
      throw new ConflictException('Stream with this code already exists in this grade level and school');
    }

    // Verify grade level exists and belongs to the school
    const gradeLevel = await this.prisma.gradeLevel.findUnique({
      where: { id: data.gradeLevelId },
    });
    if (!gradeLevel) {
      throw new NotFoundException('Grade level not found');
    }
    if (gradeLevel.schoolId !== data.schoolId) {
      throw new BadRequestException('Grade level does not belong to the specified school');
    }

    return this.prisma.stream.create({
      data,
      include: {
        school: true,
        gradeLevel: true,
      },
    });
  }

  async getStreams(gradeLevelId: string, params: { skip?: number; take?: number } = {}) {
    const { skip, take } = params;
    const where: Prisma.StreamWhereInput = { gradeLevelId };

    const [data, total] = await Promise.all([
      this.prisma.stream.findMany({
        skip,
        take,
        where,
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { subjectCombinations: true, studentEnrollments: true } },
        },
      }),
      this.prisma.stream.count({ where }),
    ]);

    return { data, total };
  }

  async getStreamById(id: string) {
    const stream = await this.prisma.stream.findUnique({
      where: { id },
      include: {
        school: true,
        gradeLevel: true,
        subjectCombinations: {
          include: { subject: { include: { gradeLevel: true } } },
          orderBy: { order: 'asc' },
        },
        studentEnrollments: {
          include: { student: { include: { user: true } }, academicYear: true },
        },
      },
    });

    if (!stream) {
      throw new NotFoundException('Stream not found');
    }
    return stream;
  }

  async updateStream(id: string, data: Prisma.StreamUpdateInput) {
    return this.prisma.stream.update({
      where: { id },
      data,
      include: { gradeLevel: true },
    });
  }

  async deleteStream(id: string) {
    return this.prisma.stream.delete({ where: { id } });
  }

  // ============================================
  // SUBJECT COMBINATION OPERATIONS
  // ============================================

  async addSubjectToStream(data: {
    streamId: string;
    subjectId: string;
    isRequired?: boolean;
    order?: number;
  }) {
    // Check for duplicate
    const existing = await this.prisma.subjectCombination.findUnique({
      where: { streamId_subjectId: { streamId: data.streamId, subjectId: data.subjectId } },
    });
    if (existing) {
      throw new ConflictException('Subject already in this stream');
    }

    // Verify stream exists
    const stream = await this.prisma.stream.findUnique({
      where: { id: data.streamId },
    });
    if (!stream) {
      throw new NotFoundException('Stream not found');
    }

    // Verify subject exists
    const subject = await this.prisma.subject.findUnique({
      where: { id: data.subjectId },
    });
    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    // Enforce subject and stream belong to the same grade level
    if (subject.gradeLevelId !== stream.gradeLevelId) {
      throw new BadRequestException(
        'Subject grade level does not match the stream grade level',
      );
    }

    return this.prisma.subjectCombination.create({
      data: {
        streamId: data.streamId,
        subjectId: data.subjectId,
        isRequired: data.isRequired ?? true,
        order: data.order ?? 0,
      },
      include: { subject: true },
    });
  }

  async getStreamSubjects(streamId: string) {
    return this.prisma.subjectCombination.findMany({
      where: { streamId },
      include: { subject: { include: { gradeLevel: true, department: true } } },
      orderBy: { order: 'asc' },
    });
  }

  async updateSubjectCombination(id: string, data: Prisma.SubjectCombinationUpdateInput) {
    return this.prisma.subjectCombination.update({
      where: { id },
      data,
      include: { subject: true },
    });
  }

  async removeSubjectFromStream(streamId: string, subjectId: string) {
    return this.prisma.subjectCombination.delete({
      where: { streamId_subjectId: { streamId, subjectId } },
    });
  }

  // ============================================
  // TEACHER ASSIGNMENT OPERATIONS
  // ============================================

  async createTeacherAssignment(
    data: {
      teacherId: string;
      departmentId: string;
      subjectId?: string;
      academicYearId: string;
      notes?: string;
    },
    actorId?: string,
  ) {
    // Check for duplicate assignment - use findFirst since subjectId can be null
    const existing = await this.prisma.teacherAssignment.findFirst({
      where: {
        teacherId: data.teacherId,
        departmentId: data.departmentId,
        academicYearId: data.academicYearId,
        subjectId: data.subjectId ?? null,
      },
    });
    if (existing) {
      throw new ConflictException('Teacher assignment already exists');
    }

    // Verify teacher exists
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: data.teacherId },
    });
    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    // Verify department exists
    const department = await this.prisma.department.findUnique({
      where: { id: data.departmentId },
    });
    if (!department) {
      throw new NotFoundException('Department not found');
    }

    // Verify academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: data.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // If subject specified, verify it exists
    if (data.subjectId) {
      const subject = await this.prisma.subject.findUnique({
        where: { id: data.subjectId },
      });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.teacherAssignment.create({
        data: {
          teacherId: data.teacherId,
          departmentId: data.departmentId,
          subjectId: data.subjectId,
          academicYearId: data.academicYearId,
          notes: data.notes,
          status: AssignmentWorkflowStatus.DRAFT,
        },
        include: {
          teacher: { include: { user: true } },
          department: true,
          subject: true,
          academicYear: true,
        },
      });

      await tx.teacherAssignmentHistory.create({
        data: {
          assignmentId: created.id,
          previousStatus: null,
          newStatus: AssignmentWorkflowStatus.DRAFT,
          changedById: actorId ?? null,
          reason: data.notes ?? 'Assignment created',
          snapshot: {
            teacherId: created.teacherId,
            departmentId: created.departmentId,
            subjectId: created.subjectId,
            academicYearId: created.academicYearId,
            isActive: created.isActive,
          },
        },
      });

      return created;
    });
  }

  async getTeacherAssignments(
    params: {
      skip?: number;
      take?: number;
      teacherId?: string;
      departmentId?: string;
      academicYearId?: string;
      status?: AssignmentWorkflowStatus;
    },
    actor?: ScopedActor,
  ) {
    const { skip, take, teacherId, departmentId, academicYearId, status } = params;
    const where: Prisma.TeacherAssignmentWhereInput = {};

    if (
      actor &&
      (actor.role === UserRole.TEACHER || actor.role === UserRole.HOMEROOM_TEACHER)
    ) {
      const ownTeacher = await this.prisma.teacher.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      });
      if (!ownTeacher) {
        throw new ForbiddenException('Teacher profile not found for current user');
      }
      if (teacherId && teacherId !== ownTeacher.id) {
        throw new ForbiddenException('Teachers can only view their own assignments');
      }
      where.teacherId = ownTeacher.id;
    } else if (teacherId) {
      where.teacherId = teacherId;
    }

    if (departmentId) where.departmentId = departmentId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.teacherAssignment.findMany({
        skip,
        take,
        where,
        orderBy: { assignedAt: 'desc' },
        include: {
          teacher: { include: { user: true } },
          department: true,
          subject: true,
          academicYear: true,
        },
      }),
      this.prisma.teacherAssignment.count({ where }),
    ]);

    return { data, total };
  }

  async getTeacherAssignmentById(id: string, actor?: ScopedActor) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id },
      include: {
        teacher: { include: { user: true } },
        department: true,
        subject: true,
        academicYear: true,
        history: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }

    if (
      actor &&
      (actor.role === UserRole.TEACHER || actor.role === UserRole.HOMEROOM_TEACHER) &&
      assignment.teacher?.userId !== actor.id
    ) {
      throw new ForbiddenException('Teachers can only view their own assignments');
    }

    return assignment;
  }

  async updateTeacherAssignment(id: string, data: Prisma.TeacherAssignmentUpdateInput) {
    const existing = await this.prisma.teacherAssignment.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (existing.status === AssignmentWorkflowStatus.PUBLISHED) {
      throw new ConflictException('Published teacher assignments cannot be edited directly');
    }

    return this.prisma.teacherAssignment.update({
      where: { id },
      data,
      include: {
        teacher: { include: { user: true } },
        department: true,
        subject: true,
        academicYear: true,
      },
    });
  }

  async deleteTeacherAssignment(id: string) {
    const existing = await this.prisma.teacherAssignment.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (existing.status === AssignmentWorkflowStatus.PUBLISHED) {
      throw new ConflictException('Published teacher assignments cannot be deleted');
    }
    return this.prisma.teacherAssignment.delete({ where: { id } });
  }

  // ============================================
  // STUDENT STREAM ENROLLMENT OPERATIONS
  // ============================================

  async enrollStudentInStream(data: {
    studentId: string;
    streamId: string;
    academicYearId: string;
  }) {
    // Check for existing enrollment in same academic year
    const existing = await this.prisma.studentStream.findUnique({
      where: { studentId_academicYearId: { studentId: data.studentId, academicYearId: data.academicYearId } },
    });
    if (existing) {
      throw new ConflictException('Student already enrolled in a stream for this academic year');
    }

    // Verify student exists
    const student = await this.prisma.student.findUnique({
      where: { id: data.studentId },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Verify stream exists
    const stream = await this.prisma.stream.findUnique({
      where: { id: data.streamId },
    });
    if (!stream) {
      throw new NotFoundException('Stream not found');
    }

    // Verify academic year exists
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: data.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Check stream capacity
    if (stream.maxStudents) {
      const currentEnrollment = await this.prisma.studentStream.count({
        where: { streamId: data.streamId, academicYearId: data.academicYearId },
      });
      if (currentEnrollment >= stream.maxStudents) {
        throw new ConflictException('Stream has reached maximum capacity');
      }
    }

    return this.prisma.studentStream.create({
      data,
      include: {
        student: { include: { user: true } },
        stream: { include: { gradeLevel: true } },
        academicYear: true,
      },
    });
  }

  async getStudentStreamEnrollments(params: {
    skip?: number;
    take?: number;
    studentId?: string;
    streamId?: string;
    academicYearId?: string;
  }) {
    const { skip, take, studentId, streamId, academicYearId } = params;
    const where: Prisma.StudentStreamWhereInput = {};
    if (studentId) where.studentId = studentId;
    if (streamId) where.streamId = streamId;
    if (academicYearId) where.academicYearId = academicYearId;

    const [data, total] = await Promise.all([
      this.prisma.studentStream.findMany({
        skip,
        take,
        where,
        orderBy: { enrolledAt: 'desc' },
        include: {
          student: { include: { user: true } },
          stream: { include: { gradeLevel: true } },
          academicYear: true,
        },
      }),
      this.prisma.studentStream.count({ where }),
    ]);

    return { data, total };
  }

  async updateStudentStreamEnrollment(id: string, data: Prisma.StudentStreamUpdateInput) {
    return this.prisma.studentStream.update({
      where: { id },
      data,
      include: { student: { include: { user: true } }, stream: true },
    });
  }

  async deleteStudentStreamEnrollment(id: string) {
    return this.prisma.studentStream.delete({ where: { id } });
  }

  // ============================================
  // CLASS OPERATIONS
  // ============================================

  async createClass(data: {
    name: string;
    gradeLevelId: string;
    academicYearId: string;
    homeroomTeacherId?: string;
    capacity?: number;
    room?: string;
  }) {
    // Check capacity
    if (data.capacity && data.capacity < 1) {
      throw new BadRequestException('Capacity must be at least 1');
    }

    // Check for duplicate class name in grade level + academic year
    const existing = await this.prisma.class.findFirst({
      where: {
        gradeLevelId: data.gradeLevelId,
        academicYearId: data.academicYearId,
        name: data.name,
      },
    });
    if (existing) {
      throw new ConflictException('Class with this name already exists in this grade level and academic year');
    }

    // If homeroom teacher specified, verify they're a teacher
    if (data.homeroomTeacherId) {
      const teacher = await this.prisma.teacher.findUnique({
        where: { id: data.homeroomTeacherId },
      });
      if (!teacher) {
        throw new NotFoundException('Homeroom teacher not found');
      }
    }

    return this.prisma.class.create({
      data,
      include: {
        gradeLevel: true,
        academicYear: true,
        homeroomTeacher: { include: { user: true } },
      },
    });
  }

  async getClasses(params: {
    skip?: number;
    take?: number;
    gradeLevelId?: string;
    academicYearId?: string;
    search?: string;
  }) {
    const { skip, take, gradeLevelId, academicYearId, search } = params;

    const where: Prisma.ClassWhereInput = {};
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { room: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.class.findMany({
        skip,
        take,
        where,
        orderBy: [{ gradeLevel: { order: 'asc' } }, { name: 'asc' }],
        include: {
          gradeLevel: true,
          academicYear: true,
          homeroomTeacher: { include: { user: true } },
          _count: { select: { students: true, classSubjects: true, timetableEntries: true } },
        },
      }),
      this.prisma.class.count({ where }),
    ]);

    return { data, total };
  }

  async getClassById(id: string) {
    const classData = await this.prisma.class.findUnique({
      where: { id },
      include: {
        gradeLevel: true,
        academicYear: true,
        homeroomTeacher: { include: { user: true } },
        students: { include: { user: true }, orderBy: { user: { firstName: 'asc' } } },
        classSubjects: {
          include: { subject: true, teacher: { include: { user: true } } },
        },
        timetableEntries: {
          include: { subject: true, teacher: { include: { user: true } } },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        },
      },
    });

    if (!classData) {
      throw new NotFoundException('Class not found');
    }
    return classData;
  }

  async updateClass(id: string, data: Prisma.ClassUpdateInput) {
    return this.prisma.class.update({
      where: { id },
      data,
      include: {
        gradeLevel: true,
        academicYear: true,
        homeroomTeacher: { include: { user: true } },
      },
    });
  }

  async deleteClass(id: string) {
    return this.prisma.class.delete({ where: { id } });
  }

  // ============================================
  // CLASS-SUBJECT (Teacher Assignment) OPERATIONS
  // ============================================

  async assignSubjectToClass(data: {
    classId: string;
    subjectId: string;
    teacherId?: string;
  }) {
    // Check for existing assignment
    const existing = await this.prisma.classSubject.findUnique({
      where: { classId_subjectId: { classId: data.classId, subjectId: data.subjectId } },
    });
    if (existing) {
      throw new ConflictException('Subject already assigned to this class');
    }

    // If teacher specified, verify they're a teacher
    if (data.teacherId) {
      const teacher = await this.prisma.teacher.findUnique({
        where: { id: data.teacherId },
      });
      if (!teacher) {
        throw new NotFoundException('Teacher not found');
      }
    }

    return this.prisma.classSubject.create({
      data,
      include: {
        class: { include: { gradeLevel: true, academicYear: true } },
        subject: true,
        teacher: { include: { user: true } },
      },
    });
  }

  async getClassSubjects(classId: string) {
    return this.prisma.classSubject.findMany({
      where: { classId },
      include: {
        subject: true,
        teacher: { include: { user: true } },
      },
      orderBy: { subject: { name: 'asc' } },
    });
  }

  async updateClassSubject(id: string, data: Prisma.ClassSubjectUpdateInput) {
    return this.prisma.classSubject.update({
      where: { id },
      data,
      include: { subject: true, teacher: { include: { user: true } } },
    });
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    return this.prisma.classSubject.delete({
      where: { classId_subjectId: { classId, subjectId } },
    });
  }

  // ============================================
  // TIMETABLE OPERATIONS
  // ============================================

  private parseTimeMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private async validateTimetableEntryRules(params: {
    excludeId?: string;
    classId: string;
    subjectId: string;
    teacherId?: string | null;
    timetableId?: string | null;
    periodId?: string | null;
    classroomId?: string | null;
    semesterId?: string | null;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room?: string | null;
  }) {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(params.startTime) || !timeRegex.test(params.endTime)) {
      throw new BadRequestException('Invalid time format. Use HH:mm');
    }
    if (this.parseTimeMinutes(params.startTime) >= this.parseTimeMinutes(params.endTime)) {
      throw new BadRequestException('End time must be after start time');
    }
    if (params.dayOfWeek < 0 || params.dayOfWeek > 6) {
      throw new BadRequestException('dayOfWeek must be between 0 and 6');
    }

    const cls = await this.prisma.class.findUnique({
      where: { id: params.classId },
      include: { gradeLevel: true },
    });
    if (!cls) {
      throw new NotFoundException('Class not found');
    }

    // Verify class-subject assignment exists
    const classSubject = await this.prisma.classSubject.findUnique({
      where: { classId_subjectId: { classId: params.classId, subjectId: params.subjectId } },
    });
    if (!classSubject) {
      throw new BadRequestException('Subject not assigned to this class');
    }

    // Validate timetable version is editable when provided
    if (params.timetableId) {
      const timetable = await this.prisma.timetable.findUnique({
        where: { id: params.timetableId },
      });
      if (!timetable) {
        throw new NotFoundException('Timetable version not found');
      }
      if (timetable.status !== TimetableStatus.DRAFT) {
        throw new ConflictException('Only DRAFT timetable versions can be modified');
      }
    }

    // Validate configured school days if school days exist for this school
    const schoolDaysCount = await this.prisma.schoolDayConfig.count({
      where: { schoolId: cls.gradeLevel.schoolId },
    });
    if (schoolDaysCount > 0) {
      const configuredDay = await this.prisma.schoolDayConfig.findUnique({
        where: {
          schoolId_dayOfWeek: {
            schoolId: cls.gradeLevel.schoolId,
            dayOfWeek: params.dayOfWeek,
          },
        },
      });
      if (!configuredDay || !configuredDay.isActive) {
        throw new BadRequestException('Selected day is not an active school day');
      }
    }

    // Validate period when specified (reject breaks / inactive periods)
    if (params.periodId) {
      const period = await this.prisma.period.findUnique({
        where: { id: params.periodId },
      });
      if (!period || !period.isActive) {
        throw new BadRequestException('Selected period is invalid or inactive');
      }
      if (period.isBreak) {
        throw new BadRequestException('Cannot schedule a class during a break period');
      }
    }

    // Validate classroom when specified
    let resolvedRoom = params.room?.trim() || null;
    if (params.classroomId) {
      const classroom = await this.prisma.classroom.findUnique({
        where: { id: params.classroomId },
      });
      if (!classroom || !classroom.isActive) {
        throw new BadRequestException('Selected classroom is invalid or inactive');
      }
      if (!resolvedRoom) {
        resolvedRoom = classroom.name;
      }
    }

    const overlapFilter: Prisma.TimetableEntryWhereInput[] = [
      { startTime: { lte: params.startTime }, endTime: { gt: params.startTime } },
      { startTime: { lt: params.endTime }, endTime: { gte: params.endTime } },
      { startTime: { gte: params.startTime }, endTime: { lte: params.endTime } },
    ];

    const scopeWhere: Prisma.TimetableEntryWhereInput = {
      dayOfWeek: params.dayOfWeek,
      isActive: true,
      OR: overlapFilter,
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      ...(params.timetableId
        ? { timetableId: params.timetableId }
        : { timetableId: null }),
    };

    // 1. Class conflict
    const classConflict = await this.prisma.timetableEntry.findFirst({
      where: {
        ...scopeWhere,
        classId: params.classId,
      },
    });
    if (classConflict) {
      throw new ConflictException('Time slot conflicts with existing class entry');
    }

    // 2. Teacher conflict
    if (params.teacherId) {
      const teacherConflict = await this.prisma.timetableEntry.findFirst({
        where: {
          ...scopeWhere,
          teacherId: params.teacherId,
        },
      });
      if (teacherConflict) {
        throw new ConflictException('Teacher has a conflict at this time');
      }
    }

    // 3. Classroom / room conflict
    if (params.classroomId) {
      const classroomConflict = await this.prisma.timetableEntry.findFirst({
        where: {
          ...scopeWhere,
          classroomId: params.classroomId,
        },
      });
      if (classroomConflict) {
        throw new ConflictException('Classroom has a conflict at this time');
      }
    } else if (resolvedRoom) {
      const roomConflict = await this.prisma.timetableEntry.findFirst({
        where: {
          ...scopeWhere,
          room: { equals: resolvedRoom, mode: 'insensitive' },
        },
      });
      if (roomConflict) {
        throw new ConflictException('Classroom/room has a conflict at this time');
      }
    }

    return { resolvedRoom };
  }

  async createTimetableEntry(data: {
    classId: string;
    subjectId: string;
    teacherId?: string;
    timetableId?: string;
    periodId?: string;
    classroomId?: string;
    semesterId?: string;
    dayOfWeek: number; // 0-6
    startTime: string; // HH:mm
    endTime: string; // HH:mm
    room?: string;
  }) {
    let startTime = data.startTime;
    let endTime = data.endTime;

    if (data.periodId) {
      const period = await this.prisma.period.findUnique({ where: { id: data.periodId } });
      if (period) {
        startTime = startTime || period.startTime;
        endTime = endTime || period.endTime;
      }
    }

    const { resolvedRoom } = await this.validateTimetableEntryRules({
      classId: data.classId,
      subjectId: data.subjectId,
      teacherId: data.teacherId,
      timetableId: data.timetableId,
      periodId: data.periodId,
      classroomId: data.classroomId,
      semesterId: data.semesterId,
      dayOfWeek: data.dayOfWeek,
      startTime,
      endTime,
      room: data.room,
    });

    return this.prisma.timetableEntry.create({
      data: {
        classId: data.classId,
        subjectId: data.subjectId,
        teacherId: data.teacherId || null,
        timetableId: data.timetableId || null,
        periodId: data.periodId || null,
        classroomId: data.classroomId || null,
        semesterId: data.semesterId || null,
        dayOfWeek: data.dayOfWeek,
        startTime,
        endTime,
        room: resolvedRoom,
      },
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        teacher: { include: { user: true } },
        period: true,
        classroom: true,
        timetable: true,
      },
    });
  }

  async getTimetable(classId: string, actor?: ScopedActor, timetableId?: string) {
    const restrictedRoles = new Set<UserRole>([
      UserRole.TEACHER,
      UserRole.HOMEROOM_TEACHER,
      UserRole.STUDENT,
      UserRole.PARENT,
    ]);

    if (actor?.role === UserRole.STUDENT) {
      const student = await this.prisma.student.findUnique({
        where: { userId: actor.id },
        select: { classId: true },
      });
      if (!student || student.classId !== classId) {
        throw new ForbiddenException('Students can only view their own class timetable');
      }
    } else if (actor?.role === UserRole.PARENT) {
      const linkedChild = await this.prisma.student.findFirst({
        where: {
          classId,
          OR: [
            { parent: { userId: actor.id } },
            { parentRelations: { some: { isVerified: true, parent: { userId: actor.id } } } },
          ],
        },
        select: { id: true },
      });
      if (!linkedChild) {
        throw new ForbiddenException('Parents can only view timetables for verified linked students');
      }
    }

    const where: Prisma.TimetableEntryWhereInput = {
      classId,
      isActive: true,
    };

    if (timetableId) {
      where.timetableId = timetableId;
    }

    if (actor && restrictedRoles.has(actor.role)) {
      where.OR = [
        { timetableId: null },
        { timetable: { status: TimetableStatus.PUBLISHED } },
      ];
    }

    return this.prisma.timetableEntry.findMany({
      where,
      include: {
        subject: true,
        teacher: { include: { user: true } },
        period: true,
        classroom: true,
        timetable: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async getTeacherTimetable(teacherId: string, actor?: ScopedActor, timetableId?: string) {
    if (
      actor &&
      (actor.role === UserRole.TEACHER || actor.role === UserRole.HOMEROOM_TEACHER)
    ) {
      const teacher = await this.prisma.teacher.findUnique({
        where: { id: teacherId },
        select: { userId: true },
      });
      if (!teacher || teacher.userId !== actor.id) {
        throw new ForbiddenException('Teachers can only view their own timetable');
      }
    }

    const where: Prisma.TimetableEntryWhereInput = {
      teacherId,
      isActive: true,
      ...(timetableId ? { timetableId } : {}),
    };

    if (
      actor &&
      (actor.role === UserRole.TEACHER || actor.role === UserRole.HOMEROOM_TEACHER)
    ) {
      where.OR = [
        { timetableId: null },
        { timetable: { status: TimetableStatus.PUBLISHED } },
      ];
    }

    return this.prisma.timetableEntry.findMany({
      where,
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        period: true,
        classroom: true,
        timetable: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async updateTimetableEntry(
    id: string,
    data: {
      subjectId?: string;
      teacherId?: string | null;
      timetableId?: string | null;
      periodId?: string | null;
      classroomId?: string | null;
      semesterId?: string | null;
      dayOfWeek?: number;
      startTime?: string;
      endTime?: string;
      room?: string | null;
      isActive?: boolean;
    },
  ) {
    const existing = await this.prisma.timetableEntry.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Timetable entry not found');
    }

    const merged = {
      classId: existing.classId,
      subjectId: data.subjectId ?? existing.subjectId,
      teacherId: data.teacherId !== undefined ? data.teacherId : existing.teacherId,
      timetableId: data.timetableId !== undefined ? data.timetableId : existing.timetableId,
      periodId: data.periodId !== undefined ? data.periodId : existing.periodId,
      classroomId: data.classroomId !== undefined ? data.classroomId : existing.classroomId,
      semesterId: data.semesterId !== undefined ? data.semesterId : existing.semesterId,
      dayOfWeek: data.dayOfWeek ?? existing.dayOfWeek,
      startTime: data.startTime ?? existing.startTime,
      endTime: data.endTime ?? existing.endTime,
      room: data.room !== undefined ? data.room : existing.room,
    };

    const { resolvedRoom } = await this.validateTimetableEntryRules({
      excludeId: id,
      ...merged,
    });

    return this.prisma.timetableEntry.update({
      where: { id },
      data: {
        ...data,
        room: resolvedRoom,
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: true } },
        period: true,
        classroom: true,
        timetable: true,
      },
    });
  }

  async deleteTimetableEntry(id: string) {
    const existing = await this.prisma.timetableEntry.findUnique({
      where: { id },
      include: { timetable: true },
    });
    if (!existing) {
      throw new NotFoundException('Timetable entry not found');
    }
    if (existing.timetable && existing.timetable.status !== TimetableStatus.DRAFT) {
      throw new ConflictException('Cannot delete entries from a published or archived timetable');
    }
    return this.prisma.timetableEntry.delete({ where: { id } });
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  async bulkCreateClasses(classes: Array<{
    name: string;
    gradeLevelId: string;
    academicYearId: string;
    homeroomTeacherId?: string;
    capacity?: number;
    room?: string;
  }>) {
    const results = [];
    const errors = [];

    for (const classData of classes) {
      try {
        const result = await this.createClass(classData);
        results.push(result);
      } catch (error) {
        errors.push({ name: classData.name, error: error.message });
      }
    }

    return { created: results.length, errors };
  }

  async promoteStudents(currentAcademicYearId: string, nextAcademicYearId: string) {
    // Get all classes in current year
    const currentClasses = await this.prisma.class.findMany({
      where: { academicYearId: currentAcademicYearId },
      include: { gradeLevel: true, students: true },
    });

    // Get next year's grade levels
    const nextGradeLevels = await this.prisma.gradeLevel.findMany({
      where: { schoolId: currentClasses[0]?.gradeLevel?.schoolId },
    });

    const results = [];
    for (const currentClass of currentClasses) {
      const nextGradeLevel = nextGradeLevels.find(
        (gl) => gl.order === currentClass.gradeLevel.order + 1,
      );

      if (nextGradeLevel) {
        // Find or create next year's class
        let nextClass = await this.prisma.class.findFirst({
          where: {
            academicYearId: nextAcademicYearId,
            gradeLevelId: nextGradeLevel.id,
          },
        });

        if (!nextClass) {
          nextClass = await this.prisma.class.create({
            data: {
              name: currentClass.name,
              gradeLevelId: nextGradeLevel.id,
              academicYearId: nextAcademicYearId,
              capacity: currentClass.capacity,
              room: currentClass.room,
            },
          });
        }

        // Enroll students
        for (const student of currentClass.students) {
          await this.prisma.student.update({
            where: { id: student.id },
            data: { classId: nextClass.id, gradeLevelId: nextGradeLevel.id },
          });
          results.push({ studentId: student.id, fromClass: currentClass.name, toClass: nextClass.name });
        }
      }
    }

    return { promoted: results.length, details: results };
  }
}