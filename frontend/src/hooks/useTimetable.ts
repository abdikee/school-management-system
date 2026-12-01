import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { academicApi } from "@/services/api";
import type { TimetableEntry, Class } from "@/types/api";

// Query keys
export const timetableKeys = {
  all: ["timetable"] as const,
  entries: (params?: Record<string, any>) => [...timetableKeys.all, "entries", params] as const,
  entry: (id: string) => [...timetableKeys.all, "entry", id] as const,
  classTimetable: (classId: string) => [...timetableKeys.all, "class", classId] as const,
  teacherTimetable: (teacherId: string) => [...timetableKeys.all, "teacher", teacherId] as const,
  studentTimetable: (studentId: string) => [...timetableKeys.all, "student", studentId] as const,
};

// ============================================
// CLASS TIMETABLE QUERIES & MUTATIONS
// ============================================

export const useClassTimetable = (classId: string, params?: { weekStart?: string; weekEnd?: string }) => {
  return useQuery({
    queryKey: timetableKeys.classTimetable(classId),
    queryFn: () => academicApi.getTimetable({ classId, ...params }),
    enabled: !!classId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useTeacherTimetable = (teacherId: string) => {
  return useQuery({
    queryKey: timetableKeys.teacherTimetable(teacherId),
    queryFn: () => academicApi.getTeacherTimetable(teacherId),
    enabled: !!teacherId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useStudentTimetable = (studentId: string) => {
  // Would need a backend endpoint for student timetable
  return useQuery({
    queryKey: timetableKeys.studentTimetable(studentId),
    queryFn: async () => {
      // Placeholder - would need backend support
      return [];
    },
    enabled: !!studentId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ classId, data }: { classId: string; data: any }) =>
      academicApi.createTimetableEntry(classId, data),
    onSuccess: (_, { classId }) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.classTimetable(classId) });
      queryClient.invalidateQueries({ queryKey: timetableKeys.teacherTimetable("") });
    },
  });
};

export const useUpdateTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TimetableEntry> }) =>
      academicApi.updateTimetableEntry(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
};

export const useDeleteTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteTimetableEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
};

// ============================================
// BULK OPERATIONS
// ============================================

export const useBulkCreateTimetableEntries = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (entries: Array<{ classId: string; data: any }>) =>
      Promise.all(entries.map(({ classId, data }) => academicApi.createTimetableEntry(classId, data))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
};

// ============================================
// HELPER HOOKS
// ============================================

export const useTimetableConflictCheck = () => {
  return useMutation({
    mutationFn: (entry: { classId: string; teacherId?: string; dayOfWeek: number; startTime: string; endTime: string }) =>
      academicApi.getTimetable(entry.classId).then(existing => {
        return existing.some(e =>
          e.dayOfWeek === entry.dayOfWeek &&
          e.teacherId === entry.teacherId &&
          ((e.startTime < entry.endTime && e.endTime > entry.startTime))
        );
      }),
  });
};