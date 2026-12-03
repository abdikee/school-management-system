ALTER TABLE "assessments"
ADD COLUMN "gradingPolicyVersionId" TEXT;

CREATE INDEX "assessments_gradingPolicyVersionId_idx"
ON "assessments"("gradingPolicyVersionId");

ALTER TABLE "assessments"
ADD CONSTRAINT "assessments_gradingPolicyVersionId_fkey"
FOREIGN KEY ("gradingPolicyVersionId") REFERENCES "grading_policy_versions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
