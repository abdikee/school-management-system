import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gradesApi } from "@/services/api";
import type { AssessmentType, Assessment, Grade, GradeSummary, Subject } from "@/types/api";

// Query keys
export const gradesKeys = {
  all: ["grades"] as const,
  assessmentTypes: (params?: Record<string, any>) => [...gradesKeys.all, "assessment-types", params] as const,
  assessmentType: (id: string) => [...gradesKeys.all, "assessment-type", id] as const,
  assessments: (params?: Record<string, any>) => [...gradesKeys.all, "assessments", params] as const,
  assessment: (id: string) => [...gradesKeys.all, "assessment", id] as const,
  grades: (params?: Record<string, any>) => [...gradesKeys.all, "grades", params] as const,
  grade: (id: string) => [...gradesKeys.all, "grade", id] as const,
  gradeSummary: (params?: Record<string, any>) => [...gradesKeys.all, "summary", params] as const,
  studentSubjects: (studentId: string) => [...gradesKeys.all, "student-subjects", studentId] as const,
};

// ============================================
// ASSESSMENT TYPE QUERIES & MUTATIONS
// ============================================

export const useAssessmentTypes = (params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: gradesKeys.assessmentTypes(params),
    queryFn: () => gradesApi.getAssessmentTypes(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useAssessmentType = (id: string) => {
  return useQuery({
    queryKey: gradesKeys.assessmentType(id),
    queryFn: () => gradesApi.getAssessmentTypeById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateAssessmentType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => gradesApi.createAssessmentType(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessmentTypes() });
    },
  });
};

export const useUpdateAssessmentType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AssessmentType> }) =>
      gradesApi.updateAssessmentType(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessmentType(id) });
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessmentTypes() });
    },
  });
};

export const useDeleteAssessmentType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gradesApi.deleteAssessmentType(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessmentTypes() });
    },
  });
};

// ============================================
// ASSESSMENT QUERIES & MUTATIONS
// ============================================

export const useAssessments = (params?: {
  skip?: number;
  take?: number;
  classSubjectId?: string;
  classId?: string;
  subjectId?: string;
  typeId?: string;
  isPublished?: boolean;
}) => {
  return useQuery({
    queryKey: gradesKeys.assessments(params),
    queryFn: () => gradesApi.getAssessments(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useAssessment = (id: string) => {
  return useQuery({
    queryKey: gradesKeys.assessment(id),
    queryFn: () => gradesApi.getAssessmentById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateAssessment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => gradesApi.createAssessment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessments() });
    },
  });
};

export const useUpdateAssessment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Assessment> }) =>
      gradesApi.updateAssessment(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessment(id) });
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessments() });
    },
  });
};

export const useDeleteAssessment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gradesApi.deleteAssessment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessments() });
    },
  });
};

export const usePublishAssessment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gradesApi.publishAssessment(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessment(id) });
      queryClient.invalidateQueries({ queryKey: gradesKeys.assessments() });
    },
  });
};

// ============================================
// GRADE QUERIES & MUTATIONS
// ============================================

export const useGradesByAssessment = (assessmentId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: gradesKeys.grades({ assessmentId, ...params }),
    queryFn: () => gradesApi.getGradesByAssessment(assessmentId, params),
    enabled: !!assessmentId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useGrades = (params?: {
  studentId?: string;
  assessmentId?: string;
  assessmentType?: string;
  classSubjectId?: string;
  subjectId?: string;
  search?: string;
  skip?: number;
  take?: number;
}) => {
  return useQuery({
    queryKey: gradesKeys.grades(params),
    queryFn: () => gradesApi.getGrades(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useGrade = (id: string) => {
  return useQuery({
    queryKey: gradesKeys.grade(id),
    queryFn: () => gradesApi.getGrades({ id } as any), // Note: This might need a different endpoint
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateGrade = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => gradesApi.createGrade(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.grades() });
    },
  });
};

export const useBulkCreateGrades = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { assessmentId: string; classSubjectId: string; grades: Array<{ studentId: string; score: number; feedback?: string }>; submit?: boolean }) =>
      gradesApi.bulkCreateGrades(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.grades() });
    },
  });
};

export const useUpdateGrade = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Grade> }) =>
      gradesApi.updateGrade(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.grade(id) });
      queryClient.invalidateQueries({ queryKey: gradesKeys.grades() });
    },
  });
};

export const useDeleteGrade = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gradesApi.deleteGrade(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.grades() });
    },
  });
};

export const usePublishGrade = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gradesApi.publishGrade(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: gradesKeys.grade(id) });
      queryClient.invalidateQueries({ queryKey: gradesKeys.grades() });
    },
  });
};

// ============================================
// SUMMARY & REPORTS
// ============================================

export const useGradesGradeSummary = (params?: {
  studentId?: string;
  classId?: string;
  subjectId?: string;
  academicYearId?: string;
}) => {
  return useQuery({
    queryKey: gradesKeys.gradeSummary(params),
    queryFn: () => gradesApi.getGradeSummary(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useStudentSubjects = (studentId: string) => {
  return useQuery({
    queryKey: gradesKeys.studentSubjects(studentId),
    queryFn: () => gradesApi.getSubjectsForStudent(studentId),
    enabled: !!studentId,
    staleTime: 5 * 60 * 1000,
  });
};
