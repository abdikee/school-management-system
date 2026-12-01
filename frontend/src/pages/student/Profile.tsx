import { useQuery } from "@tanstack/react-query";
import { usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, GraduationCap, Phone, Users, Calendar, Hash } from "lucide-react";
import { formatDate } from "@/lib/utils";

export function StudentProfile() {
  const {
    data: profile,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });

  if (isLoading) return <LoadingState message="Loading profile..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load your profile. Please try again."
        onRetry={() => refetch()}
      />
    );
  }

  if (!profile) {
    return (
      <EmptyState
        title="No profile found"
        description="Your profile information is not available."
        illustration="users"
      />
    );
  }

  const student = profile.student ?? (profile as any).data?.student;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Your personal and academic information"
      />

      {/* Identity card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-5 w-5 text-green-600" />
            Personal Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoRow label="First Name" value={profile.firstName} />
            <InfoRow label="Last Name" value={profile.lastName} />
            <InfoRow label="Email" value={profile.email} />
            {profile.phone && <InfoRow label="Phone" value={profile.phone} />}
            <InfoRow
              label="Account Status"
              value={
                <Badge variant={profile.status === "ACTIVE" ? "default" : "secondary"}>
                  {profile.status}
                </Badge>
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Academic information */}
      {student && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-5 w-5 text-green-600" />
              Academic Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow
                label="Student ID"
                value={
                  <span className="flex items-center gap-1 font-mono text-sm">
                    <Hash className="h-3.5 w-3.5" />
                    {student.studentId}
                  </span>
                }
              />
              {student.gradeLevel && (
                <InfoRow label="Grade Level" value={student.gradeLevel.name} />
              )}
              {student.class && (
                <InfoRow label="Section / Class" value={student.class.name} />
              )}
              <InfoRow
                label="Enrollment Date"
                value={
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {student.enrollmentDate ? formatDate(student.enrollmentDate) : "—"}
                  </span>
                }
              />
              {student.gender && <InfoRow label="Gender" value={student.gender} />}
              {student.dateOfBirth && (
                <InfoRow label="Date of Birth" value={formatDate(student.dateOfBirth)} />
              )}
              {student.bloodGroup && (
                <InfoRow label="Blood Group" value={student.bloodGroup} />
              )}
              <InfoRow
                label="Status"
                value={
                  <Badge variant={student.status === "ACTIVE" ? "default" : "secondary"}>
                    {student.status}
                  </Badge>
                }
              />
            </div>
            {student.address && (
              <div className="mt-4 border-t pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Address
                </p>
                <p className="text-sm text-gray-900 dark:text-white">{student.address}</p>
              </div>
            )}
            {student.previousSchool && (
              <div className="mt-4 border-t pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Previous School
                </p>
                <p className="text-sm text-gray-900 dark:text-white">{student.previousSchool}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Contact / guardian */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5 text-green-600" />
            Guardian Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          {student?.parentId ? (
            <GuardianDetails parentId={student.parentId} />
          ) : (
            <EmptyState
              title="No guardian linked"
              description="Contact the registrar to link a guardian to your account."
              illustration="users"
              className="py-6"
            />
          )}
        </CardContent>
      </Card>

      {/* Contact info card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Phone className="h-5 w-5 text-green-600" />
            Contact Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoRow label="Email Address" value={profile.email} />
            <InfoRow label="Phone Number" value={profile.phone ?? "—"} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-0.5">
        {label}
      </p>
      <div className="text-sm text-gray-900 dark:text-white">{value ?? "—"}</div>
    </div>
  );
}

function GuardianDetails({ parentId }: { parentId: string }) {
  const { data: parent, isLoading } = useQuery({
    queryKey: ["parent", parentId],
    queryFn: () => usersApi.getParentById(parentId),
    enabled: !!parentId,
  });

  if (isLoading) return <LoadingState message="Loading guardian info..." size="sm" />;
  if (!parent) return <p className="text-sm text-gray-500">Guardian details unavailable.</p>;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <InfoRow label="Name" value={`${parent.user?.firstName ?? ""} ${parent.user?.lastName ?? ""}`.trim() || "—"} />
      <InfoRow label="Email" value={parent.user?.email ?? "—"} />
      <InfoRow label="Phone" value={parent.phone ?? parent.user?.phone ?? "—"} />
      {parent.occupation && <InfoRow label="Occupation" value={parent.occupation} />}
      {parent.address && <InfoRow label="Address" value={parent.address} />}
    </div>
  );
}
