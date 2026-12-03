ALTER TABLE "teachers"
ADD COLUMN "specialization" TEXT,
ADD COLUMN "employmentStatus" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME';
