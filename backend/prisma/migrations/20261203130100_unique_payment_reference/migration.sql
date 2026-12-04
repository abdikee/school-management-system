DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "payments"
        WHERE "reference" IS NOT NULL
        GROUP BY "reference"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate payment references must be resolved before applying this migration';
    END IF;
END $$;

CREATE UNIQUE INDEX "payments_reference_key"
ON "payments"("reference");
