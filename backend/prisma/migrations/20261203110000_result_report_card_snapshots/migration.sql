ALTER TABLE "report_cards"
ADD COLUMN "resultSnapshot" JSONB,
ADD COLUMN "teacherComment" TEXT,
ADD COLUMN "principalComment" TEXT;
