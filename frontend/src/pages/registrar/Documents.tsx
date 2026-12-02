import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usersApi } from "@/services/api";
import type { AdmissionApplication, AdmissionDocument } from "@/types/api";
import { FileText, Search, Eye, CheckCircle, XCircle } from "lucide-react";

export function RegistrarDocuments() {
  const [search, setSearch] = useState("");
  const [viewApp, setViewApp] = useState<AdmissionApplication | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admissions-with-docs", search],
    queryFn: () => usersApi.getAdmissions({ take: 100, search: search || undefined, status: "SUBMITTED" }),
  });

  // Also fetch approved apps that might have docs to verify
  const { data: approvedData } = useQuery({
    queryKey: ["admissions-approved-docs"],
    queryFn: () => usersApi.getAdmissions({ take: 100, status: "APPROVED" }),
  });

  const allApps = [...(data?.data ?? []), ...(approvedData?.data ?? [])];

  interface DocRow {
    id: string;
    appNo: string;
    studentName: string;
    docCount: number;
    verifiedCount: number;
    status: string;
  }

  const rows: DocRow[] = allApps.map(app => ({
    id: app.id,
    appNo: app.applicationNo,
    studentName: `${app.firstName} ${app.lastName}`,
    docCount: app.documents?.length ?? 0,
    verifiedCount: app.documents?.filter(d => d.isVerified).length ?? 0,
    status: app.status,
  }));

  const docColumns: Column<DocRow>[] = [
    { key: "appNo", header: "Application #", render: v => <span className="font-mono text-xs font-medium">{v}</span> },
    { key: "studentName", header: "Student", sortable: true },
    {
      key: "docCount", header: "Documents",
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-gray-400" />
          <span>{row.verifiedCount}/{row.docCount} verified</span>
        </div>
      ),
    },
    {
      key: "status", header: "App Status",
      render: v => <StatusBadge status={v === "APPROVED" ? "approved" : v === "SUBMITTED" ? "info" : "pending"} label={v.replace("_"," ")} />,
    },
  ];

  const docDetailColumns: Column<AdmissionDocument>[] = [
    { key: "documentType", header: "Type" },
    { key: "fileName", header: "File Name" },
    { key: "fileSize", header: "Size", render: v => `${Math.round(v / 1024)} KB` },
    {
      key: "isVerified", header: "Verified",
      render: v => v
        ? <span className="flex items-center gap-1 text-green-600 text-xs"><CheckCircle className="h-3 w-3" />Yes</span>
        : <span className="flex items-center gap-1 text-gray-400 text-xs"><XCircle className="h-3 w-3" />No</span>,
    },
    { key: "verifiedAt", header: "Verified At", render: v => v ? new Date(v).toLocaleDateString() : "—" },
  ];

  if (isLoading) return <LoadingState message="Loading documents…" />;
  if (error) return <ErrorState message="Failed to load documents" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Documents"
        description="Review and verify admission application documents"
      />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input placeholder="Search by name or app #…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No documents to review"
          description="Documents submitted with applications will appear here"
          illustration="inbox"
        />
      ) : (
        <DataTable
          data={rows} columns={docColumns} keyExtractor={r => r.id}
          emptyMessage="No documents found"
          actions={row => (
            <Button size="sm" variant="ghost" onClick={() => {
              const app = allApps.find(a => a.id === row.id);
              if (app) setViewApp(app);
            }}>
              <Eye className="h-4 w-4" />
            </Button>
          )}
        />
      )}

      <Dialog open={!!viewApp} onOpenChange={o => !o && setViewApp(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Documents — {viewApp?.applicationNo} ({viewApp?.firstName} {viewApp?.lastName})</DialogTitle>
          </DialogHeader>
          {(viewApp?.documents?.length ?? 0) === 0 ? (
            <EmptyState title="No documents" description="No documents were submitted with this application" illustration="inbox" />
          ) : (
            <DataTable
              data={viewApp?.documents ?? []} columns={docDetailColumns} keyExtractor={r => r.id}
              emptyMessage="No documents"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
