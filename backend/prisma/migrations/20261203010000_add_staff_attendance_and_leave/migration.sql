CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED', 'RETIRED');
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'VOLUNTEER', 'SUBSTITUTE');
CREATE TYPE "LeaveType" AS ENUM ('ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'EMERGENCY', 'STUDY', 'UNPAID', 'OTHER');
CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'EXPIRED');

CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "schoolId" TEXT NOT NULL,
    "headId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "departments_headId_key" UNIQUE ("headId"),
    CONSTRAINT "departments_schoolId_code_key" UNIQUE ("schoolId", "code")
);

CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeNumber" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "dateOfBirth" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "address" TEXT,
    "emergencyContact" TEXT,
    "emergencyPhone" TEXT,
    "hireDate" DATE NOT NULL,
    "endDate" DATE,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "departmentId" TEXT,
    "position" TEXT,
    "qualification" TEXT,
    "salaryGrade" TEXT,
    "bankAccount" TEXT,
    "bankName" TEXT,
    "notes" TEXT,
    "schoolId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "employees_userId_key" UNIQUE ("userId"),
    CONSTRAINT "employees_employeeNumber_key" UNIQUE ("employeeNumber")
);

CREATE TABLE "attendance_settings" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "subjectAttendanceEnabled" BOOLEAN NOT NULL DEFAULT false,
    "notifyParentOnAbsence" BOOLEAN NOT NULL DEFAULT true,
    "notifyParentOnLate" BOOLEAN NOT NULL DEFAULT false,
    "lowAttendanceThreshold" DOUBLE PRECISION NOT NULL DEFAULT 75,
    "autoLockOnClose" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_settings_schoolId_key" UNIQUE ("schoolId")
);

CREATE TABLE "staff_attendances" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "checkIn" TIMESTAMP(3),
    "checkOut" TIMESTAMP(3),
    "status" "AttendanceStatus" NOT NULL,
    "notes" TEXT,
    "recordedById" TEXT,
    "schoolId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_attendances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_attendances_employeeId_date_key" UNIQUE ("employeeId", "date")
);

CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "type" "LeaveType" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "totalDays" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "attachmentUrl" TEXT,
    "schoolId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "employees_departmentId_status_idx" ON "employees"("departmentId", "status");
CREATE INDEX "employees_employeeNumber_idx" ON "employees"("employeeNumber");
CREATE INDEX "employees_schoolId_idx" ON "employees"("schoolId");
CREATE INDEX "staff_attendances_date_status_idx" ON "staff_attendances"("date", "status");
CREATE INDEX "staff_attendances_schoolId_idx" ON "staff_attendances"("schoolId");
CREATE INDEX "leave_requests_employeeId_status_idx" ON "leave_requests"("employeeId", "status");
CREATE INDEX "leave_requests_startDate_endDate_idx" ON "leave_requests"("startDate", "endDate");
CREATE INDEX "leave_requests_status_idx" ON "leave_requests"("status");
CREATE INDEX "leave_requests_schoolId_idx" ON "leave_requests"("schoolId");

ALTER TABLE "departments"
ADD CONSTRAINT "departments_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "departments"
ADD CONSTRAINT "departments_headId_fkey"
FOREIGN KEY ("headId") REFERENCES "teachers"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "employees"
ADD CONSTRAINT "employees_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "employees"
ADD CONSTRAINT "employees_departmentId_fkey"
FOREIGN KEY ("departmentId") REFERENCES "departments"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "employees"
ADD CONSTRAINT "employees_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_settings"
ADD CONSTRAINT "attendance_settings_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "staff_attendances"
ADD CONSTRAINT "staff_attendances_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "employees"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "staff_attendances"
ADD CONSTRAINT "staff_attendances_recordedById_fkey"
FOREIGN KEY ("recordedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "staff_attendances"
ADD CONSTRAINT "staff_attendances_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "leave_requests"
ADD CONSTRAINT "leave_requests_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "employees"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "leave_requests"
ADD CONSTRAINT "leave_requests_approvedById_fkey"
FOREIGN KEY ("approvedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "leave_requests"
ADD CONSTRAINT "leave_requests_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
