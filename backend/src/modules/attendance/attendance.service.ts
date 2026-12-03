import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  Prisma,
  AttendanceStatus,
  AttendanceSessionStatus,
  UserRole,
  CorrectionStatus,
  LeaveType,
  NotificationChannel,
  NotificationType,
} from '@prisma/client';

interface CreateAttendanceSessionInput {
  classId: string;
  subjectId?: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  teacherId: string;
  notes?: string;
}

interface RecordAttendanceInput {
  studentId: string;
  classId: string;
  subjectId?: string;
  sessionId?: string;
  date: Date;
  status: AttendanceStatus;
  checkInTime?: Date;
  checkOutTime?: Date;
  notes?: string;
  recordedById: string;
}

interface BulkRecordAttendanceInput {
  classId: string;
  subjectId?: string;
  sessionId?: string;
  date: Date;
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
    checkInTime?: Date;
    checkOutTime?: Date;
    notes?: string;
  }>;
  recordedById: string;
}

@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // HELPER METHODS FOR SCOPE ENFORCEMENT
  // ============================================

  /**
   * Check if a teacher has access to a class (as homeroom teacher or class subject teacher)
   */
  async validateTeacherClassAccess(teacherId: string, classId: string, subjectId?: string): Promise<boolean> {
    if (subjectId) {
      const classSubject = await this.prisma.classSubject.findUnique({
        where: { classId_subjectId: { classId, subjectId } },
      });
      if (classSubject?.teacherId === teacherId) return true;
      return false;
    }

    const [homeroomClass, classSubjects] = await Promise.all([
      this.prisma.class.findFirst({
        where: { id: classId, homeroomTeacherId: teacherId },
        select: { id: true },
      }),
      this.prisma.classSubject.findMany({
        where: { classId, teacherId },
        select: { id: true },
      }),
    ]);
    return Boolean(homeroomClass || classSubjects.length > 0);
  }

  private async assertTeacherClassAccess(teacherId: string | undefined, classId: string, subjectId?: string) {
    if (!teacherId || !(await this.validateTeacherClassAccess(teacherId, classId, subjectId))) {
      throw new ForbiddenException('You can only access attendance for your assigned classes and subjects');
    }
  }

  private isTeacherRole(role?: UserRole) {
    return role === UserRole.TEACHER || role === UserRole.HOMEROOM_TEACHER;
  }

  private async assertStudentReadAccess(userId: string, role: UserRole, studentId: string) {
    if (role === UserRole.STUDENT) {
      const student = await this.prisma.student.findFirst({ where: { id: studentId, userId }, select: { id: true } });
      if (!student) throw new ForbiddenException('You can only view your own attendance');
      return;
    }

    if (role === UserRole.PARENT) {
      const relationship = await this.prisma.parentStudent.findFirst({
        where: { studentId, isVerified: true, parent: { userId } },
        select: { id: true },
      });
      if (!relationship) {
        throw new ForbiddenException('You can only view attendance for verified linked students');
      }
    }
  }

  private async notifyParentsForAttendance(
    tx: Prisma.TransactionClient,
    studentId: string,
    classId: string,
    status: AttendanceStatus,
    date: Date,
  ) {
    const classData = await tx.class.findUnique({
      where: { id: classId },
      select: { gradeLevel: { select: { schoolId: true } } },
    });
    if (!classData) throw new NotFoundException('Class not found');
    const settings = await tx.attendanceSetting.findUnique({
      where: { schoolId: classData.gradeLevel.schoolId },
    });
    const shouldNotify = settings
      ? (status === AttendanceStatus.ABSENT && settings.notifyParentOnAbsence) ||
        (status === AttendanceStatus.LATE && settings.notifyParentOnLate)
      : status === AttendanceStatus.ABSENT;
    if (!shouldNotify) return;

    const student = await tx.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        user: { select: { firstName: true, lastName: true } },
        parent: { select: { userId: true } },
        parentRelations: {
          where: { isVerified: true },
          select: { parent: { select: { userId: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    const recipientIds = new Set<string>();
    if (student.parent?.userId) recipientIds.add(student.parent.userId);
    student.parentRelations.forEach(({ parent }) => recipientIds.add(parent.userId));
    if (!recipientIds.size) return;

    const statusLabel = status === AttendanceStatus.ABSENT ? 'absent' : 'late';
    await tx.notification.createMany({
      data: [...recipientIds].map((userId) => ({
        userId,
        type: NotificationType.ATTENDANCE_ALERT,
        title: `Attendance update for ${student.user.firstName} ${student.user.lastName}`,
        body: `${student.user.firstName} ${student.user.lastName} was marked ${statusLabel} on ${date.toISOString().slice(0, 10)}.`,
        data: { studentId, classId, date: date.toISOString(), status },
        channels: [NotificationChannel.IN_APP],
      })),
    });
  }

  /**
   * Get teacher ID from user ID
   */
  async getTeacherIdFromUserId(userId: string): Promise<string | null> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: { id: true },
    });
    return teacher?.id ?? null;
  }

  async getEmployeeIdFromUserId(userId: string): Promise<string | null> {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    return employee?.id ?? null;
  }

  // ============================================
  // ATTENDANCE SESSION OPERATIONS
  // ============================================

  async createAttendanceSession(data: CreateAttendanceSessionInput, actorRole?: UserRole, actorTeacherId?: string) {
    // Validate class exists
    const classData = await this.prisma.class.findUnique({
      where: { id: data.classId },
      include: { gradeLevel: true, academicYear: true },
    });
    if (!classData) {
      throw new NotFoundException('Class not found');
    }

    if (this.isTeacherRole(actorRole)) {
      if (data.teacherId !== actorTeacherId) {
        throw new ForbiddenException('Teachers may only create sessions assigned to themselves');
      }
      await this.assertTeacherClassAccess(actorTeacherId, data.classId, data.subjectId);
    }

    // Validate subject if provided
    if (data.subjectId) {
      const subject = await this.prisma.subject.findUnique({
        where: { id: data.subjectId },
      });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }

      // Verify subject is assigned to this class
      const classSubject = await this.prisma.classSubject.findUnique({
        where: { classId_subjectId: { classId: data.classId, subjectId: data.subjectId } },
      });
      if (!classSubject) {
        throw new BadRequestException('Subject not assigned to this class');
      }
      const settings = await this.prisma.attendanceSetting.findUnique({
        where: { schoolId: classData.gradeLevel.schoolId },
      });
      if (!settings?.subjectAttendanceEnabled) {
        throw new BadRequestException('Subject-based attendance is disabled for this school');
      }
    }

    // Validate teacher exists
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: data.teacherId },
    });
    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    // Check for duplicate session (same class, subject, date, startTime)
    const existing = await this.prisma.attendanceSession.findFirst({
      where: {
        classId: data.classId,
        subjectId: data.subjectId ?? null,
        date: data.date,
        startTime: data.startTime,
      },
    });
    if (existing) {
      throw new ConflictException('Attendance session already exists for this class, subject, date, and time');
    }

    return this.prisma.attendanceSession.create({
      data: {
        ...data,
        subjectId: data.subjectId || null,
      },
      include: {
        class: { include: { gradeLevel: true, academicYear: true } },
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  async getAttendanceSessions(params: {
    skip?: number;
    take?: number;
    classId?: string;
    teacherId?: string;
    subjectId?: string;
    date?: Date;
    dateFrom?: Date;
    dateTo?: Date;
    status?: AttendanceSessionStatus;
  }, actorRole?: UserRole, actorTeacherId?: string) {
    const { skip, take, classId, teacherId, subjectId, date, dateFrom, dateTo, status } = params;

    const where: Prisma.AttendanceSessionWhereInput = {};
    if (classId) where.classId = classId;
    if (teacherId) where.teacherId = teacherId;
    if (subjectId) where.subjectId = subjectId;
    if (status) where.status = status;
    if (date) {
      where.date = date;
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }
    if (this.isTeacherRole(actorRole)) {
      if (classId) {
        await this.assertTeacherClassAccess(actorTeacherId, classId, subjectId);
        where.teacherId = actorTeacherId;
      } else {
        if (!actorTeacherId) throw new ForbiddenException('Teacher profile not found');
        where.teacherId = actorTeacherId;
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.attendanceSession.findMany({
        skip,
        take,
        where,
        orderBy: { date: 'desc' },
        include: {
          class: { include: { gradeLevel: true } },
          subject: true,
          teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
          _count: { select: { attendances: true } },
        },
      }),
      this.prisma.attendanceSession.count({ where }),
    ]);

    return { data, total };
  }

  async getAttendanceSessionById(id: string, actorRole?: UserRole, actorTeacherId?: string) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id },
      include: {
        class: { include: { gradeLevel: true, academicYear: true } },
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
        attendances: {
          include: {
            student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
            recordedBy: { select: { id: true, firstName: true, lastName: true } },
          },
          orderBy: { student: { user: { firstName: 'asc' } } },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, session.classId, session.subjectId ?? undefined);
      if (session.teacherId !== actorTeacherId) throw new ForbiddenException('You can only access your own attendance sessions');
    }
    return session;
  }

  async updateAttendanceSession(id: string, data: Prisma.AttendanceSessionUpdateInput, actorRole?: UserRole, actorTeacherId?: string) {
    const existing = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Attendance session not found');
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, existing.classId, existing.subjectId ?? undefined);
      if (existing.teacherId !== actorTeacherId || 'teacherId' in data || 'classId' in data || 'subjectId' in data) {
        throw new ForbiddenException('Teachers cannot reassign attendance sessions');
      }
    }
    if (existing.status !== AttendanceSessionStatus.OPEN || existing.isLocked) {
      throw new BadRequestException('Only open, unlocked sessions can be updated');
    }
    return this.prisma.attendanceSession.update({
      where: { id },
      data,
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  async closeAttendanceSession(id: string, actorRole?: UserRole, actorTeacherId?: string, actorUserId?: string) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (session.status === AttendanceSessionStatus.CLOSED) {
      throw new BadRequestException('Session is already closed');
    }
    if (session.status === AttendanceSessionStatus.CANCELLED) {
      throw new BadRequestException('Cannot close a cancelled session');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, session.classId, session.subjectId ?? undefined);
      if (session.teacherId !== actorTeacherId) throw new ForbiddenException('You can only close your own attendance sessions');
    }
    const classData = await this.prisma.class.findUnique({
      where: { id: session.classId },
      select: { gradeLevel: { select: { schoolId: true } } },
    });
    if (!classData) throw new NotFoundException('Class not found');
    const settings = await this.prisma.attendanceSetting.findUnique({
      where: { schoolId: classData.gradeLevel.schoolId },
    });

    return this.prisma.attendanceSession.update({
      where: { id },
      data: {
        status: AttendanceSessionStatus.CLOSED,
        ...((settings?.autoLockOnClose ?? true)
          ? { isLocked: true, lockedAt: new Date(), lockedById: actorUserId }
          : {}),
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  async cancelAttendanceSession(id: string, actorRole?: UserRole, actorTeacherId?: string) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (session.status === AttendanceSessionStatus.CLOSED) {
      throw new BadRequestException('Cannot cancel a closed session');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, session.classId, session.subjectId ?? undefined);
      if (session.teacherId !== actorTeacherId) throw new ForbiddenException('You can only cancel your own attendance sessions');
    }

    return this.prisma.attendanceSession.update({
      where: { id },
      data: { status: AttendanceSessionStatus.CANCELLED },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  async deleteAttendanceSession(id: string, actorRole?: UserRole, actorTeacherId?: string) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (session.status === AttendanceSessionStatus.CLOSED) {
      throw new BadRequestException('Cannot delete a closed session. Cancel it first.');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, session.classId, session.subjectId ?? undefined);
      if (session.teacherId !== actorTeacherId) throw new ForbiddenException('You can only delete your own attendance sessions');
    }

    return this.prisma.attendanceSession.delete({ where: { id } });
  }

  // ============================================
  // ATTENDANCE RECORDING OPERATIONS
  // ============================================

  async recordAttendance(data: RecordAttendanceInput, actorRole?: UserRole, actorTeacherId?: string) {
    // Validate student exists and is in the class
    const student = await this.prisma.student.findUnique({
      where: { id: data.studentId },
      include: { class: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    if (student.classId !== data.classId) {
      throw new BadRequestException('Student is not enrolled in this class');
    }

    // Validate class exists
    const classData = await this.prisma.class.findUnique({
      where: { id: data.classId },
      include: { gradeLevel: true },
    });
    if (!classData) {
      throw new NotFoundException('Class not found');
    }

    // Enforce teacher scope for teachers
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, data.classId, data.subjectId);
    }

    // Validate subject if provided
    if (data.subjectId) {
      const subject = await this.prisma.subject.findUnique({ where: { id: data.subjectId } });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }
      const classSubject = await this.prisma.classSubject.findUnique({
        where: { classId_subjectId: { classId: data.classId, subjectId: data.subjectId } },
      });
      if (!classSubject) {
        throw new BadRequestException('Subject not assigned to this class');
      }
      const settings = await this.prisma.attendanceSetting.findUnique({
        where: { schoolId: classData.gradeLevel.schoolId },
      });
      if (!settings?.subjectAttendanceEnabled) {
        throw new BadRequestException('Subject-based attendance is disabled for this school');
      }
    }

    // Validate session if provided
    if (data.sessionId) {
      const session = await this.prisma.attendanceSession.findUnique({ where: { id: data.sessionId } });
      if (!session) {
        throw new NotFoundException('Attendance session not found');
      }
      if (session.classId !== data.classId) {
        throw new BadRequestException('Session does not belong to this class');
      }
      if (session.subjectId !== (data.subjectId ?? null)) {
        throw new BadRequestException('Session subject does not match');
      }
      if (session.date.getTime() !== data.date.getTime()) {
        throw new BadRequestException('Attendance date does not match the session date');
      }
      if (session.status === AttendanceSessionStatus.CLOSED) {
        throw new BadRequestException('Cannot record attendance for a closed session');
      }
      if (session.status === AttendanceSessionStatus.CANCELLED) {
        throw new BadRequestException('Cannot record attendance for a cancelled session');
      }
      // Check if session is locked
      if (session.isLocked) {
        throw new BadRequestException('Cannot record attendance for a locked session. Request reopen if needed.');
      }
    }

    // Check for existing attendance record (unique constraint)
    const existing = await this.prisma.attendance.findFirst({
      where: {
        studentId: data.studentId,
        classId: data.classId,
        date: data.date,
        subjectId: data.subjectId ?? null,
      },
    });
    if (existing) {
      throw new ConflictException('Attendance record already exists for this student, class, date, and subject');
    }

    // Validate recordedBy user exists
    const recordedBy = await this.prisma.user.findUnique({ where: { id: data.recordedById } });
    if (!recordedBy) {
      throw new NotFoundException('Recorded by user not found');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const attendance = await tx.attendance.create({
          data: {
            ...data,
            subjectId: data.subjectId ?? null,
            sessionId: data.sessionId ?? null,
          },
          include: {
            student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
            class: { include: { gradeLevel: true } },
            subject: true,
            session: true,
            recordedBy: { select: { id: true, firstName: true, lastName: true } },
          },
        });
        await this.notifyParentsForAttendance(tx, data.studentId, data.classId, data.status, data.date);
        return attendance;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Attendance already exists for this student and session');
      }
      throw error;
    }
  }

  async bulkRecordAttendance(data: BulkRecordAttendanceInput, actorRole?: UserRole, actorTeacherId?: string) {
    const { classId, subjectId, sessionId, date, records, recordedById } = data;

    // Validate class
    const classData = await this.prisma.class.findUnique({
      where: { id: classId },
      include: { students: true },
    });
    if (!classData) {
      throw new NotFoundException('Class not found');
    }

    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, classId, subjectId);
    }

    // Validate subject if provided
    if (subjectId) {
      const classSubject = await this.prisma.classSubject.findUnique({
        where: { classId_subjectId: { classId, subjectId } },
      });
      if (!classSubject) {
        throw new BadRequestException('Subject not assigned to this class');
      }
      const classSchool = await this.prisma.class.findUnique({
        where: { id: classId },
        select: { gradeLevel: { select: { schoolId: true } } },
      });
      if (!classSchool) throw new NotFoundException('Class not found');
      const settings = await this.prisma.attendanceSetting.findUnique({
        where: { schoolId: classSchool.gradeLevel.schoolId },
      });
      if (!settings?.subjectAttendanceEnabled) {
        throw new BadRequestException('Subject-based attendance is disabled for this school');
      }
    }

    // Validate session if provided
    if (sessionId) {
      const session = await this.prisma.attendanceSession.findUnique({ where: { id: sessionId } });
      if (!session) {
        throw new NotFoundException('Attendance session not found');
      }
      if (session.classId !== classId || session.subjectId !== (subjectId ?? null)) {
        throw new BadRequestException('Session does not match class/subject');
      }
      if (session.date.getTime() !== date.getTime()) {
        throw new BadRequestException('Attendance date does not match the session date');
      }
      if (session.status === AttendanceSessionStatus.CLOSED) {
        throw new BadRequestException('Cannot record attendance for a closed session');
      }
      if (session.status === AttendanceSessionStatus.CANCELLED) {
        throw new BadRequestException('Cannot record attendance for a cancelled session');
      }
      // Check if session is locked
      if (session.isLocked) {
        throw new BadRequestException('Cannot record attendance for a locked session. Request reopen if needed.');
      }
    }

    // Validate recordedBy
    const recordedBy = await this.prisma.user.findUnique({ where: { id: recordedById } });
    if (!recordedBy) {
      throw new NotFoundException('Recorded by user not found');
    }

    const submittedIds = records.map(({ studentId }) => studentId);
    if (new Set(submittedIds).size !== submittedIds.length) {
      throw new ConflictException('A student can only be included once per attendance submission');
    }

    // Get all students in class for validation
    const studentIds = new Set(classData.students.map((s) => s.id));
    const invalidStudentId = submittedIds.find((studentId) => !studentIds.has(studentId));
    if (invalidStudentId) {
      throw new BadRequestException(`Student ${invalidStudentId} is not enrolled in this class`);
    }

    const existing = await this.prisma.attendance.findMany({
      where: {
        studentId: { in: submittedIds },
        classId,
        date,
        subjectId: subjectId ?? null,
      },
      select: { studentId: true },
    });
    if (existing.length) {
      throw new ConflictException('Attendance already exists for one or more students in this session');
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const results = [];
        for (const record of records) {
          const attendance = await tx.attendance.create({
            data: {
              studentId: record.studentId,
              classId,
              subjectId: subjectId ?? null,
              sessionId: sessionId ?? null,
              date,
              status: record.status,
              checkInTime: record.checkInTime,
              checkOutTime: record.checkOutTime,
              notes: record.notes,
              recordedById,
            },
            include: {
              student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
              class: { include: { gradeLevel: true } },
              subject: true,
              recordedBy: { select: { id: true, firstName: true, lastName: true } },
            },
          });
          await this.notifyParentsForAttendance(tx, record.studentId, classId, record.status, date);
          results.push(attendance);
        }
        return results;
      });
      return { recorded: created.length, errors: [], records: created };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Attendance already exists for one or more students in this session');
      }
      throw error;
    }
  }

  async getAttendances(params: {
    skip?: number;
    take?: number;
    studentId?: string;
    classId?: string;
    subjectId?: string;
    sessionId?: string;
    date?: Date;
    dateFrom?: Date;
    dateTo?: Date;
    status?: AttendanceStatus;
    actorRole?: UserRole;
    actorTeacherId?: string;
  }) {
    const { skip, take, studentId, classId, subjectId, sessionId, date, dateFrom, dateTo, status, actorRole, actorTeacherId } = params;

    const where: Prisma.AttendanceWhereInput = {};
    if (studentId) where.studentId = studentId;
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;
    if (sessionId) where.sessionId = sessionId;
    if (status) where.status = status;
    if (date) {
      where.date = date;
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    if (this.isTeacherRole(actorRole)) {
      if (!classId) throw new ForbiddenException('Select an assigned class to view attendance');
      await this.assertTeacherClassAccess(actorTeacherId, classId, subjectId);
    }

    const [data, total] = await Promise.all([
      this.prisma.attendance.findMany({
        skip,
        take,
        where,
        orderBy: { date: 'desc' },
        include: {
          student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
          class: { include: { gradeLevel: true } },
          subject: true,
          session: true,
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return { data, total };
  }

  async getAttendanceById(
    id: string,
    actorRole?: UserRole,
    actorUserId?: string,
    actorTeacherId?: string,
  ) {
    const attendance = await this.prisma.attendance.findUnique({
      where: { id },
      include: {
        student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
        class: { include: { gradeLevel: true, academicYear: true } },
        subject: true,
        session: true,
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!attendance) {
      throw new NotFoundException('Attendance record not found');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, attendance.classId, attendance.subjectId ?? undefined);
    } else if (actorRole === UserRole.STUDENT || actorRole === UserRole.PARENT) {
      if (!actorUserId) throw new ForbiddenException('User identity is required');
      await this.assertStudentReadAccess(actorUserId, actorRole, attendance.studentId);
    }
    return attendance;
  }

  async updateAttendance(id: string, _data: Prisma.AttendanceUpdateInput) {
    const existing = await this.prisma.attendance.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Attendance record not found');
    throw new BadRequestException('Attendance changes must be submitted as a correction request for approval');
  }

  async deleteAttendance(id: string) {
    const existing = await this.prisma.attendance.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      throw new NotFoundException('Attendance record not found');
    }
    throw new BadRequestException('Attendance records cannot be deleted; submit a correction request instead');
  }

  // ============================================
  // ATTENDANCE REPORTS & ANALYTICS
  // ============================================

  async getClassAttendanceReport(classId: string, params: {
    dateFrom?: Date;
    dateTo?: Date;
    subjectId?: string;
  } = {}, actorRole?: UserRole, actorTeacherId?: string) {
    const { dateFrom, dateTo, subjectId } = params;
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, classId, subjectId);
    }

    const where: Prisma.AttendanceWhereInput = { classId };
    if (subjectId) where.subjectId = subjectId;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    // Get all students in class
    const students = await this.prisma.student.findMany({
      where: { classId },
      select: {
        id: true,
        studentId: true,
        user: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { user: { firstName: 'asc' } },
    });

    // Get attendance records
    const attendances = await this.prisma.attendance.findMany({
      where,
      include: { subject: true, session: true },
      orderBy: { date: 'asc' },
    });

    // Group by student
    const report = students.map((student) => {
      const studentAttendances = attendances.filter((a: typeof attendances[0]) => a.studentId === student.id);
      const total = studentAttendances.length;
      const present = studentAttendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.PRESENT).length;
      const absent = studentAttendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.ABSENT).length;
      const late = studentAttendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.LATE).length;
      const excused = studentAttendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.EXCUSED).length;

      return {
        student: { id: student.id, studentId: student.studentId, user: student.user },
        summary: { total, present, absent, late, excused },
        attendanceRate: present + absent + late > 0 ? ((present + late) / (present + absent + late)) * 100 : 0,
        records: studentAttendances,
      };
    });

    const summary = report.reduce(
      (total, student) => ({
        total: total.total + student.summary.total,
        present: total.present + student.summary.present,
        absent: total.absent + student.summary.absent,
        late: total.late + student.summary.late,
        excused: total.excused + student.summary.excused,
      }),
      { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
    );
    const attendanceRate = summary.present + summary.absent + summary.late > 0
      ? ((summary.present + summary.late) / (summary.present + summary.absent + summary.late)) * 100
      : 0;
    return {
      classId,
      dateFrom,
      dateTo,
      subjectId,
      summary: { ...summary, attendanceRate },
      studentSummaries: report.map(({ student, summary: counts, attendanceRate: rate }) => ({
        student,
        ...counts,
        attendanceRate: rate,
      })),
      report,
    };
  }

  async getStudentAttendanceReport(studentId: string, params: {
    dateFrom?: Date;
    dateTo?: Date;
    classId?: string;
    subjectId?: string;
  } = {}, actorRole?: UserRole, actorUserId?: string, actorTeacherId?: string) {
    const { dateFrom, dateTo, classId, subjectId } = params;

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        studentId: true,
        user: { select: { id: true, firstName: true, lastName: true } },
        class: { include: { gradeLevel: true } },
        classId: true,
      },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, classId ?? student.classId ?? '', subjectId);
    } else if (actorRole === UserRole.STUDENT || actorRole === UserRole.PARENT) {
      if (!actorUserId) throw new ForbiddenException('User identity is required');
      await this.assertStudentReadAccess(actorUserId, actorRole, studentId);
    }

    const where: Prisma.AttendanceWhereInput = { studentId };
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const attendances = await this.prisma.attendance.findMany({
      where,
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        session: true,
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { date: 'desc' },
    });

    const total = attendances.length;
    const present = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.PRESENT).length;
    const absent = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.ABSENT).length;
    const late = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.LATE).length;
    const excused = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.EXCUSED).length;

    // Group by subject
    const bySubject = attendances.reduce((acc: Record<string, { total: number; present: number; absent: number; late: number; excused: number }>, a: typeof attendances[0]) => {
      const subjectName = a.subject?.name || 'General (Homeroom)';
      if (!acc[subjectName]) {
        acc[subjectName] = { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
      }
      acc[subjectName].total++;
      const statusKey = a.status.toLowerCase() as keyof typeof acc[string];
      acc[subjectName][statusKey]++;
      return acc;
    }, {} as Record<string, { total: number; present: number; absent: number; late: number; excused: number }>);

    // Group by month
    const byMonth = attendances.reduce((acc: Record<string, { total: number; present: number; absent: number; late: number; excused: number }>, a: typeof attendances[0]) => {
      const month = a.date.toISOString().substring(0, 7); // YYYY-MM
      if (!acc[month]) {
        acc[month] = { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
      }
      acc[month].total++;
      const statusKey = a.status.toLowerCase() as keyof typeof acc[string];
      acc[month][statusKey]++;
      return acc;
    }, {} as Record<string, { total: number; present: number; absent: number; late: number; excused: number }>);

    return {
      student: { id: student.id, studentId: student.studentId, user: student.user, class: student.class },
      summary: { total, present, absent, late, excused },
      attendanceRate: present + absent + late > 0 ? ((present + late) / (present + absent + late)) * 100 : 0,
      bySubject,
      byMonth,
      records: attendances,
    };
  }

  async getAttendanceStats(schoolId?: string, params: {
    dateFrom?: Date;
    dateTo?: Date;
    classId?: string;
  } = {}) {
    const { dateFrom, dateTo, classId } = params;

    // Build where clause for sessions
    const sessionWhere: Prisma.AttendanceSessionWhereInput = {};
    if (classId) sessionWhere.classId = classId;
    if (schoolId) {
      sessionWhere.class = { gradeLevel: { schoolId } };
    }
    if (dateFrom || dateTo) {
      sessionWhere.date = {};
      if (dateFrom) sessionWhere.date.gte = dateFrom;
      if (dateTo) sessionWhere.date.lte = dateTo;
    }

    // Get sessions
    const sessions = await this.prisma.attendanceSession.findMany({
      where: sessionWhere,
      include: { class: true },
    });

    // Get attendance records for those sessions
    const sessionIds = sessions.map((s) => s.id);
    const attendanceWhere: Prisma.AttendanceWhereInput = { sessionId: { in: sessionIds } };

    const attendances = await this.prisma.attendance.findMany({
      where: attendanceWhere,
    });

    const totalRecords = attendances.length;
    const present = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.PRESENT).length;
    const absent = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.ABSENT).length;
    const late = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.LATE).length;
    const excused = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.EXCUSED).length;

    // Sessions stats
    const totalSessions = sessions.length;
    const openSessions = sessions.filter((s: typeof sessions[0]) => s.status === AttendanceSessionStatus.OPEN).length;
    const closedSessions = sessions.filter((s: typeof sessions[0]) => s.status === AttendanceSessionStatus.CLOSED).length;
    const cancelledSessions = sessions.filter((s: typeof sessions[0]) => s.status === AttendanceSessionStatus.CANCELLED).length;

    // Daily stats
    const dailyStats = attendances.reduce((acc: Record<string, { total: number; present: number; absent: number; late: number; excused: number }>, a: typeof attendances[0]) => {
      const day = a.date.toISOString().split('T')[0];
      if (!acc[day]) {
        acc[day] = { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
      }
      acc[day].total++;
      const statusKey = a.status.toLowerCase() as keyof typeof acc[string];
      acc[day][statusKey]++;
      return acc;
    }, {} as Record<string, { total: number; present: number; absent: number; late: number; excused: number }>);

    return {
      overview: {
        totalRecords,
        totalSessions,
        present,
        absent,
        late,
        excused,
        attendanceRate: present + absent + late > 0
          ? ((present + late) / (present + absent + late)) * 100
          : 0,
      },
      sessions: {
        total: totalSessions,
        open: openSessions,
        closed: closedSessions,
        cancelled: cancelledSessions,
      },
      dailyStats,
    };
  }

  async getLowAttendanceAlerts(params: {
    threshold?: number; // percentage
    dateFrom?: Date;
    dateTo?: Date;
    classId?: string;
    actorRole?: UserRole;
    actorTeacherId?: string;
  } = {}) {
    const { threshold = 75, dateFrom, dateTo, classId, actorRole, actorTeacherId } = params;
    if (this.isTeacherRole(actorRole)) {
      if (!classId) throw new ForbiddenException('Select an assigned class to view attendance alerts');
      await this.assertTeacherClassAccess(actorTeacherId, classId);
    }

    const where: Prisma.StudentWhereInput = {};
    if (classId) where.classId = classId;

    const students = await this.prisma.student.findMany({
      where,
      select: {
        id: true,
        studentId: true,
        user: { select: { id: true, firstName: true, lastName: true } },
        class: { include: { gradeLevel: true } },
      },
    });

    const alerts = [];

    for (const student of students) {
      const attendanceWhere: Prisma.AttendanceWhereInput = { studentId: student.id };
      if (dateFrom || dateTo) {
        attendanceWhere.date = {};
        if (dateFrom) attendanceWhere.date.gte = dateFrom;
        if (dateTo) attendanceWhere.date.lte = dateTo;
      }

      const attendances = await this.prisma.attendance.findMany({ where: attendanceWhere });
      const total = attendances.length;
      if (total === 0) continue;

      const present = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.PRESENT).length;
      const late = attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.LATE).length;
      const attendanceCount = attendances.filter((a: typeof attendances[0]) => a.status !== AttendanceStatus.EXCUSED).length;
      const rate = attendanceCount > 0 ? ((present + late) / attendanceCount) * 100 : 0;

      if (rate < threshold) {
        alerts.push({
          student: { id: student.id, studentId: student.studentId, user: student.user, class: student.class },
          attendanceRate: rate,
          totalRecords: total,
          present: present + late,
          absent: attendances.filter((a: typeof attendances[0]) => a.status === AttendanceStatus.ABSENT).length,
        });
      }
    }

    // Sort by lowest attendance rate first
    alerts.sort((a, b) => a.attendanceRate - b.attendanceRate);

    return { threshold, alerts, count: alerts.length };
  }

  async getTodaysAttendance(classId: string, subjectId?: string, actorRole?: UserRole, actorTeacherId?: string) {
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, classId, subjectId);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const where: Prisma.AttendanceWhereInput = {
      classId,
      date: today,
    };
    if (subjectId) where.subjectId = subjectId;

    const attendances = await this.prisma.attendance.findMany({
      where,
      include: {
        student: {
          select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });

    // Get all students in class
    const students = await this.prisma.student.findMany({
      where: { classId, status: 'ACTIVE' },
      select: {
        id: true,
        studentId: true,
        user: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { user: { firstName: 'asc' } },
    });

    // Map attendance by student
    const attendanceMap = new Map(attendances.map((a: typeof attendances[0]) => [a.studentId, a]));

    return students.map((student) => ({
      student: { id: student.id, studentId: student.studentId, user: student.user },
      attendance: attendanceMap.get(student.id) || null,
    }));
  }

  // ============================================
  // HELPER METHODS FOR TEACHERS
  // ============================================

  async getMyAttendanceSessions(teacherId: string, params: {
    date?: Date;
    dateFrom?: Date;
    dateTo?: Date;
    status?: AttendanceSessionStatus;
  } = {}) {
    const { date, dateFrom, dateTo, status } = params;

    const where: Prisma.AttendanceSessionWhereInput = { teacherId };
    if (status) where.status = status;
    if (date) {
      where.date = date;
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    return this.prisma.attendanceSession.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        _count: { select: { attendances: true } },
      },
    });
  }

  async getMyTodaysSessions(teacherId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.attendanceSession.findMany({
      where: { teacherId, date: today },
      orderBy: { startTime: 'asc' },
      include: {
        class: { include: { gradeLevel: true } },
        subject: true,
        _count: { select: { attendances: true } },
      },
    });
  }

  // ============================================
  // ATTENDANCE CORRECTION OPERATIONS
  // ============================================

  async requestCorrection(data: {
    attendanceId: string;
    requestedStatus: AttendanceStatus;
    reason: string;
    requestedById: string;
  }, actorRole?: UserRole, actorTeacherId?: string) {
    // Get the attendance record
    const attendance = await this.prisma.attendance.findUnique({
      where: { id: data.attendanceId },
      include: { session: true, student: true, class: true },
    });
    if (!attendance) {
      throw new NotFoundException('Attendance record not found');
    }
    if (this.isTeacherRole(actorRole)) {
      await this.assertTeacherClassAccess(actorTeacherId, attendance.classId, attendance.subjectId ?? undefined);
    }
    if (attendance.status === data.requestedStatus) {
      throw new BadRequestException('Requested status must differ from the current attendance status');
    }

    // Check if attendance is already being corrected
    const existingCorrection = await this.prisma.attendanceCorrection.findFirst({
      where: { attendanceId: data.attendanceId, status: CorrectionStatus.PENDING },
    });
    if (existingCorrection) {
      throw new ConflictException('A correction request is already pending for this record');
    }

    // If session is closed and locked, don't allow correction without reopen
    if (attendance.sessionId) {
      const session = await this.prisma.attendanceSession.findUnique({ where: { id: attendance.sessionId } });
      if (session?.isLocked && session.status === AttendanceSessionStatus.CLOSED) {
        throw new BadRequestException('Cannot request correction for a locked session. Request session reopen first.');
      }
    }

    // Get the class with gradeLevel to get schoolId
    const classWithGrade = await this.prisma.class.findUnique({
      where: { id: attendance.classId },
      include: { gradeLevel: true },
    });
    if (!classWithGrade) {
      throw new NotFoundException('Class not found');
    }

    // Create correction request
    const correction = await this.prisma.attendanceCorrection.create({
      data: {
        attendanceId: data.attendanceId,
        sessionId: attendance.sessionId,
        studentId: attendance.studentId,
        classId: attendance.classId,
        schoolId: classWithGrade.gradeLevel.schoolId,
        previousStatus: attendance.status,
        requestedStatus: data.requestedStatus,
        reason: data.reason,
        requestedById: data.requestedById,
        status: CorrectionStatus.PENDING,
      },
      include: {
        attendance: true,
        session: true,
        student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
        class: true,
        requestedBy: { select: { id: true, firstName: true, lastName: true } },
        reviewedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return correction;
  }

  async getCorrections(params: {
    skip?: number;
    take?: number;
    status?: CorrectionStatus;
    classId?: string;
    studentId?: string;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}) {
    const { skip, take, status, classId, studentId, dateFrom, dateTo } = params;

    const where: Prisma.AttendanceCorrectionWhereInput = {};
    if (status) where.status = status;
    if (classId) where.classId = classId;
    if (studentId) where.studentId = studentId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = dateFrom;
      if (dateTo) where.createdAt.lte = dateTo;
    }

    const [data, total] = await Promise.all([
      this.prisma.attendanceCorrection.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          attendance: {
            include: {
              student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
              session: true,
            },
          },
          student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
          class: { include: { gradeLevel: true } },
          requestedBy: { select: { id: true, firstName: true, lastName: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.attendanceCorrection.count({ where }),
    ]);

    return { data, total };
  }

  async reviewCorrection(id: string, data: {
    status: CorrectionStatus;
    reviewedById: string;
    reviewNotes?: string;
  }) {
    if (data.status !== CorrectionStatus.APPROVED && data.status !== CorrectionStatus.REJECTED) {
      throw new BadRequestException('Correction status must be APPROVED or REJECTED');
    }
    const correction = await this.prisma.attendanceCorrection.findUnique({
      where: { id },
      include: { attendance: true },
    });
    if (!correction) {
      throw new NotFoundException('Correction request not found');
    }
    if (correction.status !== CorrectionStatus.PENDING) {
      throw new BadRequestException('Correction has already been reviewed');
    }
    if (correction.requestedById === data.reviewedById) {
      throw new ForbiddenException('You cannot review your own attendance correction request');
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.attendance.findUnique({
        where: { id: correction.attendanceId },
        include: { session: true },
      });
      if (!current) throw new NotFoundException('Attendance record not found');
      if (current.status !== correction.previousStatus) {
        throw new ConflictException('Attendance changed after this correction was requested');
      }
      if (
        data.status === CorrectionStatus.APPROVED &&
        current.session?.status === AttendanceSessionStatus.CLOSED &&
        current.session.isLocked
      ) {
        throw new BadRequestException('Reopen the locked session before approving this correction');
      }

      const transition = await tx.attendanceCorrection.updateMany({
        where: { id, status: CorrectionStatus.PENDING },
        data: {
          status: data.status,
          reviewedById: data.reviewedById,
          reviewedAt: new Date(),
          reviewNotes: data.reviewNotes,
        },
      });
      if (transition.count !== 1) {
        throw new ConflictException('Correction request has already been reviewed');
      }

      // Update correction
      const updatedCorrection = await tx.attendanceCorrection.findUnique({
        where: { id },
        include: {
          attendance: {
            include: {
              student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
            },
          },
          student: { select: { id: true, studentId: true, user: { select: { id: true, firstName: true, lastName: true } } } },
          class: true,
          requestedBy: { select: { id: true, firstName: true, lastName: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
      if (!updatedCorrection) throw new NotFoundException('Correction request not found');

      // If approved, update the attendance record
      if (data.status === CorrectionStatus.APPROVED) {
        await tx.attendance.update({
          where: { id: correction.attendanceId },
          data: { status: correction.requestedStatus },
        });
      }

      return updatedCorrection;
    });
  }

  // ============================================
  // SESSION LOCK/REOPEN WORKFLOW
  // ============================================

  async lockSession(id: string, lockedById: string) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (session.status !== AttendanceSessionStatus.CLOSED) {
      throw new BadRequestException('Only closed sessions can be locked');
    }
    if (session.isLocked) {
      throw new BadRequestException('Session is already locked');
    }

    return this.prisma.attendanceSession.update({
      where: { id },
      data: {
        isLocked: true,
        lockedAt: new Date(),
        lockedById,
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  async reopenSession(id: string, data: {
    reason: string;
    reopenedById: string;
  }) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Attendance session not found');
    }
    if (session.status !== AttendanceSessionStatus.CLOSED) {
      throw new BadRequestException('Only closed sessions can be reopened');
    }
    if (!session.isLocked) {
      throw new BadRequestException('Session is not locked');
    }

    return this.prisma.attendanceSession.update({
      where: { id },
      data: {
        isLocked: false,
        reopenedAt: new Date(),
        reopenedById: data.reopenedById,
        reopenReason: data.reason,
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }

  // ============================================
  // STAFF ATTENDANCE OPERATIONS
  // ============================================

  async recordStaffAttendance(data: {
    employeeId: string;
    date: Date;
    status: AttendanceStatus;
    checkIn?: Date;
    checkOut?: Date;
    notes?: string;
    recordedById?: string;
    overrideLeave?: boolean;
  }) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: data.employeeId },
      select: { id: true, schoolId: true, status: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    if (employee.status !== 'ACTIVE') throw new BadRequestException('Attendance cannot be recorded for an inactive employee');

    // Approved leave always wins unless an authorized operator explicitly overrides it.
    if (!data.overrideLeave) {
      const leave = await this.prisma.leaveRequest.findFirst({
        where: {
          employeeId: data.employeeId,
          startDate: { lte: data.date },
          endDate: { gte: data.date },
          status: 'APPROVED',
        },
      });
      if (leave) {
        throw new ConflictException('Employee has approved leave on this date. Use overrideLeave to record attendance anyway.');
      }
    }

    const existing = await this.prisma.staffAttendance.findUnique({
      where: { employeeId_date: { employeeId: data.employeeId, date: data.date } },
    });

    if (existing) {
      // Update existing record
      return this.prisma.staffAttendance.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          checkIn: data.checkIn,
          checkOut: data.checkOut,
          notes: data.notes,
          recordedById: data.recordedById,
        },
        include: {
          employee: {
            select: {
              id: true,
              employeeNumber: true,
              user: { select: { id: true, firstName: true, lastName: true } },
            },
          },
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    }

    return this.prisma.staffAttendance.create({
      data: {
        employeeId: data.employeeId,
        date: data.date,
        status: data.status,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        notes: data.notes,
        recordedById: data.recordedById,
        schoolId: employee.schoolId,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async getStaffAttendances(params: {
    skip?: number;
    take?: number;
    employeeId?: string;
    date?: Date;
    dateFrom?: Date;
    dateTo?: Date;
    status?: AttendanceStatus;
  } = {}) {
    const { skip, take, employeeId, date, dateFrom, dateTo, status } = params;

    const where: Prisma.StaffAttendanceWhereInput = {};
    if (employeeId) where.employeeId = employeeId;
    if (status) where.status = status;
    if (date) {
      where.date = date;
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const [data, total] = await Promise.all([
      this.prisma.staffAttendance.findMany({
        skip,
        take,
        where,
        orderBy: { date: 'desc' },
        include: {
          employee: {
            select: {
              id: true,
              employeeNumber: true,
              user: { select: { id: true, firstName: true, lastName: true } },
              department: { select: { id: true, name: true } },
            },
          },
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.staffAttendance.count({ where }),
    ]);

    return { data, total };
  }

  async getStaffEmployees() {
    return this.prisma.employee.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: {
        id: true,
        employeeNumber: true,
        firstName: true,
        lastName: true,
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async getStaffAttendanceById(id: string) {
    const record = await this.prisma.staffAttendance.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
            department: { select: { id: true, name: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!record) {
      throw new NotFoundException('Staff attendance record not found');
    }
    return record;
  }

  async updateStaffAttendance(id: string, data: {
    status?: AttendanceStatus;
    checkIn?: Date;
    checkOut?: Date;
    notes?: string;
  }) {
    const existing = await this.prisma.staffAttendance.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Staff attendance record not found');
    }

    return this.prisma.staffAttendance.update({
      where: { id },
      data,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async deleteStaffAttendance(id: string) {
    const existing = await this.prisma.staffAttendance.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Staff attendance record not found');
    }
    return this.prisma.staffAttendance.delete({ where: { id } });
  }

  // ============================================
  // LEAVE REQUEST OPERATIONS
  // ============================================

  async createLeaveRequest(data: {
    employeeId: string;
    type: LeaveType;
    startDate: Date;
    endDate: Date;
    reason: string;
  }) {
    // Validate employee exists
    const employee = await this.prisma.employee.findUnique({ where: { id: data.employeeId } });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }
    if (data.endDate < data.startDate) {
      throw new BadRequestException('Leave end date must be on or after the start date');
    }

    // Check for overlapping leave requests
    const overlapping = await this.prisma.leaveRequest.findFirst({
      where: {
        employeeId: data.employeeId,
        status: { in: ['PENDING', 'APPROVED'] },
        OR: [
          { startDate: { lte: data.endDate }, endDate: { gte: data.startDate } },
        ],
      },
    });
    if (overlapping) {
      throw new ConflictException('Overlapping leave request exists');
    }

    // Calculate total days
    const diffTime = data.endDate.getTime() - data.startDate.getTime();
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    return this.prisma.leaveRequest.create({
      data: {
        employeeId: data.employeeId,
        type: data.type,
        startDate: data.startDate,
        endDate: data.endDate,
        totalDays,
        reason: data.reason,
        status: 'PENDING',
        schoolId: employee.schoolId,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  async getLeaveRequests(params: {
    skip?: number;
    take?: number;
    employeeId?: string;
    status?: string;
    type?: LeaveType;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}) {
    const { skip, take, employeeId, status, type, dateFrom, dateTo } = params;

    const where: Prisma.LeaveRequestWhereInput = {};
    if (employeeId) where.employeeId = employeeId;
    if (status) where.status = status as any;
    if (type) where.type = type;
    if (dateFrom || dateTo) {
      where.startDate = {};
      if (dateFrom) where.startDate.gte = dateFrom;
      if (dateTo) where.startDate.lte = dateTo;
    }

    const [data, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        skip,
        take,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          employee: {
            select: {
              id: true,
              employeeNumber: true,
              user: { select: { id: true, firstName: true, lastName: true } },
              department: { select: { id: true, name: true } },
            },
          },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return { data, total };
  }

  async reviewLeaveRequest(id: string, data: {
    status: 'APPROVED' | 'REJECTED';
    reviewedById: string;
    rejectionReason?: string;
  }) {
    const leave = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!leave) {
      throw new NotFoundException('Leave request not found');
    }
    if (leave.status !== 'PENDING') {
      throw new BadRequestException('Leave request has already been reviewed');
    }

    return this.prisma.leaveRequest.update({
      where: { id },
      data: {
        status: data.status,
        approvedById: data.reviewedById,
        approvedAt: new Date(),
        rejectionReason: data.rejectionReason,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async getLeaveRequestById(id: string) {
    const leave = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { id: true, firstName: true, lastName: true } },
            department: { select: { id: true, name: true } },
          },
        },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!leave) {
      throw new NotFoundException('Leave request not found');
    }
    return leave;
  }

  // ============================================
  // ATTENDANCE SETTINGS
  // ============================================

  async getAttendanceSettings(schoolId: string) {
    let settings = await this.prisma.attendanceSetting.findUnique({
      where: { schoolId },
    });

    if (!settings) {
      // Create default settings
      settings = await this.prisma.attendanceSetting.create({
        data: {
          schoolId,
          subjectAttendanceEnabled: false,
          notifyParentOnAbsence: true,
          notifyParentOnLate: false,
          lowAttendanceThreshold: 75,
          autoLockOnClose: true,
        },
      });
    }

    return settings;
  }

  async updateAttendanceSettings(schoolId: string, data: {
    subjectAttendanceEnabled?: boolean;
    notifyParentOnAbsence?: boolean;
    notifyParentOnLate?: boolean;
    lowAttendanceThreshold?: number;
    autoLockOnClose?: boolean;
  }) {
    return this.prisma.attendanceSetting.upsert({
      where: { schoolId },
      create: {
        schoolId,
        ...data,
      },
      update: data,
    });
  }
}