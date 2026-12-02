-- AddColumn guardian verification fields to parent_students
ALTER TABLE "parent_students" ADD COLUMN IF NOT EXISTS "is_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "parent_students" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3);
ALTER TABLE "parent_students" ADD COLUMN IF NOT EXISTS "verified_by_id" TEXT;
ALTER TABLE "parent_students" ADD COLUMN IF NOT EXISTS "verification_notes" TEXT;
ALTER TABLE "parent_students" ADD COLUMN IF NOT EXISTS "relationship_history" JSONB;
