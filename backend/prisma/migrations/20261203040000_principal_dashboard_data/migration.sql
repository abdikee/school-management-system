BEGIN;

CREATE TYPE "AdmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUESTED', 'APPROVED', 'REJECTED', 'WAITLISTED', 'CANCELLED');
CREATE TYPE "TransferStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "WithdrawalStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "ResultStatus" AS ENUM ('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "PromotionStatus" AS ENUM ('PROPOSED', 'UNDER_REVIEW', 'APPROVED', 'REPEATING', 'GRADUATED', 'REVIEW_REQUIRED', 'CANCELLED');
CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED', 'CANCELLED');
CREATE TYPE "StreamType" AS ENUM ('SCIENCE', 'SOCIAL_SCIENCE', 'BUSINESS', 'TECHNICAL', 'ARTS', 'CUSTOM');
CREATE TYPE "AssignmentWorkflowStatus" AS ENUM ('DRAFT', 'PROPOSED', 'APPROVED', 'REJECTED', 'PUBLISHED');

CREATE TABLE "streams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "StreamType" NOT NULL,
    "description" TEXT,
    "gradeLevelId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "maxStudents" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "streams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "teacher_assignments" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "subjectId" TEXT,
    "academicYearId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "status" "AssignmentWorkflowStatus" NOT NULL DEFAULT 'DRAFT',
    "proposedById" TEXT,
    "proposedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedById" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "publishedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "notes" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "teacher_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "admission_applications" (
    "id" TEXT NOT NULL,
    "applicationNo" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "gradeLevelId" TEXT NOT NULL,
    "studentId" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "gender" "Gender" NOT NULL,
    "previousSchool" TEXT,
    "previousGrade" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "status" "AdmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewNotes" TEXT,
    "rejectionReason" TEXT,
    "waitlistPosition" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "transfer_requests" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "fromClassId" TEXT NOT NULL,
    "toClassId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'REQUESTED',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "transfer_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "withdrawal_requests" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'REQUESTED',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "refundRequired" BOOLEAN NOT NULL DEFAULT false,
    "refundAmount" DOUBLE PRECISION,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "withdrawal_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "semester_results" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "gradeLevelId" TEXT NOT NULL,
    "classId" TEXT,
    "streamId" TEXT,
    "gradingPolicyVersionId" TEXT,
    "status" "ResultStatus" NOT NULL DEFAULT 'DRAFT',
    "subjectResults" JSONB NOT NULL,
    "overallScore" DOUBLE PRECISION,
    "overallGrade" TEXT,
    "gpa" DOUBLE PRECISION,
    "rankInClass" INTEGER,
    "rankInGrade" INTEGER,
    "passFailStatus" TEXT,
    "calculatedAt" TIMESTAMP(3),
    "calculatedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "semester_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "annual_results" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "gradeLevelId" TEXT NOT NULL,
    "classId" TEXT,
    "streamId" TEXT,
    "gradingPolicyVersionId" TEXT,
    "promotionPolicyVersionId" TEXT,
    "status" "ResultStatus" NOT NULL DEFAULT 'DRAFT',
    "subjectResults" JSONB NOT NULL,
    "semesterResults" JSONB NOT NULL,
    "overallScore" DOUBLE PRECISION,
    "overallGrade" TEXT,
    "gpa" DOUBLE PRECISION,
    "rankInClass" INTEGER,
    "rankInGrade" INTEGER,
    "passFailStatus" TEXT,
    "calculatedAt" TIMESTAMP(3),
    "calculatedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "annual_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "promotion_records" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "fromGradeLevelId" TEXT NOT NULL,
    "toGradeLevelId" TEXT,
    "annualResultId" TEXT,
    "promotionPolicyVersionId" TEXT,
    "status" "PromotionStatus" NOT NULL DEFAULT 'PROPOSED',
    "decision" TEXT,
    "proposedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "approvedById" TEXT,
    "reviewNotes" TEXT,
    "approvalNotes" TEXT,
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "effectiveDate" TIMESTAMP(3),
    "nextEnrollmentCreated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "promotion_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "refunds" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentId" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedById" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "processedAt" TIMESTAMP(3),
    "processedById" TEXT,
    "refundMethod" "PaymentMethod",
    "refundReference" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "streams_schoolId_gradeLevelId_code_key"
ON "streams"("schoolId", "gradeLevelId", "code");
CREATE INDEX "teacher_assignments_academicYearId_status_idx"
ON "teacher_assignments"("academicYearId", "status");
CREATE INDEX "teacher_assignments_teacherId_status_idx"
ON "teacher_assignments"("teacherId", "status");
CREATE UNIQUE INDEX "teacher_assignments_teacherId_departmentId_academicYearId_s_key"
ON "teacher_assignments"("teacherId", "departmentId", "academicYearId", "subjectId");
CREATE UNIQUE INDEX "admission_applications_applicationNo_key"
ON "admission_applications"("applicationNo");
CREATE UNIQUE INDEX "admission_applications_studentId_key"
ON "admission_applications"("studentId");
CREATE INDEX "admission_applications_academicYearId_status_idx"
ON "admission_applications"("academicYearId", "status");
CREATE INDEX "admission_applications_gradeLevelId_status_idx"
ON "admission_applications"("gradeLevelId", "status");
CREATE INDEX "transfer_requests_studentId_status_idx"
ON "transfer_requests"("studentId", "status");
CREATE INDEX "transfer_requests_academicYearId_status_idx"
ON "transfer_requests"("academicYearId", "status");
CREATE INDEX "withdrawal_requests_studentId_status_idx"
ON "withdrawal_requests"("studentId", "status");
CREATE INDEX "withdrawal_requests_academicYearId_status_idx"
ON "withdrawal_requests"("academicYearId", "status");
CREATE INDEX "semester_results_academicYearId_semesterId_status_idx"
ON "semester_results"("academicYearId", "semesterId", "status");
CREATE INDEX "semester_results_classId_status_idx"
ON "semester_results"("classId", "status");
CREATE UNIQUE INDEX "semester_results_studentId_semesterId_key"
ON "semester_results"("studentId", "semesterId");
CREATE INDEX "annual_results_academicYearId_status_idx"
ON "annual_results"("academicYearId", "status");
CREATE INDEX "annual_results_classId_status_idx"
ON "annual_results"("classId", "status");
CREATE UNIQUE INDEX "annual_results_studentId_academicYearId_key"
ON "annual_results"("studentId", "academicYearId");
CREATE INDEX "promotion_records_academicYearId_status_idx"
ON "promotion_records"("academicYearId", "status");
CREATE UNIQUE INDEX "promotion_records_studentId_academicYearId_key"
ON "promotion_records"("studentId", "academicYearId");
CREATE UNIQUE INDEX "refunds_paymentId_key"
ON "refunds"("paymentId");
CREATE INDEX "refunds_studentId_status_idx"
ON "refunds"("studentId", "status");
CREATE INDEX "refunds_status_requestedAt_idx"
ON "refunds"("status", "requestedAt");

ALTER TABLE "streams"
ADD CONSTRAINT "streams_gradeLevelId_fkey"
FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "streams"
ADD CONSTRAINT "streams_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_assignments"
ADD CONSTRAINT "teacher_assignments_teacherId_fkey"
FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_assignments"
ADD CONSTRAINT "teacher_assignments_departmentId_fkey"
FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_assignments"
ADD CONSTRAINT "teacher_assignments_subjectId_fkey"
FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "teacher_assignments"
ADD CONSTRAINT "teacher_assignments_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "admission_applications"
ADD CONSTRAINT "admission_applications_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admission_applications"
ADD CONSTRAINT "admission_applications_gradeLevelId_fkey"
FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admission_applications"
ADD CONSTRAINT "admission_applications_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "admission_applications"
ADD CONSTRAINT "admission_applications_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_fromClassId_fkey"
FOREIGN KEY ("fromClassId") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_toClassId_fkey"
FOREIGN KEY ("toClassId") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfer_requests"
ADD CONSTRAINT "transfer_requests_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "withdrawal_requests"
ADD CONSTRAINT "withdrawal_requests_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "withdrawal_requests"
ADD CONSTRAINT "withdrawal_requests_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "withdrawal_requests"
ADD CONSTRAINT "withdrawal_requests_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "withdrawal_requests"
ADD CONSTRAINT "withdrawal_requests_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_semesterId_fkey"
FOREIGN KEY ("semesterId") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_gradeLevelId_fkey"
FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_classId_fkey"
FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_streamId_fkey"
FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_gradingPolicyVersionId_fkey"
FOREIGN KEY ("gradingPolicyVersionId") REFERENCES "grading_policy_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_calculatedById_fkey"
FOREIGN KEY ("calculatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "semester_results"
ADD CONSTRAINT "semester_results_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_gradeLevelId_fkey"
FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_classId_fkey"
FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_streamId_fkey"
FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_gradingPolicyVersionId_fkey"
FOREIGN KEY ("gradingPolicyVersionId") REFERENCES "grading_policy_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_promotionPolicyVersionId_fkey"
FOREIGN KEY ("promotionPolicyVersionId") REFERENCES "promotion_policy_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_calculatedById_fkey"
FOREIGN KEY ("calculatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "annual_results"
ADD CONSTRAINT "annual_results_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_fromGradeLevelId_fkey"
FOREIGN KEY ("fromGradeLevelId") REFERENCES "grade_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_toGradeLevelId_fkey"
FOREIGN KEY ("toGradeLevelId") REFERENCES "grade_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_annualResultId_fkey"
FOREIGN KEY ("annualResultId") REFERENCES "annual_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_promotionPolicyVersionId_fkey"
FOREIGN KEY ("promotionPolicyVersionId") REFERENCES "promotion_policy_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_proposedById_fkey"
FOREIGN KEY ("proposedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_records"
ADD CONSTRAINT "promotion_records_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_paymentId_fkey"
FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_invoiceId_fkey"
FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_parentId_fkey"
FOREIGN KEY ("parentId") REFERENCES "parents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "refunds"
ADD CONSTRAINT "refunds_processedById_fkey"
FOREIGN KEY ("processedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
