import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  StudentAssignmentStatus,
  StudentAssignmentSubmissionStatus,
  UserRole,
  NotificationType,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { createInAppNotifications } from '../../common/utils/in-app-notifications';
import {
  CreateStudentAssignmentDto,
  GradeStudentAssignmentDto,
  ReturnStudentAssignmentDto,
  SubmitStudentAssignmentDto,
} from './dto/assignment.dto';

export interface UploadedAssignmentFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

interface StoredAssignmentFile {
  storageKey: string;
  originalName: string;
  mimeType: string;
  size: number;
  absolutePath: string;
}

const FALLBACK_UPLOAD_LIMIT = 5 * 1024 * 1024;
const MAX_ATTACHMENTS_PER_ITEM = 10;
const FILE_SIGNATURES: Record<string, (buffer: Buffer) => boolean> = {
  'application/pdf': (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-',
  'image/png': (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'image/jpeg': (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
};

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getTeachingSubjects(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!teacher) throw new ForbiddenException('Teacher profile is required');

    return this.prisma.classSubject.findMany({
      where: { teacherId: teacher.id },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            gradeLevel: { select: { id: true, name: true } },
            academicYear: { select: { id: true, name: true } },
          },
        },
        subject: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ class: { name: 'asc' } }, { subject: { name: 'asc' } }],
    });
  }

  async getTeachingAssignments(userId: string) {
    await this.requireTeacher(userId);
    return this.prisma.studentAssignment.findMany({
      where: { createdById: userId },
      include: {
        classSubject: {
          include: {
            class: { include: { gradeLevel: true, academicYear: true } },
            subject: true,
          },
        },
        attachments: {
          select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { submissions: true } },
      },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getUpcomingTeachingAssignments(userId: string, take = 5) {
    await this.requireTeacher(userId);
    return this.prisma.studentAssignment.findMany({
      where: {
        createdById: userId,
        dueAt: { gte: new Date() },
        status: { in: [StudentAssignmentStatus.DRAFT, StudentAssignmentStatus.PUBLISHED] },
      },
      select: {
        id: true,
        title: true,
        dueAt: true,
        status: true,
        classSubject: {
          select: {
            class: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
          },
        },
        _count: { select: { submissions: true } },
      },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
      take: Math.min(Math.max(take, 1), 20),
    });
  }

  async getStudentAssignments(userId: string, take = 100) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true, classId: true },
    });
    if (!student) throw new NotFoundException('Student profile not found');
    if (!student.classId) return [];

    return this.prisma.studentAssignment.findMany({
      where: {
        status: StudentAssignmentStatus.PUBLISHED,
        classSubject: { classId: student.classId },
      },
      include: {
        classSubject: { include: { subject: { select: { id: true, name: true, code: true } } } },
        attachments: {
          select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        submissions: {
          where: { studentId: student.id },
          include: {
            attachments: {
              select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
      take,
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getDashboardAssignments(userId: string, take = 5) {
    return this.getStudentAssignments(userId, take);
  }

  async createAssignment(userId: string, dto: CreateStudentAssignmentDto) {
    const teacher = await this.requireTeacher(userId);
    const classSubject = await this.prisma.classSubject.findFirst({
      where: { id: dto.classSubjectId, teacherId: teacher.id },
      select: { id: true },
    });
    if (!classSubject) throw new ForbiddenException('You are not assigned to this class subject');

    const dueAt = new Date(dto.dueAt);
    if (!Number.isFinite(dueAt.getTime()) || dueAt <= new Date()) {
      throw new BadRequestException('Due date must be in the future');
    }

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.studentAssignment.create({
        data: {
          title: dto.title.trim(),
          instructions: dto.instructions?.trim() || null,
          classSubjectId: classSubject.id,
          createdById: userId,
          dueAt,
          maxPoints: dto.maxPoints,
        },
        include: {
          classSubject: { include: { class: true, subject: true } },
          attachments: true,
        },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'CREATE',
          entity: 'StudentAssignment',
          entityId: assignment.id,
          newData: { classSubjectId: assignment.classSubjectId, dueAt, maxPoints: assignment.maxPoints },
        },
      });
      return assignment;
    });
  }

  async publishAssignment(userId: string, assignmentId: string) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true, status: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.status !== StudentAssignmentStatus.DRAFT) {
      throw new BadRequestException('Only draft assignments can be published');
    }

    const publishedAt = new Date();
    return this.prisma.$transaction(async (tx) => {
      const published = await tx.studentAssignment.update({
        where: { id: assignment.id },
        data: { status: StudentAssignmentStatus.PUBLISHED, publishedAt },
        include: { classSubject: { include: { class: true, subject: true } }, attachments: true },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'UPDATE',
          entity: 'StudentAssignment',
          entityId: assignment.id,
          oldData: { status: assignment.status },
          newData: { status: published.status, publishedAt },
        },
      });
      const students = await tx.student.findMany({
        where: {
          classId: published.classSubject.classId,
          user: { status: 'ACTIVE' },
        },
        select: { userId: true },
      });
      await createInAppNotifications(
        tx,
        students.map(({ userId }) => ({
          userId,
          type: NotificationType.ASSIGNMENT_PUBLISHED,
          title: 'New assignment available',
          body: `${published.title} has been published for your class.`,
          data: { assignmentId: published.id },
        })),
      );
      return published;
    });
  }

  async addAssignmentAttachment(userId: string, assignmentId: string, file?: UploadedAssignmentFile) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true, status: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.status !== StudentAssignmentStatus.DRAFT) {
      throw new BadRequestException('Attachments can only be added to draft assignments');
    }
    const attachmentCount = await this.prisma.studentAssignmentAttachment.count({ where: { assignmentId } });
    if (attachmentCount >= MAX_ATTACHMENTS_PER_ITEM) {
      throw new BadRequestException('An assignment cannot have more than 10 attachments');
    }

    return this.withStoredFile(file, async (storedFile) =>
      this.prisma.$transaction(async (tx) => {
        const attachment = await tx.studentAssignmentAttachment.create({
          data: {
            assignmentId,
            storageKey: storedFile.storageKey,
            originalName: storedFile.originalName,
            mimeType: storedFile.mimeType,
            size: storedFile.size,
            uploadedById: userId,
          },
          select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: 'CREATE',
            entity: 'StudentAssignmentAttachment',
            entityId: attachment.id,
            newData: { assignmentId, size: attachment.size },
          },
        });
        return attachment;
      }),
    );
  }

  async getTeacherSubmissions(userId: string, assignmentId: string) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    return this.prisma.studentAssignmentSubmission.findMany({
      where: { assignmentId },
      include: {
        student: {
          select: {
            id: true,
            studentId: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        attachments: {
          select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ submittedAt: 'desc' }, { student: { user: { lastName: 'asc' } } }],
    });
  }

  async submitAssignment(
    userId: string,
    assignmentId: string,
    dto: SubmitStudentAssignmentDto,
    file?: UploadedAssignmentFile,
  ) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true, classId: true },
    });
    if (!student) throw new NotFoundException('Student profile not found');
    if (!student.classId) throw new ForbiddenException('Student is not assigned to a class');

    const assignment = await this.prisma.studentAssignment.findFirst({
      where: {
        id: assignmentId,
        status: StudentAssignmentStatus.PUBLISHED,
        classSubject: { classId: student.classId },
      },
      select: { id: true, dueAt: true, maxPoints: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    const content = dto.content?.trim() || null;
    const uploadMetadata = file ? this.validateFile(file) : null;
    if (!content && !uploadMetadata) {
      throw new BadRequestException('Add written work or attach a file before submitting');
    }

    const submittedAt = new Date();
    const isLate = submittedAt > assignment.dueAt;
    const saveSubmission = async (storedFile?: StoredAssignmentFile) =>
      this.prisma.$transaction(async (tx) => {
        const existing = await tx.studentAssignmentSubmission.findUnique({
          where: { assignmentId_studentId: { assignmentId, studentId: student.id } },
          select: { id: true, status: true },
        });
        if (existing?.status === StudentAssignmentSubmissionStatus.GRADED) {
          throw new BadRequestException('A graded submission cannot be changed');
        }

        const submission = existing
          ? await tx.studentAssignmentSubmission.update({
              where: { id: existing.id },
              data: {
                content,
                submittedAt,
                isLate,
                status: StudentAssignmentSubmissionStatus.SUBMITTED,
                pointsAwarded: null,
                feedback: null,
                gradedAt: null,
                gradedById: null,
              },
            })
          : await tx.studentAssignmentSubmission.create({
              data: { assignmentId, studentId: student.id, content, submittedAt, isLate },
            });

        let attachment;
        if (storedFile) {
          const attachmentCount = await tx.studentAssignmentSubmissionAttachment.count({
            where: { submissionId: submission.id },
          });
          if (attachmentCount >= MAX_ATTACHMENTS_PER_ITEM) {
            throw new BadRequestException('A submission cannot have more than 10 attachments');
          }
          attachment = await tx.studentAssignmentSubmissionAttachment.create({
            data: {
              submissionId: submission.id,
              storageKey: storedFile.storageKey,
              originalName: storedFile.originalName,
              mimeType: storedFile.mimeType,
              size: storedFile.size,
              uploadedById: userId,
            },
            select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
          });
        }
        await tx.auditLog.create({
          data: {
            userId,
            action: existing ? 'UPDATE' : 'CREATE',
            entity: 'StudentAssignmentSubmission',
            entityId: submission.id,
            newData: { assignmentId, isLate, hasAttachment: Boolean(storedFile) },
          },
        });
        return { ...submission, attachments: attachment ? [attachment] : [] };
      });

    return file
      ? this.withStoredFile(file, (storedFile) => saveSubmission(storedFile))
      : saveSubmission();
  }

  async gradeSubmission(
    userId: string,
    assignmentId: string,
    submissionId: string,
    dto: GradeStudentAssignmentDto,
  ) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true, maxPoints: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (dto.pointsAwarded > assignment.maxPoints) {
      throw new BadRequestException('Awarded points cannot exceed the assignment maximum');
    }

    const submission = await this.prisma.studentAssignmentSubmission.findFirst({
      where: { id: submissionId, assignmentId, status: StudentAssignmentSubmissionStatus.SUBMITTED },
      select: { id: true, status: true },
    });
    if (!submission) throw new NotFoundException('Submitted work not found');

    const gradedAt = new Date();
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.studentAssignmentSubmission.update({
        where: { id: submission.id },
        data: {
          pointsAwarded: dto.pointsAwarded,
          feedback: dto.feedback?.trim() || null,
          status: StudentAssignmentSubmissionStatus.GRADED,
          gradedAt,
          gradedById: userId,
        },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'UPDATE',
          entity: 'StudentAssignmentSubmission',
          entityId: submission.id,
          oldData: { status: submission.status },
          newData: { status: updated.status, pointsAwarded: updated.pointsAwarded },
        },
      });
      return updated;
    });
  }

  async returnSubmissionForRevision(
    userId: string,
    assignmentId: string,
    submissionId: string,
    dto: ReturnStudentAssignmentDto,
  ) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    const submission = await this.prisma.studentAssignmentSubmission.findFirst({
      where: { id: submissionId, assignmentId, status: StudentAssignmentSubmissionStatus.SUBMITTED },
      select: { id: true },
    });
    if (!submission) throw new NotFoundException('Submitted work not found');

    return this.prisma.$transaction(async (tx) => {
      const returned = await tx.studentAssignmentSubmission.update({
        where: { id: submission.id },
        data: {
          status: StudentAssignmentSubmissionStatus.RETURNED,
          feedback: dto.feedback.trim(),
          pointsAwarded: null,
          gradedAt: null,
          gradedById: userId,
        },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'UPDATE',
          entity: 'StudentAssignmentSubmission',
          entityId: submission.id,
          newData: { status: returned.status },
        },
      });
      return returned;
    });
  }

  async getAssignmentAttachment(
    userId: string,
    role: UserRole,
    assignmentId: string,
    attachmentId: string,
  ) {
    const attachment = await this.prisma.studentAssignmentAttachment.findFirst({
      where: { id: attachmentId, assignmentId },
      include: {
        assignment: { include: { classSubject: { select: { classId: true } } } },
      },
    });
    if (!attachment) throw new NotFoundException('Assignment attachment not found');
    await this.assertCanAccessAssignmentFile(userId, role, attachment.assignment);
    return this.readPrivateFile(attachment);
  }

  async getSubmissionAttachment(
    userId: string,
    role: UserRole,
    assignmentId: string,
    submissionId: string,
    attachmentId: string,
  ) {
    const attachment = await this.prisma.studentAssignmentSubmissionAttachment.findFirst({
      where: { id: attachmentId, submissionId },
      include: {
        submission: {
          include: {
            student: { select: { userId: true, classId: true } },
            assignment: { include: { classSubject: { select: { classId: true } } } },
          },
        },
      },
    });
    if (!attachment || attachment.submission.assignmentId !== assignmentId) {
      throw new NotFoundException('Submission attachment not found');
    }

    if (role === UserRole.STUDENT) {
      if (
        attachment.submission.student.userId !== userId ||
        attachment.submission.assignment.status !== StudentAssignmentStatus.PUBLISHED
      ) {
        throw new ForbiddenException('Access denied');
      }
    } else {
      await this.requireAssignmentOwner(userId, assignmentId);
    }
    return this.readPrivateFile(attachment);
  }

  private async assertCanAccessAssignmentFile(
    userId: string,
    role: UserRole,
    assignment: { id: string; status: StudentAssignmentStatus; classSubject: { classId: string } },
  ) {
    if (role === UserRole.STUDENT) {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        select: { classId: true },
      });
      if (!student || student.classId !== assignment.classSubject.classId || assignment.status !== StudentAssignmentStatus.PUBLISHED) {
        throw new ForbiddenException('Access denied');
      }
      return;
    }
    await this.requireAssignmentOwner(userId, assignment.id);
  }

  private async requireAssignmentOwner(userId: string, assignmentId: string) {
    const assignment = await this.prisma.studentAssignment.findFirst({
      where: { id: assignmentId, createdById: userId },
      select: { id: true },
    });
    if (!assignment) throw new ForbiddenException('Access denied');
  }

  private async requireTeacher(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!teacher) throw new ForbiddenException('Teacher profile is required');
    return teacher;
  }

  private async withStoredFile<T>(
    file: UploadedAssignmentFile | undefined,
    persist: (storedFile: StoredAssignmentFile) => Promise<T>,
  ): Promise<T> {
    const metadata = this.validateFile(file);
    const storageKey = randomUUID();
    const directory = this.storageDirectory();
    const absolutePath = resolve(directory, storageKey);
    if (dirname(absolutePath) !== resolve(directory)) {
      throw new BadRequestException('Invalid storage key');
    }

    await mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      await writeFile(absolutePath, file!.buffer, { flag: 'wx', mode: 0o600 });
      return await persist({ ...metadata, storageKey, absolutePath });
    } catch (error) {
      try {
        await unlink(absolutePath);
      } catch (cleanupError) {
        if (!this.isMissingFile(cleanupError)) {
          throw new InternalServerErrorException('Upload failed and the temporary file could not be removed');
        }
      }
      throw error;
    }
  }

  private validateFile(file?: UploadedAssignmentFile): Omit<StoredAssignmentFile, 'storageKey' | 'absolutePath'> {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException('A file is required');
    }
    const configuredLimit = Number(this.config.get('app.upload.maxSize') ?? FALLBACK_UPLOAD_LIMIT);
    if (!Number.isSafeInteger(configuredLimit) || configuredLimit <= 0) {
      throw new InternalServerErrorException('Upload size configuration is invalid');
    }
    if (file.buffer.length > configuredLimit || file.size !== file.buffer.length) {
      throw new BadRequestException('File exceeds the configured upload limit');
    }
    const signatureCheck = FILE_SIGNATURES[file.mimetype];
    if (!signatureCheck || !signatureCheck(file.buffer)) {
      throw new BadRequestException('Only valid PDF, PNG and JPEG files are accepted');
    }

    const originalName = Array.from(basename(file.originalname.replace(/\\/g, '/')))
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint > 0x1f && codePoint !== 0x7f;
      })
      .join('')
      .slice(0, 255);
    if (!originalName) throw new BadRequestException('File name is required');
    return {
      originalName,
      mimeType: file.mimetype,
      size: file.buffer.length,
    };
  }

  private storageDirectory() {
    const uploadRoot = this.config.get<string>('app.upload.dest') || './uploads';
    return resolve(process.cwd(), uploadRoot, 'private', 'assignments');
  }

  private async readPrivateFile(file: {
    storageKey: string;
    originalName: string;
    mimeType: string;
    size: number;
  }) {
    const directory = this.storageDirectory();
    const absolutePath = resolve(directory, file.storageKey);
    if (dirname(absolutePath) !== resolve(directory)) {
      throw new NotFoundException('File not found');
    }

    let fileStat;
    try {
      fileStat = await stat(absolutePath);
    } catch (error) {
      if (this.isMissingFile(error)) throw new NotFoundException('File not found');
      throw error;
    }
    if (!fileStat.isFile() || fileStat.size !== file.size) {
      throw new NotFoundException('File not found');
    }

    const content = await readFile(absolutePath);
    const signatureCheck = FILE_SIGNATURES[file.mimeType];
    if (!signatureCheck || !signatureCheck(content)) {
      throw new NotFoundException('File not found');
    }
    return {
      content,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
    };
  }

  private isMissingFile(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
  }
}
