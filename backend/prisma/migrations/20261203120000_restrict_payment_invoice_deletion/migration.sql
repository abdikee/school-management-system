ALTER TABLE "payments" DROP CONSTRAINT "payments_invoiceId_fkey";

ALTER TABLE "payments"
ADD CONSTRAINT "payments_invoiceId_fkey"
FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
