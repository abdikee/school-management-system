import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";
import { ShieldCheck } from "lucide-react";

interface GuardianRow {
  id: string;
  name: string;
  relationship: string;
  studentsLinked: number;
  verificationStatus: string;
  contact: string;
}

export function RegistrarGuardians() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-guardians"],
    queryFn: () => usersApi.getParents({ take: 100 }),
  });

  const verifyMutation = useMutation({
    mutationFn: (id: string) => usersApi.updateParent(id, { isVerified: true } as any),
    onSuccess: () => {
      toast.success("Guardian verified");
      queryClient.invalidateQueries({ queryKey: ["registrar-guardians"] });
    },
    onError: () => toast.error("Failed to verify guardian"),
  });

  const columns: Column<GuardianRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "relationship", header: "Relationship", sortable: true },
    { key: "studentsLinked", header: "Students Linked", align: "center" },
    {
      key: "verificationStatus",
      header: "Verification Status",
      render: (value) => (
        <StatusBadge
          status={value === "verified" ? "approved" : "pending"}
          label={value}
        />
      ),
    },
    { key: "contact", header: "Contact" },
  ];

  const rows: GuardianRow[] = (data?.data ?? []).map((p: any) => ({
    id: p.id,
    name: `${p.user?.firstName ?? p.firstName ?? ""} ${p.user?.lastName ?? p.lastName ?? ""}`.trim(),
    relationship: p.parentStudents?.[0]?.relationship ?? "Guardian",
    studentsLinked: p.parentStudents?.length ?? 0,
    verificationStatus: (p as any).isVerified ? "verified" : "pending",
    contact: p.user?.phone ?? p.phone ?? "—",
  }));

  if (isLoading) return <LoadingState message="Loading guardians..." />;
  if (error) return <ErrorState message="Failed to load guardians" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guardians"
        description="Manage and verify parent/guardian accounts"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No guardians found"
          description="Registered guardian accounts will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search guardians..."
          emptyMessage="No guardians found"
          actions={(row) => (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-200 hover:bg-green-50"
              onClick={() => verifyMutation.mutate(row.id)}
              disabled={row.verificationStatus === "verified"}
            >
              <ShieldCheck className="h-4 w-4 mr-1" />
              {row.verificationStatus === "verified" ? "Verified" : "Verify"}
            </Button>
          )}
        />
      )}
    </div>
  );
}
