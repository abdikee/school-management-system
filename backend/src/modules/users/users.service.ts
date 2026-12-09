import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, UserRole, UserStatus, Gender, AdmissionStatus, EmployeeStatus, EmploymentType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';

interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  schoolId?: string;
}

interface CreateStudentInput extends CreateUserInput {
  studentId: string;
  dateOfBirth: Date;
  gender: Gender;
  address?: string;
  parentId?: string;
  classId?: string;
  gradeLevelId?: string;
}

interface CreateTeacherInput extends CreateUserInput {
  employeeId: string;
  hireDate: Date;
  qualification?: string;
  specialization?: string;
  employmentStatus?: EmployeeStatus;
  employmentType?: EmploymentType;
  subjects?: string[];
}

interface CreateParentInput extends CreateUserInput {
  occupation?: string;
  phone?: string;
  address?: string;
  studentId?: string;
  relationship?: string;
  isPrimary?: boolean;
}

interface UserFilterParams {
  skip?: number;
  take?: number;
  role?: UserRole;
  status?: UserStatus;
  search?: string;
  createdAtFrom?: Date;
  createdAtTo?: Date;
  lastLoginAtFrom?: Date;
  lastLoginAtTo?: Date;
  hasProfile?: 'student' | 'teacher' | 'parent' | 'none';
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // GENERAL USER OPERATIONS
  // ============================================

  async findAll(params: UserFilterParams) {
    const { skip, take, role, status, search, createdAtFrom, createdAtTo, lastLoginAtFrom, lastLoginAtTo, hasProfile } = params;

    const where: Prisma.UserWhereInput = {};
    if (role) where.role = role;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (createdAtFrom || createdAtTo) {
      where.createdAt = {
        ...(createdAtFrom ? { gte: createdAtFrom } : {}),
        ...(createdAtTo ? { lte: createdAtTo } : {}),
      };
    }
    if (lastLoginAtFrom || lastLoginAtTo) {
      where.lastLoginAt = {
        ...(lastLoginAtFrom ? { gte: lastLoginAtFrom } : {}),
        ...(lastLoginAtTo ? { lte: lastLoginAtTo } : {}),
      };
    }
    if (hasProfile) {
      if (hasProfile === 'student') where.student = { isNot: null };
      else if (hasProfile === 'teacher') where.teacher = { isNot: null };
      else if (hasProfile === 'parent') where.parent = { isNot: null };
      else if (hasProfile === 'none') {
        where.student = { is: null };
        where.teacher = { is: null };
        where.parent = { is: null };
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          student: true,
          teacher: true,
          parent: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: data.map((user) => {
        const { passwordHash, ...rest } = user;
        return rest;
      }),
      total,
      page: Math.floor((skip || 0) / (take || 10)) + 1,
      pageSize: take || 10,
    };
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        student: true,
        teacher: true,
        parent: true,
        refreshTokens: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { passwordHash, refreshTokens, ...result } = user;
    return result;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async update(id: string, data: Prisma.UserUpdateInput) {
    const user = await this.prisma.user.update({
      where: { id },
      data,
      include: {
        student: true,
        teacher: true,
        parent: true,
        refreshTokens: true,
      },
    });

    const { passwordHash, refreshTokens, ...result } = user;
    return result;
  }

  async delete(id: string) {
    const target = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!target) throw new NotFoundException('User not found');
    if (target.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Super Administrator accounts cannot be deleted');
    }
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully' };
  }

  async updateStatus(id: string, status: UserStatus) {
    const target = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!target) throw new NotFoundException('User not found');
    if (target.role === UserRole.SUPER_ADMIN && status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Super Administrator accounts cannot be deactivated through this endpoint');
    }
    const user = await this.update(id, { status });
    if (status !== UserStatus.ACTIVE) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return user;
  }

  async activate(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.update(id, {
      status: UserStatus.ACTIVE,
      emailVerified: true,
    });
  }

  async createInvitation(userId: string): Promise<{ invitationToken: string; expiresAt: Date }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const invitationToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tokenHash = createHash('sha256').update(invitationToken).digest('hex');

    await this.prisma.invitation.deleteMany({ where: { userId, acceptedAt: null } });
    await this.prisma.invitation.create({
      data: { userId, tokenHash, expiresAt },
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.PENDING, emailVerified: false },
    });

    return { invitationToken, expiresAt };
  }

  async createCashier(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    schoolId?: string;
  }) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ConflictException('User with this email already exists');

    const passwordHash = await bcrypt.hash(data.password, 10);
    return this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        schoolId: data.schoolId,
        role: UserRole.CASHIER,
        status: UserStatus.ACTIVE,
      },
    });
  }

  async createManagedAccount(
    actorId: string,
    data: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role: string;
      phone?: string;
      schoolId?: string;
    },
  ) {
    const email = data.email.trim().toLowerCase();
    const schoolId = data.schoolId?.trim() || undefined;
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('User with this email already exists');
    if (schoolId) {
      const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
      if (!school) throw new NotFoundException('School not found');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          phone: data.phone?.trim() || undefined,
          schoolId,
          role: data.role as UserRole,
          status: UserStatus.ACTIVE,
        },
        select: { id: true, email: true, firstName: true, lastName: true, phone: true, role: true, status: true, schoolId: true, createdAt: true },
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: 'MANAGED_ACCOUNT_CREATED',
          entity: 'User',
          entityId: user.id,
          newData: { role: user.role, status: user.status, schoolId: user.schoolId },
        },
      });
      return user;
    });
  }

  async resetPassword(userId: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'ADMIN_PASSWORD_RESET',
        entity: 'User',
        entityId: userId,
        newData: { status: 'completed' },
      },
    });
  }

  async getActivity(params: { skip?: number; take?: number; dateFrom?: Date; dateTo?: Date; actor?: string }) {
    const skip = Math.max(0, params.skip ?? 0);
    const take = Math.min(Math.max(1, params.take ?? 50), 100);
    const where: Prisma.AuditLogWhereInput = {};
    if (params.dateFrom || params.dateTo) {
      where.createdAt = {
        ...(params.dateFrom ? { gte: params.dateFrom } : {}),
        ...(params.dateTo ? { lte: params.dateTo } : {}),
      };
    }
    if (params.actor) {
      where.user = {
        is: {
          OR: [
            { firstName: { contains: params.actor, mode: 'insensitive' } },
            { lastName: { contains: params.actor, mode: 'insensitive' } },
            { email: { contains: params.actor, mode: 'insensitive' } },
          ],
        },
      };
    }
    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true, role: true },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total, skip, take };
  }

  async exportUsers(params: { role?: string; status?: string; search?: string }): Promise<string> {
    const where: Prisma.UserWhereInput = {};
    if (params.role) where.role = params.role as UserRole;
    if (params.status) where.status = params.status as UserStatus;
    if (params.search) {
      where.OR = [
        { firstName: { contains: params.search, mode: 'insensitive' } },
        { lastName: { contains: params.search, mode: 'insensitive' } },
        { email: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { studentId: true, class: { select: { name: true } } } },
        teacher: { select: { employeeId: true } },
        parent: { select: { occupation: true } },
      },
    });

    const headers = ['ID', 'Email', 'First Name', 'Last Name', 'Phone', 'Role', 'Status', 'School ID', 'Student ID', 'Class', 'Employee ID', 'Parent Occupation', 'Created At', 'Last Login At'];
    const rows = users.map((user) => [
      user.id,
      user.email,
      user.firstName,
      user.lastName,
      user.phone ?? '',
      user.role,
      user.status,
      user.schoolId ?? '',
      user.student?.studentId ?? '',
      user.student?.class?.name ?? '',
      user.teacher?.employeeId ?? '',
      user.parent?.occupation ?? '',
      user.createdAt.toISOString(),
      user.lastLoginAt?.toISOString() ?? '',
    ]);

    return [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
  }

  async exportActivity(params: { dateFrom?: Date; dateTo?: Date; actor?: string }): Promise<string> {
    const where: Prisma.AuditLogWhereInput = {};
    if (params.dateFrom || params.dateTo) {
      where.createdAt = {
        ...(params.dateFrom ? { gte: params.dateFrom } : {}),
        ...(params.dateTo ? { lte: params.dateTo } : {}),
      };
    }
    if (params.actor) {
      where.user = {
        is: {
          OR: [
            { firstName: { contains: params.actor, mode: 'insensitive' } },
            { lastName: { contains: params.actor, mode: 'insensitive' } },
            { email: { contains: params.actor, mode: 'insensitive' } },
          ],
        },
      };
    }

    const logs = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      },
    });

    const headers = ['ID', 'Timestamp', 'User', 'Role', 'Action', 'Entity', 'Entity ID', 'IP Address', 'Old Data', 'New Data'];
    const rows = logs.map((log) => [
      log.id,
      log.createdAt.toISOString(),
      log.user ? `${log.user.firstName} ${log.user.lastName}`.trim() : 'System',
      log.user?.role ?? 'System',
      log.action,
      log.entity,
      log.entityId ?? '',
      log.ipAddress ?? '',
      log.oldData ? JSON.stringify(log.oldData).replace(/"/g, '""') : '',
      log.newData ? JSON.stringify(log.newData).replace(/"/g, '""') : '',
    ]);

    return [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
  }

  async getPermissions() {
    return this.prisma.permission.findMany({
      orderBy: { key: 'asc' },
      include: {
        rolePermissions: {
          select: { role: true },
        },
      },
    });
  }

  async updatePermissions(role: UserRole, permissionKeys: string[]) {
    const permissions = await this.prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
      select: { id: true, key: true },
    });
    if (permissions.length !== new Set(permissionKeys).size) {
      throw new BadRequestException('One or more permission keys are invalid');
    }

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { role } }),
      this.prisma.rolePermission.createMany({
        data: permissions.map(({ id: permissionId }) => ({ role, permissionId })),
      }),
    ]);

    return this.getPermissions();
  }

  // ============================================
  // STUDENT OPERATIONS
  // ============================================

  async createStudent(data: CreateStudentInput) {
    // Check if student ID already exists
    const existingStudent = await this.prisma.student.findUnique({
      where: { studentId: data.studentId },
    });
    if (existingStudent) {
      throw new ConflictException('Student ID already exists');
    }

    // Check if email exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: UserRole.STUDENT,
        schoolId: data.schoolId,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        student: {
          create: {
            studentId: data.studentId,
            dateOfBirth: data.dateOfBirth,
            gender: data.gender,
            address: data.address,
            parentId: data.parentId,
            classId: data.classId,
            gradeLevelId: data.gradeLevelId,
            enrollmentDate: new Date(),
          },
        },
      },
      include: { student: true, refreshTokens: true },
    });

    const { passwordHash: _, refreshTokens, ...result } = user;
    return result;
  }

  async getStudents(params: {
    skip?: number;
    take?: number;
    classId?: string;
    gradeLevelId?: string;
    search?: string;
  }) {
    const { skip, take, classId, gradeLevelId, search } = params;

    const where: Prisma.StudentWhereInput = {};
    if (classId) where.classId = classId;
    if (gradeLevelId) where.gradeLevelId = gradeLevelId;
    if (search) {
      where.OR = [
        { user: { firstName: { contains: search, mode: 'insensitive' } } },
        { user: { lastName: { contains: search, mode: 'insensitive' } } },
        { studentId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.student.findMany({
        skip,
        take,
        where,
        include: {
          user: { include: { refreshTokens: true } },
          class: { include: { gradeLevel: true } },
          gradeLevel: true,
          parent: { include: { user: true } },
        },
        orderBy: { user: { firstName: 'asc' } },
      }),
      this.prisma.student.count({ where }),
    ]);

    return {
      data: data.map((student) => {
        const { user, ...rest } = student;
        const { passwordHash, refreshTokens, ...userData } = user;
        return { ...rest, user: userData };
      }),
      total,
    };
  }

  async getStudentById(id: string) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        user: { include: { refreshTokens: true } },
        class: { include: { gradeLevel: true, academicYear: true } },
        gradeLevel: true,
        parent: { include: { user: true } },
        attendances: { take: 10, orderBy: { date: 'desc' } },
        grades: { take: 10, orderBy: { createdAt: 'desc' }, include: { assessment: true } },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const { user, ...rest } = student;
    const { passwordHash, refreshTokens, ...userData } = user;
    return { ...rest, user: userData };
  }

  async updateStudent(id: string, data: Prisma.StudentUpdateInput) {
    return this.prisma.student.update({
      where: { id },
      data,
      include: { user: true, class: true, gradeLevel: true },
    });
  }

  async enrollStudent(studentId: string, classId: string) {
    return this.prisma.student.update({
      where: { id: studentId },
      data: { classId },
      include: { class: true, user: true },
    });
  }

  async transferStudent(studentId: string, newClassId: string) {
    return this.enrollStudent(studentId, newClassId);
  }

  // ============================================
  // TEACHER OPERATIONS
  // ============================================

  async createTeacher(data: CreateTeacherInput) {
    const existingTeacher = await this.prisma.teacher.findUnique({
      where: { employeeId: data.employeeId },
    });
    if (existingTeacher) {
      throw new ConflictException('Employee ID already exists');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: UserRole.TEACHER,
        schoolId: data.schoolId,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        teacher: {
          create: {
            employeeId: data.employeeId,
            hireDate: data.hireDate,
            qualification: data.qualification,
            specialization: data.specialization,
            employmentStatus: data.employmentStatus ?? EmployeeStatus.ACTIVE,
            employmentType: data.employmentType ?? EmploymentType.FULL_TIME,
            taughtSubjects: data.subjects || [],
          },
        },
      },
      include: { teacher: true, refreshTokens: true },
    });

    const { passwordHash: _, refreshTokens, ...result } = user;
    return result;
  }

  async getTeachers(params: {
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const { skip, take, search } = params;

    const where: Prisma.TeacherWhereInput = {};
    if (search) {
      where.OR = [
        { user: { firstName: { contains: search, mode: 'insensitive' } } },
        { user: { lastName: { contains: search, mode: 'insensitive' } } },
        { employeeId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.teacher.findMany({
        skip,
        take,
        where,
        include: {
          user: { include: { refreshTokens: true } },
          homeroomClasses: { include: { gradeLevel: true } },
          classSubjects: { include: { subject: true, class: true } },
        },
        orderBy: { user: { firstName: 'asc' } },
      }),
      this.prisma.teacher.count({ where }),
    ]);

    return {
      data: data.map((teacher) => {
        const { user, ...rest } = teacher;
        const { passwordHash, refreshTokens, ...userData } = user;
        return { ...rest, user: userData };
      }),
      total,
    };
  }

  async getTeacherById(id: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { id },
      include: {
        user: { include: { refreshTokens: true } },
        homeroomClasses: { include: { gradeLevel: true, academicYear: true } },
        classSubjects: { include: { subject: true, class: { include: { gradeLevel: true } } } },
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    const { user, ...rest } = teacher;
    const { passwordHash, refreshTokens, ...userData } = user;
    return { ...rest, user: userData };
  }

  async updateTeacher(id: string, data: Prisma.TeacherUpdateInput) {
    return this.prisma.teacher.update({
      where: { id },
      data,
      include: { user: true },
    });
  }

  // ============================================
  // PARENT OPERATIONS
  // ============================================

  async createParent(data: CreateParentInput) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    if (data.studentId) {
      if (!data.relationship) {
        throw new BadRequestException('Relationship is required when linking a student');
      }

      const student = await this.prisma.student.findUnique({
        where: { id: data.studentId },
      });
      if (!student) {
        throw new NotFoundException('Student not found');
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: UserRole.PARENT,
        schoolId: data.schoolId,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        parent: {
          create: {
            occupation: data.occupation,
            phone: data.phone,
            address: data.address,
          },
        },
      },
      include: { parent: true, refreshTokens: true },
    });

    if (data.studentId) {
      if (!data.relationship) {
        throw new BadRequestException('Relationship is required when linking a student');
      }

      await this.linkParentToStudent(
        user.parent!.id,
        data.studentId,
        data.relationship,
        data.isPrimary ?? true,
      );
    }

    const { passwordHash: _, refreshTokens, ...result } = user;
    return result;
  }

  async getParents(params: {
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const { skip, take, search } = params;

    const where: Prisma.ParentWhereInput = {};
    if (search) {
      where.OR = [
        { user: { firstName: { contains: search, mode: 'insensitive' } } },
        { user: { lastName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.parent.findMany({
        skip,
        take,
        where,
        include: {
          user: { include: { refreshTokens: true } },
          parentRelations: { include: { student: { include: { user: true, class: true } } } },
        },
        orderBy: { user: { firstName: 'asc' } },
      }),
      this.prisma.parent.count({ where }),
    ]);

    return {
      data: data.map((parent) => {
        const { user, ...rest } = parent;
        const { passwordHash, refreshTokens, ...userData } = user;
        return { ...rest, user: userData, students: rest.parentRelations };
      }),
      total,
    };
  }

  async getParentById(id: string) {
    const parent = await this.prisma.parent.findUnique({
      where: { id },
      include: {
        user: { include: { refreshTokens: true } },
        parentRelations: {
          include: {
            student: {
              include: {
                user: true,
                class: { include: { gradeLevel: true } },
                attendances: { take: 5, orderBy: { date: 'desc' } },
                grades: { take: 5, orderBy: { createdAt: 'desc' }, include: { assessment: true } },
              },
            },
          },
        },
      },
    });

    if (!parent) {
      throw new NotFoundException('Parent not found');
    }

    const { user, ...rest } = parent;
    const { passwordHash, refreshTokens, ...userData } = user;
    return { ...rest, user: userData, students: rest.parentRelations };
  }

  async updateParent(id: string, data: Prisma.ParentUpdateInput) {
    return this.prisma.parent.update({
      where: { id },
      data,
      include: { user: true },
    });
  }

  async linkParentToStudent(parentId: string, studentId: string, relationship: string, isPrimary = false) {
    // If setting as primary, unset other primary relationships
    if (isPrimary) {
      await this.prisma.parentStudent.updateMany({
        where: { studentId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return this.prisma.parentStudent.create({
      data: {
        parentId,
        studentId,
        relationship,
        isPrimary,
      },
      include: { parent: true, student: { include: { user: true } } },
    });
  }

  async unlinkParentFromStudent(parentId: string, studentId: string) {
    return this.prisma.parentStudent.delete({
      where: { parentId_studentId: { parentId, studentId } },
    });
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  async bulkCreateUsers(users: CreateUserInput[]) {
    const results = [];
    const errors = [];

    for (const userData of users) {
      try {
        const passwordHash = await bcrypt.hash(userData.password, 12);
        const user = await this.prisma.user.create({
          data: {
            ...userData,
            passwordHash,
            status: UserStatus.ACTIVE,
            emailVerified: true,
          },
        });
        const { passwordHash: _, ...result } = user;
        results.push(result);
      } catch (error) {
        errors.push({ email: userData.email, error: error.message });
      }
    }

    return { created: results.length, errors };
  }

  // ============================================
  // GUARDIAN VERIFICATION METHODS
  // ============================================

  async verifyGuardianLink(parentStudentId: string, verifiedById: string, notes?: string) {
    const link = await this.prisma.parentStudent.findUnique({ where: { id: parentStudentId } });
    if (!link) throw new NotFoundException('Guardian link not found');

    const updated = await this.prisma.parentStudent.update({
      where: { id: parentStudentId },
      data: {
        isVerified: true,
        verifiedAt: new Date(),
        verifiedById,
        verificationNotes: notes,
      },
      include: {
        parent: { include: { user: true } },
        student: { include: { user: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: verifiedById,
        action: 'UPDATE',
        entity: 'ParentStudent',
        entityId: parentStudentId,
        newData: { isVerified: true, notes },
      },
    });

    return updated;
  }

  async revokeGuardianVerification(parentStudentId: string, revokedById: string, reason: string) {
    const link = await this.prisma.parentStudent.findUnique({ where: { id: parentStudentId } });
    if (!link) throw new NotFoundException('Guardian link not found');

    const updated = await this.prisma.parentStudent.update({
      where: { id: parentStudentId },
      data: { isVerified: false, verifiedAt: null, verificationNotes: reason },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: revokedById,
        action: 'UPDATE',
        entity: 'ParentStudent',
        entityId: parentStudentId,
        newData: { isVerified: false, reason },
      },
    });

    return updated;
  }

  async getGuardianLinks(studentId: string) {
    return this.prisma.parentStudent.findMany({
      where: { studentId },
      include: {
        parent: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
      },
    });
  }

  // ============================================
  // ADMISSION OPERATIONS
  // ============================================
  private generateApplicationNo(): string {
    const year = new Date().getFullYear();
    const random = randomBytes(3).toString('hex').toUpperCase();
    return `APP-${year}-${random}`;
  }

  async createAdmission(data: {
    academicYearId: string;
    gradeLevelId: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: Gender;
    previousSchool?: string;
    previousGrade?: string;
    address?: string;
    phone?: string;
    email?: string;
    parentFirstName?: string;
    parentLastName?: string;
    parentRelationship?: string;
    parentPhone?: string;
    parentEmail?: string;
  }) {
    const applicationNo = this.generateApplicationNo();
    const application = await this.prisma.admissionApplication.create({
      data: {
        applicationNo,
        academicYearId: data.academicYearId,
        gradeLevelId: data.gradeLevelId,
        firstName: data.firstName,
        lastName: data.lastName,
        dateOfBirth: new Date(data.dateOfBirth),
        gender: data.gender,
        previousSchool: data.previousSchool,
        previousGrade: data.previousGrade,
        address: data.address,
        phone: data.phone,
        email: data.email,
        status: 'DRAFT',
        ...(data.parentFirstName && {
          parentRelations: {
            create: {
              firstName: data.parentFirstName,
              lastName: data.parentLastName ?? '',
              relationship: data.parentRelationship ?? 'Guardian',
              phone: data.parentPhone ?? '',
              email: data.parentEmail,
              isPrimary: true,
            },
          },
        }),
      },
      include: {
        gradeLevel: true,
        academicYear: true,
        parentRelations: true,
        documents: true,
      },
    });
    return application;
  }

  async getAdmissions(params: {
    skip?: number;
    take?: number;
    status?: string;
    academicYearId?: string;
    gradeLevelId?: string;
    search?: string;
  }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    if (params.gradeLevelId) where.gradeLevelId = params.gradeLevelId;
    if (params.search) {
      where.OR = [
        { firstName: { contains: params.search, mode: 'insensitive' } },
        { lastName: { contains: params.search, mode: 'insensitive' } },
        { applicationNo: { contains: params.search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.admissionApplication.findMany({
        skip: params.skip,
        take: params.take ?? 50,
        where,
        include: {
          gradeLevel: true,
          academicYear: true,
          parentRelations: true,
          documents: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.admissionApplication.count({ where }),
    ]);
    return { data, total };
  }

  async getAdmissionById(id: string) {
    const app = await this.prisma.admissionApplication.findUnique({
      where: { id },
      include: {
        gradeLevel: true,
        academicYear: true,
        parentRelations: true,
        documents: true,
        emergencyContacts: true,
        reviewedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!app) throw new NotFoundException('Admission application not found');
    return app;
  }

  async updateAdmission(id: string, data: Partial<{
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: Gender;
    previousSchool: string;
    previousGrade: string;
    address: string;
    phone: string;
    email: string;
    status: AdmissionStatus;
  }>) {
    const { dateOfBirth, ...rest } = data;
    return this.prisma.admissionApplication.update({
      where: { id },
      data: {
        ...rest,
        ...(dateOfBirth && { dateOfBirth: new Date(dateOfBirth) }),
      },
      include: { gradeLevel: true, academicYear: true, parentRelations: true },
    });
  }

  async submitAdmission(id: string) {
    const app = await this.prisma.admissionApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');
    if (app.status !== AdmissionStatus.DRAFT && app.status !== AdmissionStatus.CORRECTION_REQUESTED) {
      throw new BadRequestException('Only DRAFT or CORRECTION_REQUIRED applications can be submitted');
    }
    return this.prisma.admissionApplication.update({
      where: { id },
      data: { status: AdmissionStatus.SUBMITTED, submittedAt: new Date() },
      include: { gradeLevel: true, academicYear: true, parentRelations: true },
    });
  }

  async reviewAdmission(id: string, reviewerId: string, action: AdmissionStatus, notes?: string, rejectionReason?: string) {
    const app = await this.prisma.admissionApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');
    if (app.status !== AdmissionStatus.SUBMITTED && app.status !== AdmissionStatus.WAITLISTED) {
      throw new BadRequestException('Only SUBMITTED or WAITLISTED applications can be reviewed');
    }
    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: action,
        reviewedAt: new Date(),
        reviewedById: reviewerId,
        reviewNotes: notes,
        rejectionReason: rejectionReason,
      },
      include: { gradeLevel: true, academicYear: true, parentRelations: true },
    });
    await this.prisma.auditLog.create({
      data: {
        userId: reviewerId,
        action: 'UPDATE',
        entity: 'AdmissionApplication',
        entityId: id,
        newData: { status: action, notes, rejectionReason } as any,
      },
    });
    return updated;
  }

  async deleteAdmission(id: string) {
    const app = await this.prisma.admissionApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');
    if (app.status !== AdmissionStatus.DRAFT && app.status !== AdmissionStatus.REJECTED) {
      throw new BadRequestException('Only DRAFT or REJECTED applications can be deleted');
    }
    return this.prisma.admissionApplication.delete({ where: { id } });
  }

  // ============================================
  // ENROLLMENT HISTORY
  // ============================================
  async getEnrollmentHistory(params: { studentId?: string; academicYearId?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.studentId) where.studentId = params.studentId;
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    const [data, total] = await Promise.all([
      this.prisma.enrollmentHistory.findMany({
        skip: params.skip,
        take: params.take ?? 50,
        where,
        include: {
          student: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
          academicYear: true,
          gradeLevel: true,
          class: true,
        },
        orderBy: { enrolledAt: 'desc' },
      }),
      this.prisma.enrollmentHistory.count({ where }),
    ]);
    return { data, total };
  }

  async createEnrollmentHistory(data: {
    studentId: string;
    academicYearId: string;
    gradeLevelId: string;
    classId?: string;
    streamId?: string;
  }) {
    const existing = await this.prisma.enrollmentHistory.findUnique({
      where: { studentId_academicYearId: { studentId: data.studentId, academicYearId: data.academicYearId } },
    });
    if (existing) throw new ConflictException('Student already has an active enrollment for this academic year');
    return this.prisma.enrollmentHistory.create({
      data: {
        studentId: data.studentId,
        academicYearId: data.academicYearId,
        gradeLevelId: data.gradeLevelId,
        classId: data.classId,
        streamId: data.streamId,
        status: 'ACTIVE',
        enrolledAt: new Date(),
        isActive: true,
      },
      include: { student: { include: { user: true } }, academicYear: true, gradeLevel: true, class: true },
    });
  }

  // ============================================
  // TRANSFER REQUESTS
  // ============================================
  async getTransferRequests(params: { status?: string; academicYearId?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    const [data, total] = await Promise.all([
      this.prisma.transferRequest.findMany({
        skip: params.skip,
        take: params.take ?? 50,
        where,
        include: {
          student: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
          fromClass: { include: { gradeLevel: true } },
          toClass: { include: { gradeLevel: true } },
          academicYear: true,
          requestedBy: { select: { id: true, firstName: true, lastName: true } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.transferRequest.count({ where }),
    ]);
    return { data, total };
  }

  async createTransferRequest(data: {
    studentId: string;
    fromClassId: string;
    toClassId: string;
    academicYearId: string;
    reason: string;
    requestedById: string;
  }) {
    return this.prisma.transferRequest.create({
      data: {
        studentId: data.studentId,
        fromClassId: data.fromClassId,
        toClassId: data.toClassId,
        academicYearId: data.academicYearId,
        reason: data.reason,
        requestedById: data.requestedById,
        status: 'REQUESTED',
      },
      include: {
        student: { include: { user: true } },
        fromClass: { include: { gradeLevel: true } },
        toClass: { include: { gradeLevel: true } },
      },
    });
  }

  async approveTransferRequest(id: string, approverId: string) {
    const req = await this.prisma.transferRequest.findUnique({ where: { id }, include: { student: true } });
    if (!req) throw new NotFoundException('Transfer request not found');
    if (req.status !== 'REQUESTED') throw new BadRequestException('Only REQUESTED transfers can be approved');
    const [updated] = await this.prisma.$transaction([
      this.prisma.transferRequest.update({
        where: { id },
        data: { status: 'APPROVED', approvedById: approverId, approvedAt: new Date(), completedAt: new Date() },
      }),
      this.prisma.student.update({
        where: { id: req.studentId },
        data: { classId: req.toClassId },
      }),
    ]);
    await this.prisma.auditLog.create({
      data: { userId: approverId, action: 'UPDATE', entity: 'TransferRequest', entityId: id, newData: { status: 'APPROVED' } as any },
    });
    return updated;
  }

  async rejectTransferRequest(id: string, approverId: string, reason: string) {
    const req = await this.prisma.transferRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Transfer request not found');
    if (req.status !== 'REQUESTED') throw new BadRequestException('Only REQUESTED transfers can be rejected');
    return this.prisma.transferRequest.update({
      where: { id },
      data: { status: 'REJECTED', approvedById: approverId, approvedAt: new Date(), rejectionReason: reason },
    });
  }

  // ============================================
  // WITHDRAWAL REQUESTS
  // ============================================
  async getWithdrawalRequests(params: { status?: string; academicYearId?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    const [data, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        skip: params.skip,
        take: params.take ?? 50,
        where,
        include: {
          student: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
          academicYear: true,
          requestedBy: { select: { id: true, firstName: true, lastName: true } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);
    return { data, total };
  }

  async createWithdrawalRequest(data: {
    studentId: string;
    academicYearId: string;
    reason: string;
    effectiveDate: string;
    requestedById: string;
    refundRequired?: boolean;
    refundAmount?: number;
  }) {
    return this.prisma.withdrawalRequest.create({
      data: {
        studentId: data.studentId,
        academicYearId: data.academicYearId,
        reason: data.reason,
        effectiveDate: new Date(data.effectiveDate),
        requestedById: data.requestedById,
        refundRequired: data.refundRequired ?? false,
        refundAmount: data.refundAmount,
        status: 'REQUESTED',
      },
      include: { student: { include: { user: true } }, academicYear: true },
    });
  }

  async approveWithdrawalRequest(id: string, approverId: string) {
    const req = await this.prisma.withdrawalRequest.findUnique({ where: { id }, include: { student: true } });
    if (!req) throw new NotFoundException('Withdrawal request not found');
    if (req.status !== 'REQUESTED') throw new BadRequestException('Only REQUESTED withdrawals can be approved');
    const [updated] = await this.prisma.$transaction([
      this.prisma.withdrawalRequest.update({
        where: { id },
        data: { status: 'APPROVED', approvedById: approverId, approvedAt: new Date(), completedAt: new Date() },
      }),
      this.prisma.student.update({
        where: { id: req.studentId },
        data: { status: 'WITHDRAWN' as any },
      }),
    ]);
    await this.prisma.auditLog.create({
      data: { userId: approverId, action: 'UPDATE', entity: 'WithdrawalRequest', entityId: id, newData: { status: 'APPROVED' } as any },
    });
    return updated;
  }

  async rejectWithdrawalRequest(id: string, approverId: string, reason: string) {
    const req = await this.prisma.withdrawalRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Withdrawal request not found');
    return this.prisma.withdrawalRequest.update({
      where: { id },
      data: { status: 'REJECTED', approvedById: approverId, approvedAt: new Date(), rejectionReason: reason },
    });
  }

  // ============================================
  // BULK USER OPERATIONS
  // ============================================

  async bulkUpdateStatus(actorId: string, userIds: string[], status: UserStatus) {
    if (!userIds.length) throw new BadRequestException('No user IDs provided');
    if (status !== UserStatus.ACTIVE && status !== UserStatus.INACTIVE && status !== UserStatus.SUSPENDED) {
      throw new BadRequestException('Invalid status for bulk update');
    }

    // Check for SUPER_ADMIN protection
    const protectedUsers = await this.prisma.user.findMany({
      where: { id: { in: userIds }, role: UserRole.SUPER_ADMIN },
      select: { id: true },
    });
    if (protectedUsers.length > 0) {
      throw new ForbiddenException('Cannot change status of Super Administrator accounts');
    }

    const [result] = await this.prisma.$transaction([
      this.prisma.user.updateMany({
        where: { id: { in: userIds }, role: { not: UserRole.SUPER_ADMIN } },
        data: { status },
      }),
      // Revoke refresh tokens if deactivating/suspending
      ...(status !== UserStatus.ACTIVE
        ? [this.prisma.refreshToken.updateMany({ where: { userId: { in: userIds }, revokedAt: null }, data: { revokedAt: new Date() } })]
        : []),
    ]);

    // Audit log
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'BULK_UPDATE',
        entity: 'User',
        newData: { status, count: result.count, userIds },
      },
    });

    return { updatedCount: result.count };
  }

  async bulkAssignRole(actorId: string, userIds: string[], role: UserRole) {
    if (!userIds.length) throw new BadRequestException('No user IDs provided');
    if (!Object.values(UserRole).includes(role)) throw new BadRequestException('Invalid role');
    if (role === UserRole.SUPER_ADMIN) throw new ForbiddenException('Cannot assign Super Administrator role via bulk operation');

    const [result] = await this.prisma.$transaction([
      this.prisma.user.updateMany({
        where: { id: { in: userIds }, role: { not: UserRole.SUPER_ADMIN } },
        data: { role },
      }),
    ]);

    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'BULK_UPDATE',
        entity: 'User',
        newData: { role, count: result.count, userIds },
      },
    });

    return { updatedCount: result.count };
  }

  async bulkDelete(actorId: string, userIds: string[]) {
    if (!userIds.length) throw new BadRequestException('No user IDs provided');

    // Check for SUPER_ADMIN protection
    const protectedUsers = await this.prisma.user.findMany({
      where: { id: { in: userIds }, role: UserRole.SUPER_ADMIN },
      select: { id: true },
    });
    if (protectedUsers.length > 0) {
      throw new ForbiddenException('Cannot delete Super Administrator accounts');
    }

    const [result] = await this.prisma.$transaction([
      this.prisma.user.deleteMany({
        where: { id: { in: userIds }, role: { not: UserRole.SUPER_ADMIN } },
      }),
    ]);

    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'BULK_DELETE',
        entity: 'User',
        newData: { count: result.count, userIds },
      },
    });

    return { deletedCount: result.count };
  }
}
