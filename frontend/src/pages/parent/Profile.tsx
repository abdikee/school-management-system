import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { User } from "@/types/api";

interface ProfileForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  occupation: string;
}

export function ParentProfile() {
  const queryClient = useQueryClient();

  const {
    data: profile,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getProfile(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileForm>({
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      address: "",
      occupation: "",
    },
  });

  // Populate form once profile loads
  useEffect(() => {
    if (profile) {
      reset({
        firstName: profile.firstName ?? "",
        lastName: profile.lastName ?? "",
        email: profile.email ?? "",
        phone: profile.phone ?? profile.parent?.phone ?? "",
        address: profile.parent?.address ?? "",
        occupation: profile.parent?.occupation ?? "",
      });
    }
  }, [profile, reset]);

  const updateMutation = useMutation({
    mutationFn: (data: ProfileForm) =>
      usersApi.updateProfile({
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || undefined,
      } as Partial<User>),
    onSuccess: () => {
      toast.success("Profile updated successfully.");
      queryClient.invalidateQueries({ queryKey: ["current-user"] });
    },
    onError: () => {
      toast.error("Failed to update profile. Please try again.");
    },
  });

  function onSubmit(data: ProfileForm) {
    updateMutation.mutate(data);
  }

  if (isLoading) return <LoadingState message="Loading profile..." />;
  if (error) {
    return (
      <ErrorState message="Failed to load your profile." onRetry={refetch} />
    );
  }

  const initials =
    `${profile?.firstName?.[0] ?? ""}${profile?.lastName?.[0] ?? ""}`.toUpperCase() || "P";

  return (
    <>
      <PageHeader
        title="My Profile"
        description="View and update your contact information."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Avatar card */}
        <Card className="lg:col-span-1 h-fit">
          <CardContent className="pt-6 flex flex-col items-center text-center gap-4">
            <Avatar className="h-24 w-24">
              <AvatarImage src={profile?.avatar ?? undefined} alt={profile?.firstName} />
              <AvatarFallback className="text-2xl bg-green-100 text-green-700">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-lg font-semibold text-gray-900">
                {profile?.firstName} {profile?.lastName}
              </p>
              <p className="text-sm text-gray-500">{profile?.email}</p>
              <p className="text-xs mt-1 uppercase tracking-wide text-gray-400">
                {profile?.role?.replace("_", " ")}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Edit form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Edit Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    {...register("firstName", { required: "First name is required" })}
                    className="mt-1"
                  />
                  {errors.firstName && (
                    <p className="text-xs text-red-600 mt-1">{errors.firstName.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    {...register("lastName", { required: "Last name is required" })}
                    className="mt-1"
                  />
                  {errors.lastName && (
                    <p className="text-xs text-red-600 mt-1">{errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  className="mt-1"
                  disabled
                  aria-describedby="email-hint"
                />
                <p id="email-hint" className="text-xs text-gray-400 mt-1">
                  Email cannot be changed here. Contact an administrator.
                </p>
              </div>

              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+251 ..."
                  {...register("phone")}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  rows={2}
                  placeholder="Your home address"
                  {...register("address")}
                  className="mt-1"
                  disabled
                  aria-describedby="address-hint"
                />
                <p id="address-hint" className="text-xs text-gray-400 mt-1">
                  Address updates are managed by the school registrar.
                </p>
              </div>

              <div>
                <Label htmlFor="occupation">Occupation</Label>
                <Input
                  id="occupation"
                  placeholder="Your occupation"
                  {...register("occupation")}
                  className="mt-1"
                  disabled
                  aria-describedby="occupation-hint"
                />
                <p id="occupation-hint" className="text-xs text-gray-400 mt-1">
                  Occupation is managed by the school registrar.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={!isDirty || isSubmitting || updateMutation.isPending}
                >
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    reset({
                      firstName: profile?.firstName ?? "",
                      lastName: profile?.lastName ?? "",
                      email: profile?.email ?? "",
                      phone: profile?.phone ?? profile?.parent?.phone ?? "",
                      address: profile?.parent?.address ?? "",
                      occupation: profile?.parent?.occupation ?? "",
                    })
                  }
                  disabled={!isDirty}
                >
                  Discard
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
