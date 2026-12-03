BEGIN;

CREATE TYPE "ExaminationStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED');
CREATE TYPE "ExaminationType" AS ENUM ('MIDTERM', 'FINAL', 'PRACTICAL', 'MAKEUP', 'EXTERNAL');
CREATE TYPE "ExamScheduleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED');

CREATE TABLE "student_streams" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "streamId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_streams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "examinations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "ExaminationType" NOT NULL,
    "status" "ExaminationStatus" NOT NULL DEFAULT 'DRAFT',
    "academicYearId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "gradeLevelId" TEXT,
    "streamId" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "examinations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_schedules" (
    "id" TEXT NOT NULL,
    "examinationId" TEXT NOT NULL,
    "classSubjectId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "room" TEXT,
    "invigilatorId" TEXT,
    "status" "ExamScheduleStatus" NOT NULL DEFAULT 'DRAFT',
    "maxMark" DOUBLE PRECISION NOT NULL,
    "weight" DOUBLE PRECISION,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_streams_studentId_academicYearId_key"
ON "student_streams"("studentId", "academicYearId");
CREATE UNIQUE INDEX "examinations_code_key"
ON "examinations"("code");
CREATE INDEX "examinations_academicYearId_semesterId_status_idx"
ON "examinations"("academicYearId", "semesterId", "status");
CREATE INDEX "examinations_gradeLevelId_streamId_idx"
ON "examinations"("gradeLevelId", "streamId");
CREATE UNIQUE INDEX "examinations_academicYearId_semesterId_code_key"
ON "examinations"("academicYearId", "semesterId", "code");
CREATE INDEX "exam_schedules_examinationId_status_idx"
ON "exam_schedules"("examinationId", "status");
CREATE INDEX "exam_schedules_classSubjectId_date_idx"
ON "exam_schedules"("classSubjectId", "date");
CREATE UNIQUE INDEX "exam_schedules_examinationId_classSubjectId_date_startTime_key"
ON "exam_schedules"("examinationId", "classSubjectId", "date", "startTime");

ALTER TABLE "student_streams"
ADD CONSTRAINT "student_streams_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_streams"
ADD CONSTRAINT "student_streams_streamId_fkey"
FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_streams"
ADD CONSTRAINT "student_streams_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_semesterId_fkey"
FOREIGN KEY ("semesterId") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_gradeLevelId_fkey"
FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_streamId_fkey"
FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "examinations"
ADD CONSTRAINT "examinations_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "exam_schedules"
ADD CONSTRAINT "exam_schedules_examinationId_fkey"
FOREIGN KEY ("examinationId") REFERENCES "examinations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_schedules"
ADD CONSTRAINT "exam_schedules_classSubjectId_fkey"
FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_schedules"
ADD CONSTRAINT "exam_schedules_subjectId_fkey"
FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "exam_schedules"
ADD CONSTRAINT "exam_schedules_invigilatorId_fkey"
FOREIGN KEY ("invigilatorId") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
