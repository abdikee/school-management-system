BEGIN;

CREATE TYPE "StudentAssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');
CREATE TYPE "StudentAssignmentSubmissionStatus" AS ENUM ('SUBMITTED', 'RETURNED', 'GRADED');

CREATE TABLE "student_assignments" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "classSubjectId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "maxPoints" DOUBLE PRECISION NOT NULL,
    "status" "StudentAssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "student_assignment_attachments" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_assignment_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "student_assignment_submissions" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "content" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "status" "StudentAssignmentSubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "pointsAwarded" DOUBLE PRECISION,
    "feedback" TEXT,
    "gradedAt" TIMESTAMP(3),
    "gradedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_assignment_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "student_assignment_submission_attachments" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_assignment_submission_attachments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_assignment_attachments_storageKey_key"
ON "student_assignment_attachments"("storageKey");
CREATE INDEX "student_assignment_attachments_assignmentId_createdAt_idx"
ON "student_assignment_attachments"("assignmentId", "createdAt");
CREATE INDEX "student_assignments_classSubjectId_status_dueAt_idx"
ON "student_assignments"("classSubjectId", "status", "dueAt");
CREATE INDEX "student_assignments_createdById_createdAt_idx"
ON "student_assignments"("createdById", "createdAt");
CREATE UNIQUE INDEX "student_assignment_submissions_assignmentId_studentId_key"
ON "student_assignment_submissions"("assignmentId", "studentId");
CREATE INDEX "student_assignment_submissions_studentId_status_submittedAt_idx"
ON "student_assignment_submissions"("studentId", "status", "submittedAt");
CREATE UNIQUE INDEX "student_assignment_submission_attachments_storageKey_key"
ON "student_assignment_submission_attachments"("storageKey");
CREATE INDEX "student_assignment_submission_attachments_submissionId_createdAt_idx"
ON "student_assignment_submission_attachments"("submissionId", "createdAt");

ALTER TABLE "student_assignments"
ADD CONSTRAINT "student_assignments_classSubjectId_fkey"
FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_assignments"
ADD CONSTRAINT "student_assignments_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_assignment_attachments"
ADD CONSTRAINT "student_assignment_attachments_assignmentId_fkey"
FOREIGN KEY ("assignmentId") REFERENCES "student_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_assignment_attachments"
ADD CONSTRAINT "student_assignment_attachments_uploadedById_fkey"
FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_assignment_submissions"
ADD CONSTRAINT "student_assignment_submissions_assignmentId_fkey"
FOREIGN KEY ("assignmentId") REFERENCES "student_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_assignment_submissions"
ADD CONSTRAINT "student_assignment_submissions_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_assignment_submissions"
ADD CONSTRAINT "student_assignment_submissions_gradedById_fkey"
FOREIGN KEY ("gradedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "student_assignment_submission_attachments"
ADD CONSTRAINT "student_assignment_submission_attachments_submissionId_fkey"
FOREIGN KEY ("submissionId") REFERENCES "student_assignment_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_assignment_submission_attachments"
ADD CONSTRAINT "student_assignment_submission_attachments_uploadedById_fkey"
FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
