CREATE TYPE "CorrectionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "attendance_corrections" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "sessionId" TEXT,
    "studentId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "schoolId" TEXT,
    "previousStatus" "AttendanceStatus" NOT NULL,
    "requestedStatus" "AttendanceStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "CorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "requestedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "attendance_corrections_attendanceId_status_idx"
ON "attendance_corrections"("attendanceId", "status");

CREATE INDEX "attendance_corrections_classId_status_idx"
ON "attendance_corrections"("classId", "status");

CREATE INDEX "attendance_corrections_studentId_idx"
ON "attendance_corrections"("studentId");

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_attendanceId_fkey"
FOREIGN KEY ("attendanceId") REFERENCES "attendances"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_sessionId_fkey"
FOREIGN KEY ("sessionId") REFERENCES "attendance_sessions"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "students"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_classId_fkey"
FOREIGN KEY ("classId") REFERENCES "classes"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attendance_corrections"
ADD CONSTRAINT "attendance_corrections_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
