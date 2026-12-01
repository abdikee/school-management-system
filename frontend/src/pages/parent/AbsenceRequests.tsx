import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils";
import type { Student, Parent } from "@/types/api";

interface AbsenceRequestForm {
  startDate: string;
  endDate: string;
  reason: string;
}

interface AbsenceRequest {
  id: string;
  studentId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  student?: Student;
}

export function ParentAbsenceRequests() {
  const [selectedChildId, setSelectedChildId] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AbsenceRequestForm>({
    defaultValues: { startDate: "", endDate: "", reason: "" },
  });

  const { data: currentUser } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getProfile(),
  });

  const { data: parentData, isLoading: parentLoading, error: parentError, refetch: refetchParent } = useQuery({
    queryKey: ["parent-data", currentUser?.id],
    queryFn: async () => {
      if (!currentUser) return null;
      const res = await usersApi.getParents({ search: "", take: 100 });
      const parent = res.data.find((p: Parent) => p.userId === currentUser.id);
      return parent;
    },
    enabled: !!currentUser,
  });

  const children: Student[] = parentData?.students || parentData?.children || [];

  useEffect(() => {
    if (children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const selectedChild = children.find((c: Student) => c.id === selectedChildId);

  // Past requests - absence requests are stored as attendance records with EXCUSED status.
  // The backend does not yet expose a dedicated absence-request endpoint, so we surface a
  // notice and show past EXCUSED attendance records as a proxy.
  const {
    data: excusedData,
    isLoading: excusedLoading,
    error: excusedError,
    refetch: refetchExcused,
  } = useQuery({
    queryKey: ["parent-absence-excused", selectedChildId, page, pageSize],
    queryFn: async () => {
      const { attendanceApi } = await import("@/services/api");
      return attendanceApi.getAttendances({
        studentId: selectedChildId,
        status: "EXCUSED",
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
    },
    enabled: !!selectedChildId,
  });

  // Submit mutation — sends a message to the homeroom teacher explaining the absence.
  // A dedicated absence-request endpoint is not yet available; we fall back to messaging.
  const submitMutation = useMutation({
    mutationFn: async (data: AbsenceRequestForm) => {
      if (!selectedChild) throw new Error("No child selected");
      const { communicationApi } = await import("@/services/api");
      const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();
      const body =
        `Absence request for ${childName}\n` +
        `From: ${data.startDate}\n` +
        `To: ${data.endDate}\n\n` +
        `Reason: ${data.reason}`;

      // Send to school admin (requires a known recipient; using "school" as a placeholder
      // since the backend does not yet expose a dedicated absence-request endpoint).
      // We send the message to the student's homeroom teacher if available.
      const homeroomTeacherId =
        selectedChild.class?.homeroomTeacher?.userId ?? undefined;

      if (!homeroomTeacherId) {
        throw new Error(
          "Could not determine homeroom teacher. Please contact the school directly."
        );
      }

      return communicationApi.sendMessage({
        recipientId: homeroomTeacherId,
        subject: `Absence Request – ${childName} (${data.startDate} to ${data.endDate})`,
        body,
      });
    },
    onSuccess: () => {
      toast.success("Absence request submitted successfully.");
      reset();
      queryClient.invalidateQueries({ queryKey: ["parent-absence-excused", selectedChildId] });
    },
    onError: (err: any) => {
      toast.error(err?.message ?? "Failed to submit absence request.");
    },
  });

  function onSubmit(data: AbsenceRequestForm) {
    submitMutation.mutate(data);
  }

  if (parentLoading) return <LoadingState message="Loading your children..." />;
  if (parentError) {
    return (
      <ErrorState message="Failed to load children." onRetry={refetchParent} />
    );
  }

  if (!selectedChild) {
    return (
      <>
        <PageHeader title="Absence Requests" description="Submit and track absence explanations for your children." />
        <EmptyState
          title="No children linked"
          description="Your account has no linked students. Contact the school administrator."
          illustration="users"
        />
      </>
    );
  }

  const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();

  const excusedRecords: any[] = excusedData?.data ?? [];
  const total: number = excusedData?.meta?.total ?? excusedRecords.length;

  const columns: Column<any>[] = [
    {
      key: "date",
      header: "Date",
      accessor: (row) => formatDate(row.date),
    },
    {
      key: "notes",
      header: "Reason / Notes",
      accessor: (row) => row.notes ?? "—",
    },
    {
      key: "status",
      header: "Status",
      accessor: () => <Badge variant="secondary">Excused</Badge>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Absence Requests"
        description={`Submit absence explanations and view past records for ${childName}`}
        action={
          children.length > 1 ? (
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child: Student) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.user?.firstName} {child.user?.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />

      {/* Submission Form */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Submit Absence Explanation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-xl">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  {...register("startDate", { required: "Start date is required" })}
                  className="mt-1"
                />
                {errors.startDate && (
                  <p className="text-xs text-red-600 mt-1">{errors.startDate.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  {...register("endDate", { required: "End date is required" })}
                  className="mt-1"
                />
                {errors.endDate && (
                  <p className="text-xs text-red-600 mt-1">{errors.endDate.message}</p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                rows={4}
                placeholder="Explain the reason for the absence..."
                {...register("reason", {
                  required: "Reason is required",
                  minLength: { value: 10, message: "Please provide at least 10 characters." },
                })}
                className="mt-1"
              />
              {errors.reason && (
                <p className="text-xs text-red-600 mt-1">{errors.reason.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || submitMutation.isPending}
              className="w-full sm:w-auto"
            >
              {submitMutation.isPending ? "Submitting..." : "Submit Request"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Past Excused Records */}
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Past Excused Records</h2>

      {excusedLoading ? (
        <LoadingState message="Loading records..." />
      ) : excusedError ? (
        <ErrorState message="Failed to load records." onRetry={refetchExcused} />
      ) : excusedRecords.length === 0 ? (
        <EmptyState
          title="No excused records"
          description="No past excused absence records were found for this student."
          illustration="calendar"
        />
      ) : (
        <DataTable
          data={excusedRecords}
          columns={columns}
          keyExtractor={(row) => row.id}
          loading={excusedLoading}
          emptyMessage="No records found."
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: () => {},
          }}
        />
      )}
    </>
  );
}
