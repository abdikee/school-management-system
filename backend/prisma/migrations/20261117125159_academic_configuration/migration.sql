-- CreateEnum
CREATE TYPE "AcademicYearStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SemesterName" AS ENUM ('SEMESTER_1', 'SEMESTER_2');

-- CreateEnum
CREATE TYPE "SemesterStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "academic_years" ADD COLUMN     "status" "AcademicYearStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateTable
CREATE TABLE "semesters" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "name" "SemesterName" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "SemesterStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grading_policy_versions" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "gradeLevelId" TEXT,
    "version" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "assessmentWeights" JSONB NOT NULL,
    "gradingScale" JSONB NOT NULL,
    "semesterWeights" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grading_policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_policy_versions" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "gradeLevelId" TEXT,
    "version" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "rules" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "semesters_academicYearId_status_idx" ON "semesters"("academicYearId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "semesters_academicYearId_name_key" ON "semesters"("academicYearId", "name");

-- CreateIndex
CREATE INDEX "grading_policy_versions_academicYearId_gradeLevelId_idx" ON "grading_policy_versions"("academicYearId", "gradeLevelId");

-- CreateIndex
CREATE UNIQUE INDEX "grading_policy_versions_academicYearId_gradeLevelId_version_key" ON "grading_policy_versions"("academicYearId", "gradeLevelId", "version");

-- CreateIndex
CREATE INDEX "promotion_policy_versions_academicYearId_gradeLevelId_idx" ON "promotion_policy_versions"("academicYearId", "gradeLevelId");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_policy_versions_academicYearId_gradeLevelId_versi_key" ON "promotion_policy_versions"("academicYearId", "gradeLevelId", "version");

-- CreateIndex
CREATE INDEX "academic_years_schoolId_status_idx" ON "academic_years"("schoolId", "status");

-- AddForeignKey
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_policy_versions" ADD CONSTRAINT "grading_policy_versions_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_policy_versions" ADD CONSTRAINT "grading_policy_versions_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_policy_versions" ADD CONSTRAINT "promotion_policy_versions_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_policy_versions" ADD CONSTRAINT "promotion_policy_versions_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
