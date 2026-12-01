import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usersApi } from "@/services/api";
import type { Student, Parent, PaginatedResponse } from "@/types/api";

// Query keys
export const admissionsKeys = {
  all: ["admissions"] as const,
  applications: (params?: Record<string, any>) => [...admissionsKeys.all, "applications", params] as const,
  application: (id: string) => [...admissionsKeys.all, "application", id] as const,
  students: (params?: Record<string, any>) => [...admissionsKeys.all, "students", params] as const,
  student: (id: string) => [...admissionsKeys.all, "student", id] as const,
  enrollments: (params?: Record<string, any>) => [...admissionsKeys.all, "enrollments", params] as const,
  guardians: (params?: Record<string, any>) => [...admissionsKeys.all, "guardians", params] as const,
  guardian: (id: string) => [...admissionsKeys.all, "guardian", id] as const,
  documents: (studentId: string) => [...admissionsKeys.all, "documents", studentId] as const,
  statistics: (params?: Record<string, any>) => [...admissionsKeys.all, "statistics", params] as const,
};

// Note: These hooks assume backend endpoints exist for admissions workflow
// If endpoints don't exist yet, they will need to be added to the backend

// ============================================
// APPLICATION QUERIES & MUTATIONS
// ============================================

export const useAdmissionApplications = (params?: {
  skip?: number;
  take?: number;
  status?: string;
  academicYearId?: string;
  gradeLevelId?: string;
  search?: string;
  role?: string;
}) => {
  return useQuery({
    queryKey: admissionsKeys.applications(params),
    queryFn: () => usersApi.getStudents({ ...params, role: "STUDENT", status: "PENDING" }),
    staleTime: 2 * 60 * 1000,
  });
};

export const useAdmissionApplication = (id: string) => {
  return useQuery({
    queryKey: admissionsKeys.application(id),
    queryFn: () => usersApi.getStudentById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useReviewAdmissionApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: "APPROVED" | "REJECTED"; notes?: string } }) =>
      usersApi.updateStudent(id, { status: data.status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.applications() });
    },
  });
};

// ============================================
// STUDENT QUERIES & MUTATIONS
// ============================================

export const useAdmissionStudents = (params?: {
  skip?: number;
  take?: number;
  classId?: string;
  gradeLevelId?: string;
  search?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: admissionsKeys.students(params),
    queryFn: () => usersApi.getStudents(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useAdmissionStudent = (id: string) => {
  return useQuery({
    queryKey: admissionsKeys.student(id),
    queryFn: () => usersApi.getStudentById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useAdmissionCreateStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => usersApi.createStudent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
    },
  });
};

export const useAdmissionUpdateStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Student> }) =>
      usersApi.updateStudent(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.student(id) });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
    },
  });
};

export const useAdmissionEnrollStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ studentId, classId }: { studentId: string; classId: string }) =>
      usersApi.enrollStudent(studentId, classId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.enrollments() });
    },
  });
};

export const useAdmissionTransferStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ studentId, classId }: { studentId: string; classId: string }) =>
      usersApi.transferStudent(studentId, classId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.enrollments() });
    },
  });
};

// ============================================
// ENROLLMENT QUERIES
// ============================================

export const useEnrollments = (params?: {
  skip?: number;
  take?: number;
  studentId?: string;
  classId?: string;
  academicYearId?: string;
}) => {
  return useQuery({
    queryKey: admissionsKeys.enrollments(params),
    queryFn: () => usersApi.getStudents({ ...params, classId: params?.classId }),
    staleTime: 2 * 60 * 1000,
  });
};

// ============================================
// GUARDIAN QUERIES & MUTATIONS
// ============================================

export const useGuardians = (params?: {
  skip?: number;
  take?: number;
  search?: string;
}) => {
  return useQuery({
    queryKey: admissionsKeys.guardians(params),
    queryFn: () => usersApi.getParents(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useGuardian = (id: string) => {
  return useQuery({
    queryKey: admissionsKeys.guardian(id),
    queryFn: () => usersApi.getParentById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateGuardian = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => usersApi.createParent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.guardians() });
    },
  });
};

export const useUpdateGuardian = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Parent> }) =>
      usersApi.updateParent(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.guardian(id) });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.guardians() });
    },
  });
};

export const useLinkGuardianToStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ parentId, data }: { parentId: string; data: { studentId: string; relationship: string; isPrimary?: boolean } }) =>
      usersApi.linkParentToStudent(parentId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.guardians() });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
    },
  });
};

export const useUnlinkGuardianFromStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ parentId, studentId }: { parentId: string; studentId: string }) =>
      usersApi.unlinkParentFromStudent(parentId, studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.guardians() });
      queryClient.invalidateQueries({ queryKey: admissionsKeys.students() });
    },
  });
};

// ============================================
// DOCUMENTS
// ============================================

export const useStudentDocuments = (studentId: string) => {
  return useQuery({
    queryKey: admissionsKeys.documents(studentId),
    queryFn: () => usersApi.getStudentById(studentId).then(s => s.documents || []),
    enabled: !!studentId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useUploadDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ studentId, data }: { studentId: string; data: any[] }) =>
      usersApi.updateStudent(studentId, { documents: data }), // Placeholder
    onSuccess: (_, { studentId }) => {
      queryClient.invalidateQueries({ queryKey: admissionsKeys.documents(studentId) });
    },
  });
};

// ============================================
// STATISTICS
// ============================================

export const useAdmissionStatistics = (params?: {
  academicYearId?: string;
  gradeLevelId?: string;
}) => {
  return useQuery({
    queryKey: admissionsKeys.statistics(params),
    queryFn: () => usersApi.getStudents({ ...params, status: "PENDING" }).then(r => ({
      total: r.meta.total,
      pending: r.meta.total,
      approved: 0, // Would need separate endpoint
      rejected: 0, // Would need separate endpoint
      byGrade: [], // Would need aggregation
    })),
    staleTime: 5 * 60 * 1000,
  });
};