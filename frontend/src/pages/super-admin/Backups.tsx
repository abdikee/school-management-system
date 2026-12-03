import { AlertTriangle, Archive, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function SuperAdminBackups() {
  return (
    <div className="space-y-6">
      <PageHeader title="Backups and Restore" description="Database backup status and recovery readiness" />
      <section className="max-w-3xl space-y-4 rounded-lg border border-amber-300 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
        <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" /><div><h2 className="font-semibold">Backup operations are not configured</h2><p className="mt-1 text-sm text-muted-foreground">This application has no backup provider, backup history store, encryption key management, or restore workflow. No backup has been started from this screen.</p></div></div>
      </section>
      <section className="max-w-3xl rounded-lg border bg-card p-6">
        <div className="mb-3 flex items-center gap-2"><Archive className="h-5 w-5" /><h2 className="font-semibold">Required before enabling this page</h2></div>
        <ul className="list-disc space-y-2 pl-6 text-sm text-muted-foreground">
          <li>Configure scheduled PostgreSQL backups with encryption and off-host retention.</li>
          <li>Record backup timestamps, completion status, size, and storage location without exposing credentials.</li>
          <li>Define retention, recovery point objective, and recovery time objective.</li>
          <li>Run and document a restore test against a clean database before offering restore controls.</li>
          <li>Restrict backup download and restore operations to an audited operational workflow.</li>
        </ul>
        <Button variant="link" asChild className="mt-4 h-auto p-0"><Link to="/super-admin/health">Review system health <ExternalLink className="ml-1 h-3 w-3" /></Link></Button>
      </section>
    </div>
  );
}
