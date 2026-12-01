import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";

interface AnyRow {
  id: string;
  name: string;
  code?: string;
  status?: string;
  extra?: string;
}

export function AcademicDirectorConfig() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const academicYearsQuery = useQuery({
    queryKey: ["academic-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const gradeLevelsQuery = useQuery({
    queryKey: ["grade-levels", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const departmentsQuery = useQuery({
    queryKey: ["departments", schoolId],
    queryFn: () => academicApi.getDepartments(schoolId),
    enabled: !!schoolId,
  });

  const baseColumns: Column<AnyRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "code", header: "Code", sortable: true },
    { key: "status", header: "Status" },
  ];

  const mapToRows = (items: any[]): AnyRow[] =>
    items.map((item) => ({
      id: item.id,
      name: item.name ?? item.year ?? "—",
      code: item.code ?? item.level ?? "—",
      status: item.isActive ? "Active" : item.isCurrent ? "Current" : "—",
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Configuration"
        description="View academic years, semesters, grade levels, sections, subjects, and departments"
      />

      <Tabs defaultValue="years">
        <TabsList className="flex-wrap">
          <TabsTrigger value="years">Academic Years</TabsTrigger>
          <TabsTrigger value="grades">Grade Levels</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
        </TabsList>

        <TabsContent value="years" className="mt-4">
          {academicYearsQuery.isLoading ? (
            <LoadingState message="Loading academic years..." />
          ) : academicYearsQuery.error ? (
            <ErrorState message="Failed to load academic years" />
          ) : (
            <DataTable
              data={mapToRows(academicYearsQuery.data?.data ?? [])}
              columns={baseColumns}
              keyExtractor={(r) => r.id}
              emptyMessage="No academic years found"
            />
          )}
        </TabsContent>

        <TabsContent value="grades" className="mt-4">
          {gradeLevelsQuery.isLoading ? (
            <LoadingState message="Loading grade levels..." />
          ) : gradeLevelsQuery.error ? (
            <ErrorState message="Failed to load grade levels" />
          ) : (
            <DataTable
              data={mapToRows(gradeLevelsQuery.data?.data ?? [])}
              columns={baseColumns}
              keyExtractor={(r) => r.id}
              emptyMessage="No grade levels found"
            />
          )}
        </TabsContent>

        <TabsContent value="departments" className="mt-4">
          {departmentsQuery.isLoading ? (
            <LoadingState message="Loading departments..." />
          ) : departmentsQuery.error ? (
            <ErrorState message="Failed to load departments" />
          ) : (
            <DataTable
              data={mapToRows(departmentsQuery.data?.data ?? [])}
              columns={baseColumns}
              keyExtractor={(r) => r.id}
              emptyMessage="No departments found"
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
