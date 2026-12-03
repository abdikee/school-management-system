CREATE UNIQUE INDEX "attendances_student_class_date_null_subject_key"
ON "attendances" ("student_id", "class_id", "date")
WHERE "subject_id" IS NULL;

CREATE UNIQUE INDEX "attendance_sessions_class_date_start_null_subject_key"
ON "attendance_sessions" ("class_id", "date", "start_time")
WHERE "subject_id" IS NULL;

CREATE UNIQUE INDEX "attendance_corrections_one_pending_per_record_key"
ON "attendance_corrections" ("attendance_id")
WHERE "status" = 'PENDING';
