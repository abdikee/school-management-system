import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentWorkflowStatus,
  NotificationChannel,
  NotificationType,
  Prisma,
  TimetableStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateClassroomDto,
  CreatePeriodDto,
  CreateTimetableVersionDto,
  SchoolDayItemDto,
  UpdateClassroomDto,
  UpdatePeriodDto,
} from './dto/teacher-timetable.dto';
import { ScopedActor } from './academic.service';

@Injectable()
export class TeacherTimetableService {
  constructor(private readonly prisma: PrismaService) {}

  private parseTimeMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private assertValidTimeRange(startTime: string, endTime: string) {
    if (this.parseTimeMinutes(startTime) >= this.parseTimeMinutes(endTime)) {
      throw new BadRequestException('End time must be after start time');
    }
  }

  private isRestrictedPortalRole(role?: UserRole): boolean {
    return (
      role === UserRole.TEACHER ||
      role === UserRole.HOMEROOM_TEACHER ||
      role === UserRole.STUDENT ||
      role === UserRole.PARENT
    );
  }

  // ============================================
  // TEACHER ASSIGNMENT WORKFLOW & HISTORY
  // ============================================

  async proposeAssignment(id: string, actorId: string, notes?: string) {
    const assignment = await this.prisma.teacherAssignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (
      assignment.status !== AssignmentWorkflowStatus.DRAFT &&
      assignment.status !== AssignmentWorkflowStatus.REJECTED
    ) {
      throw new ConflictException(
        `Cannot propose assignment from ${assignment.status} status`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.teacherAssignment.update({
        where: { id },
        data: {
          status: AssignmentWorkflowStatus.PROPOSED,
          proposedById: actorId,
          proposedAt: new Date(),
          rejectionReason: null,
          notes: notes ?? assignment.notes,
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
          assignmentId: id,
          previousStatus: assignment.status,
          newStatus: AssignmentWorkflowStatus.PROPOSED,
          changedById: actorId,
          reason: notes ?? 'Assignment proposed for approval',
          snapshot: {
            teacherId: updated.teacherId,
            departmentId: updated.departmentId,
            subjectId: updated.subjectId,
            academicYearId: updated.academicYearId,
          },
        },
      });

      return updated;
    });
  }

  async approveAssignment(id: string, actorId: string, notes?: string) {
    const assignment = await this.prisma.teacherAssignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (assignment.status !== AssignmentWorkflowStatus.PROPOSED) {
      throw new ConflictException(
        `Cannot approve assignment from ${assignment.status} status`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.teacherAssignment.update({
        where: { id },
        data: {
          status: AssignmentWorkflowStatus.APPROVED,
          approvedById: actorId,
          approvedAt: new Date(),
          notes: notes ?? assignment.notes,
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
          assignmentId: id,
          previousStatus: assignment.status,
          newStatus: AssignmentWorkflowStatus.APPROVED,
          changedById: actorId,
          reason: notes ?? 'Assignment approved',
        },
      });

      return updated;
    });
  }

  async rejectAssignment(id: string, actorId: string, reason: string) {
    if (!reason?.trim()) {
      throw new BadRequestException('Rejection reason is required');
    }
    const assignment = await this.prisma.teacherAssignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (
      assignment.status !== AssignmentWorkflowStatus.PROPOSED &&
      assignment.status !== AssignmentWorkflowStatus.APPROVED
    ) {
      throw new ConflictException(
        `Cannot reject assignment from ${assignment.status} status`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.teacherAssignment.update({
        where: { id },
        data: {
          status: AssignmentWorkflowStatus.REJECTED,
          rejectedById: actorId,
          rejectedAt: new Date(),
          rejectionReason: reason.trim(),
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
          assignmentId: id,
          previousStatus: assignment.status,
          newStatus: AssignmentWorkflowStatus.REJECTED,
          changedById: actorId,
          reason: reason.trim(),
        },
      });

      return updated;
    });
  }

  async publishAssignment(id: string, actorId: string, notes?: string) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id },
      include: {
        teacher: true,
        department: true,
        subject: true,
        academicYear: true,
      },
    });
    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }
    if (assignment.status !== AssignmentWorkflowStatus.APPROVED) {
      throw new ConflictException(
        `Cannot publish assignment from ${assignment.status} status`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.teacherAssignment.update({
        where: { id },
        data: {
          status: AssignmentWorkflowStatus.PUBLISHED,
          publishedById: actorId,
          publishedAt: new Date(),
          notes: notes ?? assignment.notes,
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
          assignmentId: id,
          previousStatus: assignment.status,
          newStatus: AssignmentWorkflowStatus.PUBLISHED,
          changedById: actorId,
          reason: notes ?? 'Assignment published',
          snapshot: {
            teacherId: updated.teacherId,
            departmentId: updated.departmentId,
            subjectId: updated.subjectId,
            academicYearId: updated.academicYearId,
          },
        },
      });

      if (assignment.teacher?.userId) {
        await tx.notification.create({
          data: {
            userId: assignment.teacher.userId,
            type: NotificationType.ASSIGNMENT_PUBLISHED,
            title: 'Teaching Assignment Published',
            body: `Your assignment for ${assignment.subject?.name ?? assignment.department.name} (${assignment.academicYear.name}) has been published.`,
            channels: [NotificationChannel.IN_APP],
            data: {
              assignmentId: id,
              academicYearId: assignment.academicYearId,
              departmentId: assignment.departmentId,
              subjectId: assignment.subjectId,
            },
          },
        });
      }

      return updated;
    });
  }

  async getAssignmentHistory(id: string, actor?: ScopedActor) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id },
      include: { teacher: { select: { userId: true } } },
    });
    if (!assignment) {
      throw new NotFoundException('Teacher assignment not found');
    }

    if (
      actor &&
      (actor.role === UserRole.TEACHER || actor.role === UserRole.HOMEROOM_TEACHER) &&
      assignment.teacher?.userId !== actor.id
    ) {
      throw new ForbiddenException('Teachers can only view their own assignment history');
    }

    return this.prisma.teacherAssignmentHistory.findMany({
      where: { assignmentId: id },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ============================================
  // SCHOOL DAYS CONFIGURATION (T-0408)
  // ============================================

  async getSchoolDays(schoolId: string) {
    return this.prisma.schoolDayConfig.findMany({
      where: { schoolId },
      orderBy: [{ order: 'asc' }, { dayOfWeek: 'asc' }],
    });
  }

  async upsertSchoolDays(schoolId: string, days: SchoolDayItemDto[]) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) {
      throw new NotFoundException('School not found');
    }

    const seenDays = new Set<number>();
    for (const day of days) {
      if (seenDays.has(day.dayOfWeek)) {
        throw new BadRequestException(`Duplicate dayOfWeek ${day.dayOfWeek}`);
      }
      seenDays.add(day.dayOfWeek);
    }

    return this.prisma.$transaction(async (tx) => {
      const results = [];
      for (let i = 0; i < days.length; i++) {
        const day = days[i];
        const saved = await tx.schoolDayConfig.upsert({
          where: {
            schoolId_dayOfWeek: {
              schoolId,
              dayOfWeek: day.dayOfWeek,
            },
          },
          create: {
            schoolId,
            dayOfWeek: day.dayOfWeek,
            name: day.name.trim(),
            isActive: day.isActive,
            order: day.order ?? i + 1,
          },
          update: {
            name: day.name.trim(),
            isActive: day.isActive,
            order: day.order ?? i + 1,
          },
        });
        results.push(saved);
      }
      return results;
    });
  }

  // ============================================
  // PERIODS & BREAKS CONFIGURATION (T-0409)
  // ============================================

  async createPeriod(schoolId: string, dto: CreatePeriodDto) {
    this.assertValidTimeRange(dto.startTime, dto.endTime);

    const existing = await this.prisma.period.findUnique({
      where: { schoolId_name: { schoolId, name: dto.name.trim() } },
    });
    if (existing) {
      throw new ConflictException('Period with this name already exists in this school');
    }

    return this.prisma.period.create({
      data: {
        schoolId,
        name: dto.name.trim(),
        startTime: dto.startTime,
        endTime: dto.endTime,
        order: dto.order,
        isBreak: dto.isBreak ?? false,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async getPeriods(schoolId: string) {
    return this.prisma.period.findMany({
      where: { schoolId },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
    });
  }

  async updatePeriod(id: string, dto: UpdatePeriodDto) {
    const existing = await this.prisma.period.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Period not found');
    }

    const startTime = dto.startTime ?? existing.startTime;
    const endTime = dto.endTime ?? existing.endTime;
    this.assertValidTimeRange(startTime, endTime);

    return this.prisma.period.update({
      where: { id },
      data: {
        ...dto,
        name: dto.name?.trim(),
      },
    });
  }

  async deletePeriod(id: string) {
    const existing = await this.prisma.period.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Period not found');
    }
    return this.prisma.period.delete({ where: { id } });
  }

  // ============================================
  // CLASSROOMS CONFIGURATION (T-0410)
  // ============================================

  async createClassroom(schoolId: string, dto: CreateClassroomDto) {
    const existing = await this.prisma.classroom.findUnique({
      where: { schoolId_code: { schoolId, code: dto.code.trim() } },
    });
    if (existing) {
      throw new ConflictException('Classroom with this code already exists in this school');
    }

    return this.prisma.classroom.create({
      data: {
        schoolId,
        name: dto.name.trim(),
        code: dto.code.trim(),
        building: dto.building?.trim(),
        floor: dto.floor?.trim(),
        capacity: dto.capacity,
        type: dto.type,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async getClassrooms(schoolId: string) {
    return this.prisma.classroom.findMany({
      where: { schoolId },
      orderBy: { name: 'asc' },
    });
  }

  async updateClassroom(id: string, dto: UpdateClassroomDto) {
    const existing = await this.prisma.classroom.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Classroom not found');
    }

    return this.prisma.classroom.update({
      where: { id },
      data: {
        ...dto,
        name: dto.name?.trim(),
        code: dto.code?.trim(),
      },
    });
  }

  async deleteClassroom(id: string) {
    const existing = await this.prisma.classroom.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Classroom not found');
    }
    return this.prisma.classroom.delete({ where: { id } });
  }

  // ============================================
  // TIMETABLE VERSIONS & PUBLICATION (T-0412)
  // ============================================

  async createTimetable(dto: CreateTimetableVersionDto) {
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear || academicYear.schoolId !== dto.schoolId) {
      throw new BadRequestException('Academic year not found for this school');
    }

    if (dto.semesterId) {
      const semester = await this.prisma.semester.findUnique({
        where: { id: dto.semesterId },
      });
      if (!semester || semester.academicYearId !== dto.academicYearId) {
        throw new BadRequestException('Semester does not belong to this academic year');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.timetable.findFirst({
        where: {
          schoolId: dto.schoolId,
          academicYearId: dto.academicYearId,
          semesterId: dto.semesterId ?? null,
        },
        orderBy: { version: 'desc' },
      });
      const nextVersion = (latest?.version ?? 0) + 1;

      const created = await tx.timetable.create({
        data: {
          schoolId: dto.schoolId,
          academicYearId: dto.academicYearId,
          semesterId: dto.semesterId ?? null,
          version: nextVersion,
          name: dto.name.trim(),
          status: TimetableStatus.DRAFT,
          notes: dto.notes,
        },
        include: {
          academicYear: true,
          semester: true,
        },
      });

      if (dto.cloneFromTimetableId) {
        const sourceEntries = await tx.timetableEntry.findMany({
          where: { timetableId: dto.cloneFromTimetableId, isActive: true },
        });
        for (const entry of sourceEntries) {
          await tx.timetableEntry.create({
            data: {
              timetableId: created.id,
              classId: entry.classId,
              subjectId: entry.subjectId,
              teacherId: entry.teacherId,
              periodId: entry.periodId,
              classroomId: entry.classroomId,
              semesterId: entry.semesterId,
              dayOfWeek: entry.dayOfWeek,
              startTime: entry.startTime,
              endTime: entry.endTime,
              room: entry.room,
              isActive: entry.isActive,
            },
          });
        }
      }

      return created;
    });
  }

  async getTimetables(
    params: {
      schoolId?: string;
      academicYearId?: string;
      semesterId?: string;
      status?: TimetableStatus;
    },
    actor?: ScopedActor,
  ) {
    const where: Prisma.TimetableWhereInput = {};
    if (params.schoolId) where.schoolId = params.schoolId;
    if (params.academicYearId) where.academicYearId = params.academicYearId;
    if (params.semesterId) where.semesterId = params.semesterId;

    if (actor && this.isRestrictedPortalRole(actor.role)) {
      where.status = TimetableStatus.PUBLISHED;
    } else if (params.status) {
      where.status = params.status;
    }

    return this.prisma.timetable.findMany({
      where,
      include: {
        academicYear: true,
        semester: true,
        _count: { select: { entries: true } },
      },
      orderBy: [{ academicYearId: 'desc' }, { version: 'desc' }],
    });
  }

  async getTimetableById(id: string, actor?: ScopedActor) {
    const timetable = await this.prisma.timetable.findUnique({
      where: { id },
      include: {
        academicYear: true,
        semester: true,
        entries: {
          where: { isActive: true },
          include: {
            class: { include: { gradeLevel: true } },
            subject: true,
            teacher: { include: { user: true } },
            period: true,
            classroom: true,
          },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        },
      },
    });
    if (!timetable) {
      throw new NotFoundException('Timetable not found');
    }

    if (
      actor &&
      this.isRestrictedPortalRole(actor.role) &&
      timetable.status !== TimetableStatus.PUBLISHED
    ) {
      throw new ForbiddenException('Unpublished timetables cannot be viewed by portal users');
    }

    return timetable;
  }

  async publishTimetable(id: string, actorId: string) {
    const timetable = await this.prisma.timetable.findUnique({ where: { id } });
    if (!timetable) {
      throw new NotFoundException('Timetable not found');
    }
    if (timetable.status !== TimetableStatus.DRAFT) {
      throw new ConflictException('Only DRAFT timetables can be published');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.timetable.updateMany({
        where: {
          schoolId: timetable.schoolId,
          academicYearId: timetable.academicYearId,
          semesterId: timetable.semesterId,
          status: TimetableStatus.PUBLISHED,
          id: { not: id },
        },
        data: {
          status: TimetableStatus.ARCHIVED,
        },
      });

      return tx.timetable.update({
        where: { id },
        data: {
          status: TimetableStatus.PUBLISHED,
          publishedAt: new Date(),
          publishedById: actorId,
        },
        include: {
          academicYear: true,
          semester: true,
          _count: { select: { entries: true } },
        },
      });
    });
  }
}
