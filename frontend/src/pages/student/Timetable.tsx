import { useQuery } from "@tanstack/react-query";
import { academicApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { TimetableEntry } from "@/types/api";
import { Calendar } from "lucide-react";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
const DAY_INDICES = [1, 2, 3, 4, 5]; // 1=Mon … 5=Fri (backend uses numeric dayOfWeek)

// Build up to 8 period slots from whatever entries exist for a day
function getPeriodSlots(entries: TimetableEntry[]): TimetableEntry[] {
  return [...entries].sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function StudentTimetable() {
  // Need the student's classId first
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });

  const classId = profile?.student?.classId ?? (profile as any)?.data?.student?.classId;

  const {
    data: timetableData,
    isLoading: timetableLoading,
    isError: timetableError,
    refetch: refetchTimetable,
  } = useQuery({
    queryKey: ["student-timetable", classId],
    queryFn: () => academicApi.getTimetable(classId!),
    enabled: !!classId,
  });

  const isLoading = profileLoading || (!!classId && timetableLoading);
  const isError = profileError || timetableError;

  if (isLoading) return <LoadingState message="Loading timetable..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load your timetable. Please try again."
        onRetry={() => {
          refetchProfile();
          refetchTimetable();
        }}
      />
    );
  }

  if (!classId) {
    return (
      <>
        <PageHeader title="Timetable" description="Your weekly class schedule" />
        <EmptyState
          title="Not enrolled in a class"
          description="You are not currently assigned to a class. Contact the registrar."
          illustration="calendar"
        />
      </>
    );
  }

  const entries: TimetableEntry[] = Array.isArray(timetableData)
    ? timetableData
    : (timetableData as any)?.data ?? [];

  if (entries.length === 0) {
    return (
      <>
        <PageHeader title="Timetable" description="Your weekly class schedule" />
        <EmptyState
          title="No timetable entries"
          description="Your timetable has not been set up yet. Check back later."
          illustration="calendar"
        />
      </>
    );
  }

  // Group by dayOfWeek
  const byDay: Record<number, TimetableEntry[]> = {};
  DAY_INDICES.forEach((d) => (byDay[d] = []));
  entries.forEach((e) => {
    if (byDay[e.dayOfWeek]) byDay[e.dayOfWeek].push(e);
  });

  // Collect all unique time slots (sorted)
  const allTimes = Array.from(
    new Set(entries.map((e) => e.startTime))
  ).sort();

  const publishedVersion = entries.find((e) => e.timetable)?.timetable;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader
          title="Timetable"
          description="Your weekly class schedule"
        />
        {publishedVersion && (
          <Badge variant="outline" className="border-green-300 text-green-700 dark:text-green-300">
            Published Timetable v{publishedVersion.version} — {publishedVersion.name}
          </Badge>
        )}
      </div>

      {/* Grid table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-5 w-5 text-green-600" />
            Weekly Schedule
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-24">
                  Time
                </th>
                {DAYS.map((day) => (
                  <th
                    key={day}
                    className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {allTimes.map((time) => (
                <tr key={time} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-500 whitespace-nowrap">
                    {formatTime(time)}
                  </td>
                  {DAY_INDICES.map((dayIdx) => {
                    const slot = byDay[dayIdx].find((e) => e.startTime === time);
                    return (
                      <td key={dayIdx} className="px-4 py-3">
                        {slot ? (
                          <TimetableCell entry={slot} />
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Card-based view for small screens, hidden on large */}
      <div className="lg:hidden space-y-4">
        {DAYS.map((day, i) => {
          const dayEntries = getPeriodSlots(byDay[DAY_INDICES[i]]);
          if (dayEntries.length === 0) return null;
          return (
            <Card key={day}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">{day}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {dayEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 rounded-lg border p-3">
                    <div className="text-xs text-gray-500 whitespace-nowrap mt-0.5 w-20">
                      {formatTime(entry.startTime)}<br />
                      <span className="text-gray-400">{formatTime(entry.endTime)}</span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white text-sm">
                        {entry.subject?.name ?? "Subject"}
                      </p>
                      {entry.teacher && (
                        <p className="text-xs text-gray-500">
                          {entry.teacher.user?.firstName} {entry.teacher.user?.lastName}
                        </p>
                      )}
                      {entry.room && (
                        <p className="text-xs text-gray-400">Room {entry.room}</p>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function TimetableCell({ entry }: { entry: TimetableEntry }) {
  return (
    <div className="rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 px-2 py-1.5 min-w-[110px]">
      <p className="font-medium text-green-800 dark:text-green-200 text-xs leading-tight">
        {entry.subject?.name ?? "Subject"}
      </p>
      {entry.teacher && (
        <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
          {entry.teacher.user?.firstName} {entry.teacher.user?.lastName}
        </p>
      )}
      <div className="flex items-center gap-1 mt-1">
        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-green-300 text-green-700">
          {formatTime(entry.startTime)} – {formatTime(entry.endTime)}
        </Badge>
        {entry.room && (
          <span className="text-[10px] text-gray-400">Rm {entry.room}</span>
        )}
      </div>
    </div>
  );
}

function formatTime(time: string): string {
  if (!time) return "";
  const [h, m] = time.split(":");
  const hour = parseInt(h, 10);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${displayHour}:${m} ${suffix}`;
}
