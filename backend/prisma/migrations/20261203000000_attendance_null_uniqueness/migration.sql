CREATE UNIQUE INDEX "attendances_student_class_date_null_subject_key"
ON "attendances" ("studentId", "classId", "date")
WHERE "subjectId" IS NULL;

CREATE UNIQUE INDEX "attendance_sessions_class_date_start_null_subject_key"
ON "attendance_sessions" ("classId", "date", "startTime")
WHERE "subjectId" IS NULL;

CREATE UNIQUE INDEX "attendance_corrections_one_pending_per_record_key"
ON "attendance_corrections" ("attendanceId")
WHERE "status" = 'PENDING';
