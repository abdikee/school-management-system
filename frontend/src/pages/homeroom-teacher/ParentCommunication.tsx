import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { usersApi, communicationApi } from "@/services/api";
import { MessageSquare } from "lucide-react";

interface ParentRow {
  id: string;
  parentName: string;
  linkedStudent: string;
  lastContact: string;
  userId: string;
}

export function HomeroomParentCommunication() {
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [selectedParent, setSelectedParent] = useState<ParentRow | null>(null);
  const [messageBody, setMessageBody] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["homeroom-parent-communication"],
    queryFn: () => usersApi.getParents({ take: 100 }),
  });

  const sendMutation = useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: string }) =>
      communicationApi.sendMessage({ recipientId: userId, body }),
    onSuccess: () => {
      toast.success("Message sent");
      setSendDialogOpen(false);
      setMessageBody("");
      setSelectedParent(null);
    },
    onError: () => toast.error("Failed to send message"),
  });

  const columns: Column<ParentRow>[] = [
    { key: "parentName", header: "Parent Name", sortable: true },
    { key: "linkedStudent", header: "Linked Student", sortable: true },
    { key: "lastContact", header: "Last Contact", sortable: true },
  ];

  const rows: ParentRow[] = (data?.data ?? []).map((p: any) => ({
    id: p.id,
    userId: p.user?.id ?? p.userId ?? p.id,
    parentName: `${p.user?.firstName ?? p.firstName ?? ""} ${p.user?.lastName ?? p.lastName ?? ""}`.trim(),
    linkedStudent: p.parentStudents?.[0]
      ? `${p.parentStudents[0].student?.user?.firstName ?? ""} ${p.parentStudents[0].student?.user?.lastName ?? ""}`.trim()
      : "—",
    lastContact: "—",
  }));

  if (isLoading) return <LoadingState message="Loading parent contacts..." />;
  if (error) return <ErrorState message="Failed to load parents" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Communication"
        description="Send messages to parents of students in your homeroom"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No parents found"
          description="Parent contact information will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search parents..."
          emptyMessage="No parents found"
          actions={(row) => (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedParent(row);
                setSendDialogOpen(true);
              }}
            >
              <MessageSquare className="h-4 w-4 mr-1" /> Message
            </Button>
          )}
        />
      )}

      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Message to {selectedParent?.parentName}</DialogTitle>
          </DialogHeader>
          <textarea
            className="w-full min-h-[120px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-y"
            placeholder="Type your message..."
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selectedParent) return;
                sendMutation.mutate({ userId: selectedParent.userId, body: messageBody });
              }}
              disabled={!messageBody.trim() || sendMutation.isPending}
            >
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
