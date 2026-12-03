import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, ExaminationStatus, ExaminationType, ExamScheduleStatus, MarkEntryStatus, MarkStatus, UserRole } from '@prisma/client';

@Injectable()
export class ExaminationService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // HELPER METHODS
  // ============================================

  /**
   * Validate that a teacher is assigned to teach a subject in a class
   */
  private async validateTeacherScope(userId: string, classSubjectId: string): Promise<string> {
    const teacher = await this.prisma.teacher.findUnique({ where: { userId }, select: { id: true } });
    if (!teacher) throw new ForbiddenException('Teacher account is not linked to an active teacher record');
    const classSubject = await this.prisma.classSubject.findUnique({
      where: { id: classSubjectId },
      include: { teacher: true },
    });

    if (!classSubject) {
      throw new NotFoundException('Class subject not found');
    }

    if (classSubject.teacherId !== teacher.id) {
      throw new ForbiddenException('You are not assigned to teach this subject in this class');
    }
    return teacher.id;
  }

  /**
   * Validate maximum mark and weight
   */
  private validateMaxMarkAndWeight(maxMark: number, weight?: number): void {
    if (maxMark <= 0) {
      throw new BadRequestException('Maximum mark must be greater than zero');
    }
    if (maxMark > 1000) {
      throw new BadRequestException('Maximum mark cannot exceed 1000');
    }
    if (weight !== undefined && (weight < 0 || weight > 100)) {
      throw new BadRequestException('Weight must be between 0 and 100');
    }
  }

  /**
   * Validate that marks don't exceed maximum mark
   */
  private validateScore(score: number, maxMark: number): void {
    if (score < 0) {
      throw new BadRequestException('Score cannot be negative');
    }
    if (score > maxMark) {
      throw new BadRequestException(`Score (${score}) cannot exceed maximum mark (${maxMark})`);
    }
  }

  private async getOrCreateScheduleAssessment(schedule: any, examination: any): Promise<string> {
    const name = `[EXAM SCHEDULE] ${schedule.id}`;
    const existing = await this.prisma.assessment.findFirst({
      where: { name, classSubjectId: schedule.classSubjectId },
      select: { id: true },
    });
    if (existing) return existing.id;

    let type = await this.prisma.assessmentType.findFirst({ where: { name: 'Examination' } });
    if (!type) {
      type = await this.prisma.assessmentType.create({
        data: { name: 'Examination', weight: 100, description: 'Scheduled examination assessment' },
      });
    }

    const gradingPolicyVersion = await this.prisma.gradingPolicyVersion.findFirst({
      where: { academicYearId: examination.academicYearId, gradeLevelId: schedule.classSubject.class.gradeLevelId },
      orderBy: { version: 'desc' },
    }) ?? await this.prisma.gradingPolicyVersion.findFirst({
      where: { academicYearId: examination.academicYearId, gradeLevelId: null },
      orderBy: { version: 'desc' },
    });
    if (!gradingPolicyVersion) throw new BadRequestException('A grading policy must be configured before recording examination marks');
    const weights = typeof gradingPolicyVersion.assessmentWeights === 'object' && gradingPolicyVersion.assessmentWeights !== null && !Array.isArray(gradingPolicyVersion.assessmentWeights)
      ? gradingPolicyVersion.assessmentWeights as Prisma.JsonObject
      : {};
    const configuredWeight = weights[examination.type.toLowerCase()];
    if (typeof configuredWeight !== 'number') {
      throw new BadRequestException(`The grading policy has no weight configured for ${examination.type.toLowerCase()}`);
    }
    if (schedule.weight !== null && schedule.weight !== undefined && schedule.weight !== configuredWeight) {
      throw new BadRequestException('Exam schedule weight must match the selected grading policy version');
    }

    const assessment = await this.prisma.assessment.create({
      data: {
        name,
        typeId: type.id,
        classSubjectId: schedule.classSubjectId,
        subjectId: schedule.subjectId,
        date: schedule.date,
        maxScore: schedule.maxMark,
        weight: configuredWeight,
        gradingPolicyVersionId: gradingPolicyVersion.id,
        createdById: examination.createdById,
        description: `Assessment record for examination ${examination.code}`,
      },
      select: { id: true },
    });
    return assessment.id;
  }

  /**
   * Check if examination allows mark entry
   */
  private async canEnterMarks(examinationId: string): Promise<{ examination: any; schedules: any[] }> {
    const examination = await this.prisma.examination.findUnique({
      where: { id: examinationId },
      include: {
        schedules: {
          include: {
            classSubject: {
              include: {
                class: true,
                subject: true,
                teacher: true,
              },
            },
          },
        },
      },
    });

    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    // Only allow mark entry for SCHEDULED and IN_PROGRESS examinations
    if (examination.status !== ExaminationStatus.SCHEDULED && examination.status !== ExaminationStatus.IN_PROGRESS) {
      throw new BadRequestException('Mark entry is only allowed for SCHEDULED or IN_PROGRESS examinations');
    }

    return { examination, schedules: examination.schedules };
  }

  // ============================================
  // EXAMINATION CRUD
  // ============================================

  async createExamination(data: {
    name: string;
    code: string;
    type: ExaminationType;
    academicYearId: string;
    semesterId: string;
    gradeLevelId?: string;
    streamId?: string;
    startDate: Date;
    endDate: Date;
    description?: string;
    instructions?: string;
    createdById: string;
  }) {
    // Verify academic year and semester exist
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: data.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    const semester = await this.prisma.semester.findUnique({
      where: { id: data.semesterId },
    });
    if (!semester) {
      throw new NotFoundException('Semester not found');
    }

    // Verify grade level if provided
    if (data.gradeLevelId) {
      const gradeLevel = await this.prisma.gradeLevel.findUnique({
        where: { id: data.gradeLevelId },
      });
      if (!gradeLevel) {
        throw new NotFoundException('Grade level not found');
      }
    }

    // Verify stream if provided
    if (data.streamId) {
      const stream = await this.prisma.stream.findUnique({
        where: { id: data.streamId },
      });
      if (!stream) {
        throw new NotFoundException('Stream not found');
      }
    }

    // Check for duplicate code within academic year and semester
    const existing = await this.prisma.examination.findUnique({
      where: {
        academicYearId_semesterId_code: {
          academicYearId: data.academicYearId,
          semesterId: data.semesterId,
          code: data.code,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Examination with this code already exists for this academic year and semester');
    }

    return this.prisma.examination.create({
      data: {
        ...data,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        status: ExaminationStatus.DRAFT,
      },
      include: {
        academicYear: true,
        semester: true,
        gradeLevel: true,
        stream: true,
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async getExaminations(params: {
    skip?: number;
    take?: number;
    academicYearId?: string;
    semesterId?: string;
    gradeLevelId?: string;
    streamId?: string;
    status?: ExaminationStatus;
    type?: ExaminationType;
  }) {
    const where: Prisma.ExaminationWhereInput = {};

    if (params.academicYearId) where.academicYearId = params.academicYearId;
    if (params.semesterId) where.semesterId = params.semesterId;
    if (params.gradeLevelId) where.gradeLevelId = params.gradeLevelId;
    if (params.streamId) where.streamId = params.streamId;
    if (params.status) where.status = params.status;
    if (params.type) where.type = params.type;

    const [examinations, total] = await Promise.all([
      this.prisma.examination.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 10,
        orderBy: { createdAt: 'desc' },
        include: {
          academicYear: { select: { id: true, name: true } },
          semester: { select: { id: true, name: true } },
          gradeLevel: { select: { id: true, name: true } },
          stream: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { schedules: true, attendances: true } },
        },
      }),
      this.prisma.examination.count({ where }),
    ]);

    return { data: examinations, total, page: Math.floor((params.skip ?? 0) / (params.take ?? 10)) + 1, limit: params.take ?? 10 };
  }

  async getExaminationById(id: string) {
    const examination = await this.prisma.examination.findUnique({
      where: { id },
      include: {
        academicYear: true,
        semester: true,
        gradeLevel: true,
        stream: true,
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
        schedules: {
          include: {
            classSubject: {
              include: {
                class: { select: { id: true, name: true } },
                subject: { select: { id: true, name: true, code: true } },
                teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
              },
            },
            subject: { select: { id: true, name: true, code: true } },
            invigilator: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
            _count: { select: { attendances: true } },
          },
        },
        _count: { select: { schedules: true, attendances: true, markHistories: true } },
      },
    });

    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    return examination;
  }

  async updateExamination(id: string, data: Prisma.ExaminationUpdateInput) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    // Prevent modification of non-DRAFT examinations
    if (examination.status !== ExaminationStatus.DRAFT && examination.status !== ExaminationStatus.SCHEDULED) {
      throw new ForbiddenException('Cannot modify examination that is not in DRAFT or SCHEDULED status');
    }

    return this.prisma.examination.update({
      where: { id },
      data,
      include: {
        academicYear: { select: { id: true, name: true } },
        semester: { select: { id: true, name: true } },
        gradeLevel: { select: { id: true, name: true } },
        stream: { select: { id: true, name: true } },
      },
    });
  }

  async deleteExamination(id: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    // Only allow deletion of DRAFT examinations
    if (examination.status !== ExaminationStatus.DRAFT) {
      throw new ForbiddenException('Can only delete examinations in DRAFT status');
    }

    return this.prisma.examination.delete({ where: { id } });
  }

  // ============================================
  // EXAMINATION STATUS TRANSITIONS
  // ============================================

  async scheduleExamination(id: string, userId: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status !== ExaminationStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT examinations can be scheduled');
    }

    // Verify there are schedules
    const scheduleCount = await this.prisma.examSchedule.count({
      where: { examinationId: id },
    });
    if (scheduleCount === 0) {
      throw new BadRequestException('Cannot schedule examination without schedules');
    }

    return this.prisma.examination.update({
      where: { id },
      data: {
        status: ExaminationStatus.SCHEDULED,
        approvedById: userId,
        approvedAt: new Date(),
      },
    });
  }

  async startExamination(id: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status !== ExaminationStatus.SCHEDULED) {
      throw new BadRequestException('Only SCHEDULED examinations can be started');
    }

    // Check if current date is within examination period
    const now = new Date();
    if (now < examination.startDate || now > examination.endDate) {
      throw new BadRequestException('Current date is not within the examination period');
    }

    return this.prisma.examination.update({
      where: { id },
      data: { status: ExaminationStatus.IN_PROGRESS },
    });
  }

  async completeExamination(id: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status !== ExaminationStatus.IN_PROGRESS) {
      throw new BadRequestException('Only IN_PROGRESS examinations can be completed');
    }

    return this.prisma.examination.update({
      where: { id },
      data: { status: ExaminationStatus.COMPLETED },
    });
  }

  async cancelExamination(id: string, reason?: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status === ExaminationStatus.COMPLETED || examination.status === ExaminationStatus.ARCHIVED) {
      throw new BadRequestException('Cannot cancel completed or archived examination');
    }

    return this.prisma.examination.update({
      where: { id },
      data: {
        status: ExaminationStatus.CANCELLED,
        description: reason ? `${examination.description || ''}\n\nCancellation reason: ${reason}` : examination.description,
      },
    });
  }

  async archiveExamination(id: string) {
    const examination = await this.prisma.examination.findUnique({ where: { id } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status !== ExaminationStatus.COMPLETED && examination.status !== ExaminationStatus.CANCELLED) {
      throw new BadRequestException('Only COMPLETED or CANCELLED examinations can be archived');
    }

    return this.prisma.examination.update({
      where: { id },
      data: { status: ExaminationStatus.ARCHIVED },
    });
  }

  // ============================================
  // EXAM SCHEDULE CRUD
  // ============================================

  async createExamSchedule(data: {
    examinationId: string;
    classSubjectId: string;
    subjectId: string;
    date: Date;
    startTime: Date;
    endTime: Date;
    room?: string;
    invigilatorId?: string;
    maxMark: number;
    weight?: number;
    instructions?: string;
  }) {
    // Verify examination exists and is in DRAFT or SCHEDULED status
    const examination = await this.prisma.examination.findUnique({
      where: { id: data.examinationId },
    });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }
    if (examination.status !== ExaminationStatus.DRAFT && examination.status !== ExaminationStatus.SCHEDULED) {
      throw new ForbiddenException('Cannot add schedules to examination that is not in DRAFT or SCHEDULED status');
    }

    // Verify class subject exists
    const classSubject = await this.prisma.classSubject.findUnique({
      where: { id: data.classSubjectId },
      include: { class: true, subject: true },
    });
    if (!classSubject) {
      throw new NotFoundException('Class subject not found');
    }

    // Verify subject matches class subject
    if (classSubject.subjectId !== data.subjectId) {
      throw new BadRequestException('Subject does not match the class subject');
    }

    // Verify invigilator if provided
    if (data.invigilatorId) {
      const invigilator = await this.prisma.teacher.findUnique({
        where: { id: data.invigilatorId },
      });
      if (!invigilator) {
        throw new NotFoundException('Invigilator not found');
      }
    }

    // Check for scheduling conflicts
    const conflict = await this.prisma.examSchedule.findFirst({
      where: {
        examinationId: data.examinationId,
        classSubjectId: data.classSubjectId,
        date: new Date(data.date),
        startTime: new Date(data.startTime),
      },
    });
    if (conflict) {
      throw new ConflictException('Schedule conflict: another exam scheduled for this class subject at the same time');
    }

    return this.prisma.examSchedule.create({
      data: {
        ...data,
        date: new Date(data.date),
        startTime: new Date(data.startTime),
        endTime: new Date(data.endTime),
        status: ExamScheduleStatus.DRAFT,
      },
      include: {
        examination: { select: { id: true, name: true, code: true } },
        classSubject: {
          include: {
            class: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
            teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
          },
        },
        subject: { select: { id: true, name: true, code: true } },
        invigilator: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
      },
    });
  }

  async getExamSchedules(params: {
    skip?: number;
    take?: number;
    examinationId?: string;
    classSubjectId?: string;
    subjectId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    status?: ExamScheduleStatus;
  }) {
    const where: Prisma.ExamScheduleWhereInput = {};

    if (params.examinationId) where.examinationId = params.examinationId;
    if (params.classSubjectId) where.classSubjectId = params.classSubjectId;
    if (params.subjectId) where.subjectId = params.subjectId;
    if (params.dateFrom || params.dateTo) {
      where.date = {};
      if (params.dateFrom) where.date.gte = new Date(params.dateFrom);
      if (params.dateTo) where.date.lte = new Date(params.dateTo);
    }
    if (params.status) where.status = params.status;

    const [schedules, total] = await Promise.all([
      this.prisma.examSchedule.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 10,
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        include: {
          examination: { select: { id: true, name: true, code: true } },
          classSubject: {
            include: {
              class: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true, code: true } },
              teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
            },
          },
          subject: { select: { id: true, name: true, code: true } },
          invigilator: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
          _count: { select: { attendances: true } },
        },
      }),
      this.prisma.examSchedule.count({ where }),
    ]);

    return { data: schedules, total, page: Math.floor((params.skip ?? 0) / (params.take ?? 10)) + 1, limit: params.take ?? 10 };
  }

  async getExamScheduleById(id: string) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id },
      include: {
        examination: true,
        classSubject: {
          include: {
            class: true,
            subject: true,
            teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
          },
        },
        subject: true,
        invigilator: { include: { user: { select: { firstName: true, lastName: true } } } },
        attendances: {
          include: {
            student: {
              select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } },
            },
            class: { select: { id: true, name: true } },
            recordedBy: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    return schedule;
  }

  async updateExamSchedule(id: string, data: Prisma.ExamScheduleUpdateInput) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id },
      include: { examination: true },
    });
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    if (schedule.examination.status !== ExaminationStatus.DRAFT && schedule.examination.status !== ExaminationStatus.SCHEDULED) {
      throw new ForbiddenException('Cannot modify schedule of examination that is not in DRAFT or SCHEDULED status');
    }

    return this.prisma.examSchedule.update({
      where: { id },
      data,
      include: {
        examination: { select: { id: true, name: true, code: true } },
        classSubject: {
          include: {
            class: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
            teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
          },
        },
        subject: { select: { id: true, name: true, code: true } },
        invigilator: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
      },
    });
  }

  async publishExamSchedule(id: string) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id },
      include: { examination: true },
    });
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    if (schedule.status !== ExamScheduleStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT schedules can be published');
    }

    return this.prisma.examSchedule.update({
      where: { id },
      data: { status: ExamScheduleStatus.PUBLISHED },
    });
  }

  async deleteExamSchedule(id: string) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id },
      include: { examination: true },
    });
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    if (schedule.examination.status !== ExaminationStatus.DRAFT) {
      throw new ForbiddenException('Cannot delete schedule of examination that is not in DRAFT status');
    }

    return this.prisma.examSchedule.delete({ where: { id } });
  }

  // ============================================
  // EXAM ATTENDANCE
  // ============================================

  async recordExamAttendance(data: {
    examinationId: string;
    scheduleId: string;
    studentId: string;
    classId: string;
    status: MarkEntryStatus;
    checkInTime?: Date;
    checkOutTime?: Date;
    recordedById: string;
  }) {
    // Verify examination exists
    const examination = await this.prisma.examination.findUnique({
      where: { id: data.examinationId },
    });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    // Verify schedule exists and belongs to examination
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: data.scheduleId },
      include: { classSubject: true },
    });
    if (!schedule || schedule.examinationId !== data.examinationId) {
      throw new NotFoundException('Exam schedule not found or does not belong to this examination');
    }

    // Verify student exists
    const student = await this.prisma.student.findUnique({
      where: { id: data.studentId },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Verify class exists
    const classEntity = await this.prisma.class.findUnique({
      where: { id: data.classId },
    });
    if (!classEntity) {
      throw new NotFoundException('Class not found');
    }

    // Check if student is enrolled in this class
    if (student.classId !== data.classId) {
      throw new BadRequestException('Student is not enrolled in this class');
    }

    // Check if schedule subject is taught in this class
    if (schedule.classSubject.classId !== data.classId) {
      throw new BadRequestException('Exam schedule subject is not for this class');
    }

    // Check if attendance already recorded
    const existing = await this.prisma.examAttendance.findUnique({
      where: {
        scheduleId_studentId: {
          scheduleId: data.scheduleId,
          studentId: data.studentId,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Attendance already recorded for this student in this exam');
    }

    return this.prisma.examAttendance.create({
      data: {
        ...data,
        checkInTime: data.checkInTime ? new Date(data.checkInTime) : undefined,
        checkOutTime: data.checkOutTime ? new Date(data.checkOutTime) : undefined,
      },
      include: {
        examination: { select: { id: true, name: true, code: true } },
        schedule: {
          include: {
            classSubject: {
              include: {
                class: { select: { id: true, name: true } },
                subject: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
        student: {
          select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } },
        },
        class: { select: { id: true, name: true } },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async bulkRecordExamAttendance(data: {
    examinationId: string;
    scheduleId: string;
    attendances: Array<{
      studentId: string;
      classId: string;
      status: MarkEntryStatus;
      checkInTime?: Date;
      checkOutTime?: Date;
    }>;
    recordedById: string;
  }) {
    // Verify examination and schedule
    const examination = await this.prisma.examination.findUnique({
      where: { id: data.examinationId },
    });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: data.scheduleId },
      include: { classSubject: true },
    });
    if (!schedule || schedule.examinationId !== data.examinationId) {
      throw new NotFoundException('Exam schedule not found or does not belong to this examination');
    }

    // Verify all students and classes
    const studentIds = data.attendances.map((a) => a.studentId);
    const classIds = data.attendances.map((a) => a.classId);

    const students = await this.prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, classId: true },
    });

    if (students.length !== studentIds.length) {
      throw new NotFoundException('One or more students not found');
    }

    // Verify each student is in the correct class
    for (let i = 0; i < data.attendances.length; i++) {
      const attendance = data.attendances[i];
      const student = students.find((s) => s.id === attendance.studentId);
      if (!student || student.classId !== attendance.classId) {
        throw new BadRequestException(`Student ${attendance.studentId} is not enrolled in class ${attendance.classId}`);
      }
      // Verify class matches schedule class
      if (attendance.classId !== schedule.classSubject.classId) {
        throw new BadRequestException(`Exam schedule is for class ${schedule.classSubject.classId}, not ${attendance.classId}`);
      }
    }

    // Check for existing attendances
    const existingAttendances = await this.prisma.examAttendance.findMany({
      where: {
        scheduleId: data.scheduleId,
        studentId: { in: studentIds },
      },
      select: { studentId: true },
    });

    if (existingAttendances.length > 0) {
      throw new ConflictException(`Attendance already recorded for students: ${existingAttendances.map((a) => a.studentId).join(', ')}`);
    }

    // Bulk create
    const created = await this.prisma.examAttendance.createMany({
      data: data.attendances.map((a) => ({
        examinationId: data.examinationId,
        scheduleId: data.scheduleId,
        studentId: a.studentId,
        classId: a.classId,
        status: a.status,
        checkInTime: a.checkInTime ? new Date(a.checkInTime) : null,
        checkOutTime: a.checkOutTime ? new Date(a.checkOutTime) : null,
        recordedById: data.recordedById,
      })),
    });

    return { count: created.count };
  }

  async getExamAttendances(params: {
    skip?: number;
    take?: number;
    examinationId?: string;
    scheduleId?: string;
    studentId?: string;
    classId?: string;
    status?: MarkEntryStatus;
  }) {
    const where: Prisma.ExamAttendanceWhereInput = {};

    if (params.examinationId) where.examinationId = params.examinationId;
    if (params.scheduleId) where.scheduleId = params.scheduleId;
    if (params.studentId) where.studentId = params.studentId;
    if (params.classId) where.classId = params.classId;
    if (params.status) where.status = params.status;

    const [attendances, total] = await Promise.all([
      this.prisma.examAttendance.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 10,
        orderBy: { createdAt: 'desc' },
        include: {
          examination: { select: { id: true, name: true, code: true } },
          schedule: {
            include: {
              classSubject: {
                include: {
                  class: { select: { id: true, name: true } },
                  subject: { select: { id: true, name: true, code: true } },
                },
              },
            },
          },
          student: {
            select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } },
          },
          class: { select: { id: true, name: true } },
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.examAttendance.count({ where }),
    ]);

    return { data: attendances, total, page: Math.floor((params.skip ?? 0) / (params.take ?? 10)) + 1, limit: params.take ?? 10 };
  }

  // ============================================
  // MARK HISTORY
  // ============================================

  async recordMarkChange(data: {
    examinationId: string;
    studentId: string;
    scheduleId: string;
    previousScore?: number;
    previousStatus?: string;
    newScore?: number;
    newStatus?: string;
    changedById: string;
    reason?: string;
  }) {
    return this.prisma.markHistory.create({
      data,
      include: {
        examination: { select: { id: true, name: true, code: true } },
        student: { select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } } },
        schedule: {
          include: {
            classSubject: {
              include: {
                class: { select: { id: true, name: true } },
                subject: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
        changedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async getMarkHistories(params: {
    skip?: number;
    take?: number;
    examinationId?: string;
    studentId?: string;
    scheduleId?: string;
    changedById?: string;
  }) {
    const where: Prisma.MarkHistoryWhereInput = {};

    if (params.examinationId) where.examinationId = params.examinationId;
    if (params.studentId) where.studentId = params.studentId;
    if (params.scheduleId) where.scheduleId = params.scheduleId;
    if (params.changedById) where.changedById = params.changedById;

    const [histories, total] = await Promise.all([
      this.prisma.markHistory.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 10,
        orderBy: { createdAt: 'desc' },
        include: {
          examination: { select: { id: true, name: true, code: true } },
          student: { select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } } },
          schedule: {
            include: {
              classSubject: {
                include: {
                  class: { select: { id: true, name: true } },
                  subject: { select: { id: true, name: true, code: true } },
                },
              },
            },
          },
          changedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.markHistory.count({ where }),
    ]);

    return { data: histories, total, page: Math.floor((params.skip ?? 0) / (params.take ?? 10)) + 1, limit: params.take ?? 10 };
  }

  // ============================================
  // STATISTICS AND REPORTS
  // ============================================

  async getExaminationStatistics(examinationId: string) {
    const examination = await this.prisma.examination.findUnique({
      where: { id: examinationId },
      include: {
        schedules: {
          include: {
            _count: { select: { attendances: true } },
          },
        },
      },
    });

    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    const totalStudents = await this.prisma.student.count({
      where: {
        class: {
          gradeLevelId: examination.gradeLevelId ?? undefined,
        },
        status: 'ACTIVE',
      },
    });

    const totalSchedules = examination.schedules.length;
    const totalAttendances = examination.schedules.reduce((sum, s) => sum + s._count.attendances, 0);
    const presentCount = await this.prisma.examAttendance.count({
      where: { examinationId, status: MarkEntryStatus.PRESENT },
    });
    const absentCount = await this.prisma.examAttendance.count({
      where: { examinationId, status: MarkEntryStatus.ABSENT },
    });
    const exemptCount = await this.prisma.examAttendance.count({
      where: { examinationId, status: MarkEntryStatus.EXEMPT },
    });
    const incompleteCount = await this.prisma.examAttendance.count({
      where: { examinationId, status: MarkEntryStatus.INCOMPLETE },
    });

    return {
      examination: { id: examination.id, name: examination.name, code: examination.code, status: examination.status },
      totalStudents,
      totalSchedules,
      totalAttendances,
      attendanceBreakdown: { present: presentCount, absent: absentCount, exempt: exemptCount, incomplete: incompleteCount },
      attendanceRate: totalStudents > 0 ? ((presentCount + exemptCount) / totalStudents) * 100 : 0,
    };
  }

  async getExamScheduleStatistics(scheduleId: string) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: scheduleId },
      include: { classSubject: true },
    });

    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    const attendances = await this.prisma.examAttendance.groupBy({
      by: ['status'],
      where: { scheduleId },
      _count: { status: true },
    });

    const totalStudents = await this.prisma.student.count({
      where: {
        classId: schedule.classSubject.classId,
        status: 'ACTIVE',
      },
    });

    const breakdown = attendances.reduce((acc, a) => {
      acc[a.status] = a._count.status;
      return acc;
    }, {} as Record<MarkEntryStatus, number>);

    return {
      schedule: { id: schedule.id, maxMark: schedule.maxMark, weight: schedule.weight },
      totalStudents,
      attended: breakdown[MarkEntryStatus.PRESENT] || 0,
      absent: breakdown[MarkEntryStatus.ABSENT] || 0,
      exempt: breakdown[MarkEntryStatus.EXEMPT] || 0,
      incomplete: breakdown[MarkEntryStatus.INCOMPLETE] || 0,
      attendanceRate: totalStudents > 0 ? ((breakdown[MarkEntryStatus.PRESENT] || 0) + (breakdown[MarkEntryStatus.EXEMPT] || 0)) / totalStudents * 100 : 0,
    };
  }

  // ============================================
  // MARK ENTRY WORKFLOW
  // ============================================

  /**
   * Enter or update marks for a student in an exam schedule
   */
  async enterMark(data: {
    examinationId: string;
    scheduleId: string;
    studentId: string;
    score?: number;
    status: MarkEntryStatus;
    teacherId: string;
    feedback?: string;
    isDraft?: boolean;
  }) {
    // Verify examination and schedule
    const { examination, schedules } = await this.canEnterMarks(data.examinationId);
    const schedule = schedules.find((s) => s.id === data.scheduleId);
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    // Validate teacher scope - teacher must be assigned to this class subject
    const teacherId = await this.validateTeacherScope(data.teacherId, schedule.classSubjectId);


    // Verify student exists and is enrolled in the class
    const student = await this.prisma.student.findUnique({
      where: { id: data.studentId },
      select: { id: true, classId: true, status: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    if (student.classId !== schedule.classSubject.classId) {
      throw new BadRequestException('Student is not enrolled in this class');
    }

    // Verify attendance exists for this student in this schedule
    const attendance = await this.prisma.examAttendance.findUnique({
      where: { scheduleId_studentId: { scheduleId: data.scheduleId, studentId: data.studentId } },
    });
    if (!attendance) {
      throw new BadRequestException('Student attendance must be recorded before entering marks');
    }
    if (attendance.status !== data.status) throw new BadRequestException('Mark status must match recorded examination attendance');

    // Check if student was absent or exempt
    if (attendance.status !== MarkEntryStatus.PRESENT) {
      return { recorded: false, status: attendance.status, message: 'No numeric mark was recorded for this attendance status' };
    }
    if (typeof data.score !== 'number') throw new BadRequestException('A numeric score is required for a present student');
    this.validateScore(data.score, schedule.maxMark);

    const assessmentId = await this.getOrCreateScheduleAssessment(schedule, examination);
    const existingMark = await this.prisma.grade.findUnique({
      where: { studentId_assessmentId: { studentId: data.studentId, assessmentId } },
    });
    if (existingMark && existingMark.markStatus !== MarkStatus.DRAFT && existingMark.markStatus !== MarkStatus.RETURNED) {
      throw new ConflictException('Submitted marks cannot be changed until they are returned for correction');
    }

    const nextStatus = data.isDraft === false ? MarkStatus.SUBMITTED : MarkStatus.DRAFT;
    const markEntry = existingMark
      ? await this.prisma.grade.update({
          where: { id: existingMark.id },
          data: { score: data.score, gradedById: teacherId, gradedAt: new Date(), feedback: data.feedback, markStatus: nextStatus, isPublished: false },
        })
      : await this.prisma.grade.create({
          data: { studentId: data.studentId, assessmentId, classSubjectId: schedule.classSubjectId, score: data.score, gradedById: teacherId, gradedAt: new Date(), feedback: data.feedback, markStatus: nextStatus, isPublished: false },
        });

    // Record mark history
    await this.recordMarkChange({
      examinationId: data.examinationId,
      studentId: data.studentId,
      scheduleId: data.scheduleId,
      previousScore: existingMark?.score,
      previousStatus: existingMark?.markStatus,
      newScore: data.score,
      newStatus: nextStatus,
      changedById: data.teacherId,
      reason: existingMark ? 'Mark draft updated' : 'Mark draft entered',
    });

    return markEntry;
  }

  /**
   * Bulk enter marks for multiple students in an exam schedule
   */
  async bulkEnterMarks(data: {
    examinationId: string;
    scheduleId: string;
    marks: Array<{
      studentId: string;
      score?: number;
      status: MarkEntryStatus;
      feedback?: string;
      isDraft?: boolean;
    }>;
    teacherId: string;
  }) {
    const { examination, schedules } = await this.canEnterMarks(data.examinationId);
    const schedule = schedules.find((s) => s.id === data.scheduleId);
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    const teacherId = await this.validateTeacherScope(data.teacherId, schedule.classSubjectId);
    if (new Set(data.marks.map((mark) => mark.studentId)).size !== data.marks.length) {
      throw new BadRequestException('A student can appear only once in a bulk mark submission');
    }
    const assessmentId = await this.getOrCreateScheduleAssessment(schedule, examination);
    const prepared: Array<{
      mark: (typeof data.marks)[number];
      existing: { id: string; score: number; markStatus: MarkStatus } | null;
    }> = [];
    for (const mark of data.marks) {
      const student = await this.prisma.student.findUnique({ where: { id: mark.studentId }, select: { id: true, classId: true } });
      if (!student || student.classId !== schedule.classSubject.classId) {
        throw new BadRequestException(`Student ${mark.studentId} is not enrolled in this class`);
      }
      const attendance = await this.prisma.examAttendance.findUnique({ where: { scheduleId_studentId: { scheduleId: data.scheduleId, studentId: mark.studentId } } });
      if (!attendance || attendance.status !== mark.status) {
        throw new BadRequestException(`Valid matching examination attendance is required for student ${mark.studentId}`);
      }
      if (mark.status === MarkEntryStatus.PRESENT) {
        if (typeof mark.score !== 'number') throw new BadRequestException(`A numeric score is required for student ${mark.studentId}`);
        this.validateScore(mark.score, schedule.maxMark);
      }
      const existing = await this.prisma.grade.findUnique({ where: { studentId_assessmentId: { studentId: mark.studentId, assessmentId } } });
      if (existing && existing.markStatus !== MarkStatus.DRAFT && existing.markStatus !== MarkStatus.RETURNED) {
        throw new ConflictException(`Submitted mark for student ${mark.studentId} cannot be changed`);
      }
      prepared.push({ mark, existing });
    }
    const results = await this.prisma.$transaction(async (tx) => {
      const saved = [];
      for (const { mark, existing } of prepared) {
        if (mark.status !== MarkEntryStatus.PRESENT) {
          if (existing) throw new BadRequestException('An existing mark must be returned before attendance exception status is applied');
          continue;
        }
        const markStatus = mark.isDraft === false ? MarkStatus.SUBMITTED : MarkStatus.DRAFT;
        const score = mark.score as number;
        const grade = existing
          ? await tx.grade.update({ where: { id: existing.id }, data: { score, gradedById: teacherId, gradedAt: new Date(), feedback: mark.feedback, markStatus, isPublished: false } })
          : await tx.grade.create({ data: { studentId: mark.studentId, assessmentId, classSubjectId: schedule.classSubjectId, score, gradedById: teacherId, gradedAt: new Date(), feedback: mark.feedback, markStatus, isPublished: false } });
        await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: mark.studentId, scheduleId: data.scheduleId, previousScore: existing?.score, previousStatus: existing?.markStatus, newScore: score, newStatus: markStatus, changedById: data.teacherId, reason: existing ? 'Bulk mark updated' : 'Bulk mark entered' } });
        saved.push(grade);
      }
      return saved;
    });

    return { count: results.length };
  }

  /**
   * Get marks for an exam schedule
   */
  async getExamMarks(params: {
    examinationId: string;
    scheduleId: string;
    skip?: number;
    take?: number;
    studentId?: string;
    status?: MarkStatus;
    requesterId?: string;
    requesterRole?: UserRole;
  }) {
    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: params.scheduleId },
      include: { examination: true, classSubject: true },
    });
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    if (schedule.examinationId !== params.examinationId) {
      throw new BadRequestException('Schedule does not belong to this examination');
    }
    if (params.requesterRole === UserRole.TEACHER) {
      if (!params.requesterId) throw new ForbiddenException('Authenticated teacher identity is required');
      await this.validateTeacherScope(params.requesterId, schedule.classSubjectId);
    }

    const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
    if (!assessment) return { data: [], total: 0, page: Math.floor((params.skip ?? 0) / (params.take ?? 50)) + 1, limit: params.take ?? 50 };
    const where: Prisma.GradeWhereInput = { assessmentId: assessment.id };

    if (params.studentId) where.studentId = params.studentId;
    if (params.status) where.markStatus = params.status;

    const [marks, total] = await Promise.all([
      this.prisma.grade.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 50,
        orderBy: { createdAt: 'desc' },
        include: {
          assessment: { select: { name: true } },
          student: { select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } } },
          gradedBy: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
        },
      }),
      this.prisma.grade.count({ where }),
    ]);
    const attendance = await this.prisma.examAttendance.findMany({ where: { scheduleId: schedule.id, studentId: { in: marks.map((mark) => mark.studentId) } }, select: { studentId: true, status: true } });
    const attendanceByStudent = new Map(attendance.map((record) => [record.studentId, record.status]));
    return { data: marks.map((mark) => ({ ...mark, status: attendanceByStudent.get(mark.studentId) })), total, page: Math.floor((params.skip ?? 0) / (params.take ?? 50)) + 1, limit: params.take ?? 50 };
  }

  /**
   * Get mark entry progress for an examination
   */
  async getMarkEntryProgress(examinationId: string) {
    const examination = await this.prisma.examination.findUnique({
      where: { id: examinationId },
      include: {
        schedules: {
          include: {
            classSubject: {
              include: { class: true, subject: true },
            },
          },
        },
      },
    });

    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    const progress = await Promise.all(
      examination.schedules.map(async (schedule) => {
        const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
        const totalStudents = await this.prisma.student.count({
          where: { classId: schedule.classSubject.classId, status: 'ACTIVE' },
        });

        const marksEntered = assessment ? await this.prisma.grade.count({ where: { assessmentId: assessment.id } }) : 0;

        const marksPublished = assessment ? await this.prisma.grade.count({ where: { assessmentId: assessment.id, isPublished: true } }) : 0;

        return {
          schedule: { id: schedule.id, subject: schedule.classSubject.subject.name, class: schedule.classSubject.class.name },
          totalStudents,
          marksEntered,
          marksPublished,
          progress: totalStudents > 0 ? (marksEntered / totalStudents) * 100 : 0,
          publishProgress: totalStudents > 0 ? (marksPublished / totalStudents) * 100 : 0,
        };
      })
    );

    return { examination: { id: examination.id, name: examination.name }, progress };
  }

  // ============================================
  // REVIEW AND APPROVAL WORKFLOW
  // ============================================

  /**
   * Submit marks for review (teacher submits to reviewer)
   */
  async submitMarksForReview(data: {
    examinationId: string;
    scheduleId: string;
    teacherId: string;
  }) {
    const { examination, schedules } = await this.canEnterMarks(data.examinationId);
    const schedule = schedules.find((s) => s.id === data.scheduleId);
    if (!schedule) {
      throw new NotFoundException('Exam schedule not found');
    }

    const teacherId = await this.validateTeacherScope(data.teacherId, schedule.classSubjectId);
    const assessmentId = await this.getOrCreateScheduleAssessment(schedule, examination);
    const existingMarks = await this.prisma.grade.findMany({
      where: { assessmentId, gradedById: teacherId, markStatus: { in: [MarkStatus.DRAFT, MarkStatus.RETURNED] } },
    });
    if (existingMarks.length === 0) throw new BadRequestException('There are no draft or returned marks to submit');
    await this.prisma.$transaction(async (tx) => {
      for (const mark of existingMarks) {
        await tx.grade.update({ where: { id: mark.id }, data: { markStatus: MarkStatus.SUBMITTED, isPublished: false } });
        await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: mark.studentId, scheduleId: data.scheduleId, previousScore: mark.score, newScore: mark.score, previousStatus: mark.markStatus, newStatus: MarkStatus.SUBMITTED, changedById: data.teacherId, reason: 'Submitted for review' } });
      }
    });
    return { message: 'Marks submitted for review', count: existingMarks.length };
  }

  /**
   * Review marks (reviewer approves or returns)
   */
  async reviewMarks(data: {
    examinationId: string;
    scheduleId: string;
    reviewerId: string;
    action: 'APPROVE' | 'RETURN';
    studentId?: string; // If not provided, apply to all
    reason?: string;
  }) {
    const examination = await this.prisma.examination.findUnique({ where: { id: data.examinationId } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: data.scheduleId },
      include: { classSubject: { include: { teacher: true } } },
    });
    if (!schedule || schedule.examinationId !== data.examinationId) {
      throw new NotFoundException('Exam schedule not found');
    }
    const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
    if (!assessment) throw new NotFoundException('No marks are available for review');
    // A teacher may not approve their own marks, even when another mark in the batch belongs to someone else.
    const marksToReview = await this.prisma.grade.findMany({
      where: {
        assessmentId: assessment.id,
        markStatus: MarkStatus.SUBMITTED,
        ...(data.studentId ? { studentId: data.studentId } : {}),
      },
      include: { gradedBy: { include: { user: true } } },
    });
    if (marksToReview.length === 0) throw new BadRequestException('No submitted marks match this review request');

    const selfEnteredMarks = marksToReview.filter((m) => m.gradedBy?.userId === data.reviewerId);
    if (selfEnteredMarks.length > 0) {
      throw new ForbiddenException('You cannot review/approve marks that you entered yourself');
    }

    if (data.action === 'APPROVE') {
      await this.prisma.$transaction(async (tx) => {
        for (const mark of marksToReview) {
          await tx.grade.update({ where: { id: mark.id }, data: { markStatus: MarkStatus.APPROVED, isPublished: false } });
          await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: mark.studentId, scheduleId: data.scheduleId, previousScore: mark.score, newScore: mark.score, previousStatus: MarkStatus.SUBMITTED, newStatus: MarkStatus.APPROVED, changedById: data.reviewerId, reason: data.reason || 'Marks approved' } });
        }
      });
    } else {
      // RETURN - send back to teacher for correction
      if (!data.reason?.trim()) throw new BadRequestException('A reason is required when returning marks');
      await this.prisma.$transaction(async (tx) => {
        for (const mark of marksToReview) {
          await tx.grade.update({ where: { id: mark.id }, data: { markStatus: MarkStatus.RETURNED, isPublished: false } });
          await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: mark.studentId, scheduleId: data.scheduleId, previousScore: mark.score, newScore: mark.score, previousStatus: MarkStatus.SUBMITTED, newStatus: MarkStatus.RETURNED, changedById: data.reviewerId, reason: data.reason } });
        }
      });
    }

    return { message: `Marks ${data.action.toLowerCase()}d`, count: marksToReview.length };
  }

  async publishMarks(data: { examinationId: string; scheduleId: string; publisherId: string }) {
    const schedule = await this.prisma.examSchedule.findUnique({ where: { id: data.scheduleId } });
    if (!schedule || schedule.examinationId !== data.examinationId) throw new NotFoundException('Exam schedule not found');
    const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
    if (!assessment) throw new NotFoundException('No approved marks are available to publish');
    const approvedMarks = await this.prisma.grade.findMany({
      where: { assessmentId: assessment.id, markStatus: MarkStatus.APPROVED, isPublished: false },
      include: { gradedBy: true },
    });
    if (approvedMarks.length === 0) throw new BadRequestException('There are no approved marks awaiting publication');
    if (approvedMarks.some((mark) => mark.gradedBy?.userId === data.publisherId)) {
      throw new ForbiddenException('A teacher cannot publish marks they entered');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const mark of approvedMarks) {
        await tx.grade.update({ where: { id: mark.id }, data: { markStatus: MarkStatus.PUBLISHED, isPublished: true } });
        await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: mark.studentId, scheduleId: data.scheduleId, previousScore: mark.score, newScore: mark.score, previousStatus: MarkStatus.APPROVED, newStatus: MarkStatus.PUBLISHED, changedById: data.publisherId, reason: 'Approved marks published' } });
      }
    });
    return { message: 'Approved marks published', count: approvedMarks.length };
  }

  /**
   * Get reviewer queue - marks pending review
   */
  async getReviewerQueue(params: {
    examinationId?: string;
    teacherId?: string; // Teacher who entered marks
    status?: 'pending' | 'reviewed';
    skip?: number;
    take?: number;
  }) {
    const where: Prisma.GradeWhereInput = {
      markStatus: params.status === 'reviewed'
        ? { in: [MarkStatus.APPROVED, MarkStatus.PUBLISHED, MarkStatus.RETURNED] }
        : MarkStatus.SUBMITTED,
    };

    if (params.teacherId) {
      const teacher = await this.prisma.teacher.findUnique({ where: { userId: params.teacherId }, select: { id: true } });
      if (!teacher) return { data: [], total: 0, page: Math.floor((params.skip ?? 0) / (params.take ?? 20)) + 1, limit: params.take ?? 20 };
      where.gradedById = teacher.id;
    }

    if (params.examinationId) {
      // Need to join through schedules
      const schedules = await this.prisma.examSchedule.findMany({
        where: { examinationId: params.examinationId },
        select: { id: true },
      });
      const scheduleNames = schedules.map((s) => `[EXAM SCHEDULE] ${s.id}`);
      const assessments = await this.prisma.assessment.findMany({ where: { name: { in: scheduleNames } }, select: { id: true } });
      where.assessmentId = { in: assessments.map((assessment) => assessment.id) };
    } else {
      const assessments = await this.prisma.assessment.findMany({ where: { name: { startsWith: '[EXAM SCHEDULE] ' } }, select: { id: true } });
      where.assessmentId = { in: assessments.map((assessment) => assessment.id) };
    }

    const [marks, total] = await Promise.all([
      this.prisma.grade.findMany({
        where,
        skip: params.skip ?? 0,
        take: params.take ?? 20,
        orderBy: { createdAt: 'asc' },
        include: {
          assessment: { select: { name: true } },
          student: { select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } } },
          classSubject: {
            include: {
              class: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true, code: true } },
              teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
            },
          },
          gradedBy: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
        },
      }),
      this.prisma.grade.count({ where }),
    ]);
    const scheduleIds = marks.map((mark) => mark.assessment.name.replace('[EXAM SCHEDULE] ', ''));
    const schedules = await this.prisma.examSchedule.findMany({
      where: { id: { in: scheduleIds } },
      include: { examination: { select: { id: true, name: true, code: true } }, classSubject: { include: { subject: { select: { name: true } } } } },
    });
    const scheduleById = new Map(schedules.map((schedule) => [schedule.id, schedule]));
    const data = marks.map((mark) => {
      const scheduleId = mark.assessment.name.replace('[EXAM SCHEDULE] ', '');
      const schedule = scheduleById.get(scheduleId);
      return { ...mark, scheduleId, examinationId: schedule?.examinationId, examination: schedule?.examination, schedule: { id: scheduleId, subject: schedule?.classSubject.subject.name } };
    });
    return { data, total, page: Math.floor((params.skip ?? 0) / (params.take ?? 20)) + 1, limit: params.take ?? 20 };
  }

  // ============================================
  // POST-PUBLICATION CORRECTION WORKFLOW
  // ============================================

  /**
   * Request correction for published marks
   */
  async requestMarkCorrection(data: {
    examinationId: string;
    scheduleId: string;
    studentId: string;
    newScore: number;
    reason: string;
    requestedById: string;
  }) {
    const examination = await this.prisma.examination.findUnique({ where: { id: data.examinationId } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    if (examination.status !== ExaminationStatus.COMPLETED && examination.status !== ExaminationStatus.ARCHIVED) {
      throw new BadRequestException('Corrections can only be requested for completed or archived examinations');
    }

    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: data.scheduleId },
      include: { classSubject: true },
    });
    if (!schedule || schedule.examinationId !== data.examinationId) {
      throw new NotFoundException('Exam schedule not found');
    }

    const requester = await this.prisma.user.findUnique({ where: { id: data.requestedById }, select: { role: true } });
    if (!requester) throw new NotFoundException('Correction requester not found');
    if (requester.role === UserRole.TEACHER) await this.validateTeacherScope(data.requestedById, schedule.classSubjectId);

    // Validate score
    this.validateScore(data.newScore, schedule.maxMark);

    const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
    if (!assessment) throw new NotFoundException('Mark not found');
    const existingMark = await this.prisma.grade.findUnique({ where: { studentId_assessmentId: { studentId: data.studentId, assessmentId: assessment.id } } });

    if (!existingMark) {
      throw new NotFoundException('Mark not found');
    }

    const correctableStatuses: MarkStatus[] = [MarkStatus.APPROVED, MarkStatus.PUBLISHED];
    if (!existingMark.isPublished || !correctableStatuses.includes(existingMark.markStatus)) {
      throw new BadRequestException('Cannot request correction for unpublished marks');
    }
    if (typeof data.reason !== 'string' || !data.reason.trim()) throw new BadRequestException('Correction reason is required');

    await this.prisma.$transaction(async (tx) => {
      await tx.grade.update({ where: { id: existingMark.id }, data: { markStatus: MarkStatus.CORRECTED } });
      await tx.markHistory.create({
        data: { examinationId: data.examinationId, studentId: data.studentId, scheduleId: data.scheduleId, previousScore: existingMark.score, newScore: data.newScore, previousStatus: existingMark.markStatus, newStatus: MarkStatus.CORRECTED, changedById: data.requestedById, reason: `Correction requested: ${data.reason}` },
      });
    });

    return { message: 'Correction request submitted', previousScore: existingMark.score, newScore: data.newScore };
  }

  /**
   * Process correction request (approve/reject)
   */
  async processMarkCorrection(data: {
    examinationId: string;
    scheduleId: string;
    studentId: string;
    action: 'APPROVE' | 'REJECT';
    newScore: number;
    processorId: string;
    reason?: string;
  }) {
    const examination = await this.prisma.examination.findUnique({ where: { id: data.examinationId } });
    if (!examination) {
      throw new NotFoundException('Examination not found');
    }

    const schedule = await this.prisma.examSchedule.findUnique({
      where: { id: data.scheduleId },
    });
    if (!schedule || schedule.examinationId !== data.examinationId) {
      throw new NotFoundException('Exam schedule not found');
    }

    const assessment = await this.prisma.assessment.findFirst({ where: { name: `[EXAM SCHEDULE] ${schedule.id}`, classSubjectId: schedule.classSubjectId }, select: { id: true } });
    if (!assessment) throw new NotFoundException('Mark not found');
    const existingMark = await this.prisma.grade.findUnique({ where: { studentId_assessmentId: { studentId: data.studentId, assessmentId: assessment.id } }, include: { gradedBy: true } });

    if (!existingMark) {
      throw new NotFoundException('Mark not found');
    }
    if (existingMark.gradedBy?.userId === data.processorId) throw new ForbiddenException('You cannot approve a correction to a mark you entered');
    if (existingMark.markStatus !== MarkStatus.CORRECTED) throw new BadRequestException('There is no pending correction request for this mark');
    this.validateScore(data.newScore, schedule.maxMark);

    if (data.action === 'APPROVE') {
      await this.prisma.$transaction(async (tx) => {
        await tx.grade.update({ where: { id: existingMark.id }, data: { score: data.newScore, gradedAt: new Date(), markStatus: MarkStatus.PUBLISHED, isPublished: true } });
        await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: data.studentId, scheduleId: data.scheduleId, previousScore: existingMark.score, newScore: data.newScore, previousStatus: MarkStatus.CORRECTED, newStatus: MarkStatus.PUBLISHED, changedById: data.processorId, reason: `Correction approved: ${data.reason || 'No reason provided'}` } });
      });
    } else {
      await this.prisma.$transaction(async (tx) => {
        await tx.grade.update({ where: { id: existingMark.id }, data: { markStatus: MarkStatus.PUBLISHED, isPublished: true } });
        await tx.markHistory.create({ data: { examinationId: data.examinationId, studentId: data.studentId, scheduleId: data.scheduleId, previousScore: existingMark.score, newScore: existingMark.score, previousStatus: MarkStatus.CORRECTED, newStatus: MarkStatus.PUBLISHED, changedById: data.processorId, reason: `Correction rejected: ${data.reason || 'No reason provided'}` } });
      });
    }

    return { message: `Correction ${data.action.toLowerCase()}d` };
  }

  /**
   * Get correction history for an examination
   */
  async getCorrectionHistory(examinationId: string) {
    const histories = await this.prisma.markHistory.findMany({
      where: {
        examinationId,
        reason: { contains: 'Correction' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, studentId: true, user: { select: { firstName: true, lastName: true } } } },
        schedule: { include: { classSubject: { include: { class: true, subject: true } } } },
        changedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return { data: histories, total: histories.length };
  }
}
