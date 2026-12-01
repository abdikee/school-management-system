import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { communicationApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types/api";

export function ParentAnnouncements() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const pageSize = 20;

  const {
    data: announcementsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["parent-announcements-page", search, page, pageSize],
    queryFn: () =>
      communicationApi.getAnnouncementsForUser({
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
  });

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const announcements: Announcement[] = announcementsData?.data ?? [];
  const filtered = search
    ? announcements.filter(
        (a) =>
          a.title.toLowerCase().includes(search.toLowerCase()) ||
          a.body?.toLowerCase().includes(search.toLowerCase())
      )
    : announcements;

  const priorityColor = (roles: string[]) => {
    if (roles.includes("PARENT") || roles.includes("STUDENT")) return "default";
    return "secondary";
  };

  return (
    <>
      <PageHeader
        title="Announcements"
        description="School-wide and class announcements relevant to you and your children."
      />

      <div className="mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search announcements..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-10"
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading announcements..." />
      ) : error ? (
        <ErrorState message="Failed to load announcements." onRetry={refetch} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No announcements"
          description="There are no announcements available at this time."
          illustration="inbox"
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((announcement) => {
            const isExpanded = expandedIds.has(announcement.id);
            return (
              <Card key={announcement.id}>
                <CardContent className="pt-4">
                  <div
                    className="flex items-start justify-between gap-4 cursor-pointer select-none"
                    onClick={() => toggleExpand(announcement.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") toggleExpand(announcement.id);
                    }}
                    aria-expanded={isExpanded}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900 truncate">{announcement.title}</h3>
                        <Badge variant={priorityColor(announcement.targetRoles)}>
                          {announcement.targetRoles?.join(", ") || "All"}
                        </Badge>
                        {announcement.targetClass && (
                          <Badge variant="outline">{announcement.targetClass.name}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {announcement.publishedAt
                          ? formatDate(announcement.publishedAt)
                          : formatDate(announcement.createdAt)}
                        {announcement.author &&
                          ` • ${announcement.author.firstName} ${announcement.author.lastName}`}
                      </p>
                    </div>
                    <span className="flex-shrink-0 text-gray-400">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <p className="text-sm text-gray-700 whitespace-pre-line">{announcement.body}</p>
                      {announcement.expiresAt && (
                        <p className="mt-2 text-xs text-gray-400">
                          Expires: {formatDate(announcement.expiresAt)}
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && !error && (announcementsData?.meta?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-between mt-6">
          <span className="text-sm text-gray-500">
            Page {page} of {announcementsData!.meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPage((p) =>
                  Math.min(announcementsData!.meta.totalPages, p + 1)
                )
              }
              disabled={page === (announcementsData?.meta?.totalPages ?? 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
