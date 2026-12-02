import { Module } from '@nestjs/common';
import { AcademicService } from './academic.service';
import { AcademicController } from './academic.controller';
import { AdmissionService } from './admission.service';
import { AdmissionController } from './admission.controller';
import { EnrollmentHistoryService } from './enrollment-history.service';
import { EnrollmentHistoryController } from './enrollment-history.controller';
import { TransferWithdrawalService } from './transfer-withdrawal.service';
import { TransferWithdrawalController } from './transfer-withdrawal.controller';
import { PromotionRecordService } from './promotion-record.service';
import { PromotionRecordController } from './promotion-record.controller';
import { StudentDocumentService } from './student-document.service';
import { StudentDocumentController } from './student-document.controller';
import { StudentIdService } from './student-id.service';
import { TeacherTimetableService } from './teacher-timetable.service';
import { TeacherTimetableController } from './teacher-timetable.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AcademicController,
    AdmissionController,
    EnrollmentHistoryController,
    TransferWithdrawalController,
    PromotionRecordController,
    StudentDocumentController,
    TeacherTimetableController,
  ],
  providers: [
    AcademicService,
    AdmissionService,
    EnrollmentHistoryService,
    TransferWithdrawalService,
    PromotionRecordService,
    StudentDocumentService,
    StudentIdService,
    TeacherTimetableService,
  ],
  exports: [
    AcademicService,
    AdmissionService,
    EnrollmentHistoryService,
    TransferWithdrawalService,
    PromotionRecordService,
    StudentDocumentService,
    StudentIdService,
    TeacherTimetableService,
  ],
})
export class AcademicModule {}
