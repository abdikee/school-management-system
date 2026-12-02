import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface UploadDocumentDto {
  studentId: string;
  documentType: string; // 'PHOTO', 'BIRTH_CERTIFICATE', 'TRANSFER_CERTIFICATE', 'REPORT_CARD', 'OTHER'
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  schoolId: string;
}

@Injectable()
export class StudentDocumentService {
  constructor(private readonly prisma: PrismaService) {}

  async uploadDocument(dto: UploadDocumentDto, uploadedById: string) {
    // Validate student exists
    const student = await this.prisma.student.findUnique({ where: { id: dto.studentId } });
    if (!student) throw new NotFoundException('Student not found');

    // Validate mime type for photos
    if (dto.documentType === 'PHOTO') {
      const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedImageTypes.includes(dto.mimeType)) {
        throw new BadRequestException('Photo must be JPEG, PNG or WebP');
      }
    }

    // Max 10MB
    if (dto.size > 10 * 1024 * 1024) throw new BadRequestException('File must be under 10MB');

    const record = await this.prisma.fileRecord.create({
      data: {
        fileName: dto.fileName,
        originalName: dto.originalName,
        mimeType: dto.mimeType,
        size: dto.size,
        path: dto.path,
        entityType: 'STUDENT_DOCUMENT',
        entityId: dto.studentId,
        uploadedById,
        schoolId: dto.schoolId,
        status: 'READY',
      },
    });

    // If photo, update student avatar on user record
    if (dto.documentType === 'PHOTO') {
      await this.prisma.user.update({
        where: { id: student.userId },
        data: { avatar: dto.path },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        userId: uploadedById,
        action: 'CREATE',
        entity: 'FileRecord',
        entityId: record.id,
        newData: { studentId: dto.studentId, documentType: dto.documentType, fileName: dto.fileName },
      },
    });

    return record;
  }

  async getStudentDocuments(studentId: string, requestingUserId: string, requestingUserRole: string) {
    // Students can only see their own documents
    if (requestingUserRole === 'STUDENT') {
      const student = await this.prisma.student.findFirst({
        where: { userId: requestingUserId },
      });
      if (!student || student.id !== studentId) {
        throw new ForbiddenException('Access denied');
      }
    }
    return this.prisma.fileRecord.findMany({
      where: { entityType: 'STUDENT_DOCUMENT', entityId: studentId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteDocument(id: string, userId: string) {
    const record = await this.prisma.fileRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Document not found');

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'DELETE',
        entity: 'FileRecord',
        entityId: id,
        oldData: { fileName: record.fileName, entityId: record.entityId },
      },
    });

    return this.prisma.fileRecord.update({
      where: { id },
      data: { deletedAt: new Date(), deletedById: userId, status: 'DELETED' },
    });
  }
}
