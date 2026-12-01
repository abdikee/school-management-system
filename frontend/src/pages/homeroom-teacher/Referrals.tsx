import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface ReferralRow {
  id: string;
  student: string;
  reason: string;
  referredTo: string;
  date: string;
  status: string;
}

const columns: Column<ReferralRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "reason", header: "Reason" },
  { key: "referredTo", header: "Referred To" },
  { key: "date", header: "Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "resolved" ? "approved" : value === "open" ? "active" : "pending"}
        label={value}
      />
    ),
  },
];

export function HomeroomReferrals() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Referrals"
        description="Referrals made for students in your homeroom"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> Add Referral
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No referrals recorded"
      />
    </div>
  );
}
