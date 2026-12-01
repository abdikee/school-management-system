import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { communicationApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell, ChevronDown, ChevronUp } from "lucide-react";
import type { Announcement } from "@/types/api";

const priorityConfig: Record<string, { label: string; variant: "default" | "destructive" | "secondary" | "outline" }> = {
  HIGH: { label: "High", variant: "destructive" },
  MEDIUM: { label: "Medium", variant: "secondary" },
  LOW: { label: "Low", variant: "outline" },
};

export function StudentAnnouncements() {
  const {
    data: announcementsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["student-announcements"],
    queryFn: () => communicationApi.getAnnouncementsForUser({ take: 50 }),
  });

  if (isLoading) return <LoadingState message="Loading announcements..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load announcements. Please try again."
        onRetry={() => refetch()}
      />
    );
  }

  const announcements: Announcement[] = announcementsData?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="School-wide announcements and notices"
      />

      {announcements.length === 0 ? (
        <EmptyState
          title="No announcements"
          description="School announcements will appear here when published."
          illustration="inbox"
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <AnnouncementCard key={announcement.id} announcement={announcement} />
          ))}
        </div>
      )}
    </div>
  );
}

function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  const [expanded, setExpanded] = useState(false);

  const priority: string = (announcement as any).priority ?? "LOW";
  const pCfg = priorityConfig[priority] ?? priorityConfig.LOW;

  const dateLabel = new Date(announcement.createdAt).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });
  const timeLabel = new Date(announcement.createdAt).toLocaleTimeString(undefined, {
    timeStyle: "short",
  });

  return (
    <Card className="transition-shadow hover:shadow-sm">
      <CardHeader className="pb-2">
        <button
          className="flex w-full items-start justify-between gap-4 text-left"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 shrink-0 rounded-full bg-green-100 dark:bg-green-900/30 p-1.5">
              <Bell className="h-4 w-4 text-green-600" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 dark:text-white truncate">
                {announcement.title}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <time className="text-xs text-gray-500">
                  {dateLabel} · {timeLabel}
                </time>
                <Badge variant={pCfg.variant} className="text-[11px] px-1.5 py-0">
                  {pCfg.label}
                </Badge>
              </div>
            </div>
          </div>
          <span className="shrink-0 text-gray-400 mt-0.5">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 pb-4">
          <div className="pl-10">
            <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {announcement.body}
            </p>
            {(announcement as any).expiresAt && (
              <p className="text-xs text-gray-400 mt-3">
                Expires:{" "}
                {new Date((announcement as any).expiresAt).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                })}
              </p>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
