import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendanceApi } from "@/services/api";

// Query keys
export const attendanceKeys = {
  all: ["attendance"] as const,
  sessions: (params?: Record<string, any>) => [...attendanceKeys.all, "sessions", params] as const,
  session: (id: string) => [...attendanceKeys.all, "session", id] as const,
  mySessions: (params?: Record<string, any>) => [...attendanceKeys.all, "my-sessions", params] as const,
  todaysSessions: () => [...attendanceKeys.all, "todays-sessions"] as const,
  records: (params?: Record<string, any>) => [...attendanceKeys.all, "records", params] as const,
  record: (id: string) => [...attendanceKeys.all, "record", id] as const,
  todaysAttendance: (classId: string, subjectId?: string) => [...attendanceKeys.all, "today", classId, subjectId] as const,
  byDate: (params?: Record<string, any>) => [...attendanceKeys.all, "by-date", params] as const,
  classReport: (classId: string, params?: Record<string, any>) => [...attendanceKeys.all, "class-report", classId, params] as const,
  studentReport: (studentId: string, params?: Record<string, any>) => [...attendanceKeys.all, "student-report", studentId, params] as const,
  stats: (params?: Record<string, any>) => [...attendanceKeys.all, "stats", params] as const,
  lowAttendanceAlerts: (params?: Record<string, any>) => [...attendanceKeys.all, "low-attendance-alerts", params] as const,
};

// ============================================
// SESSION QUERIES & MUTATIONS
// ============================================

export const useAttendanceSessions = (params?: {
  skip?: number;
  take?: number;
  classId?: string;
  teacherId?: string;
  subjectId?: string;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: attendanceKeys.sessions(params),
    queryFn: () => attendanceApi.getAttendanceSessions(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useMyAttendanceSessions = (params?: {
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: attendanceKeys.mySessions(params),
    queryFn: () => attendanceApi.getMyAttendanceSessions(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useTodaysSessions = () => {
  return useQuery({
    queryKey: attendanceKeys.todaysSessions(),
    queryFn: () => attendanceApi.getMyTodaysSessions(),
    staleTime: 1 * 60 * 1000,
  });
};

export const useAttendanceSession = (id: string) => {
  return useQuery({
    queryKey: attendanceKeys.session(id),
    queryFn: () => attendanceApi.getAttendanceSessionById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => attendanceApi.createAttendanceSession(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.mySessions() });
    },
  });
};

export const useUpdateAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      attendanceApi.updateAttendanceSession(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

export const useCloseAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.closeAttendanceSession(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

export const useCancelAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.cancelAttendanceSession(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

export const useDeleteAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.deleteAttendanceSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

// ============================================
// RECORD QUERIES & MUTATIONS
// ============================================

export const useAttendanceRecords = (params?: {
  skip?: number;
  take?: number;
  studentId?: string;
  classId?: string;
  subjectId?: string;
  sessionId?: string;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: attendanceKeys.records(params),
    queryFn: () => attendanceApi.getAttendances(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useAttendanceRecord = (id: string) => {
  return useQuery({
    queryKey: attendanceKeys.record(id),
    queryFn: () => attendanceApi.getAttendanceById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useRecordAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => attendanceApi.recordAttendance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.todaysAttendance("") });
    },
  });
};

export const useBulkRecordAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => attendanceApi.bulkRecordAttendance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.todaysAttendance("") });
    },
  });
};

export const useUpdateAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      attendanceApi.updateAttendance(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.record(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
    },
  });
};

export const useDeleteAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.deleteAttendance(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
    },
  });
};

// ============================================
// TODAY'S ATTENDANCE
// ============================================

export const useTodaysAttendance = (classId: string, subjectId?: string) => {
  return useQuery({
    queryKey: attendanceKeys.todaysAttendance(classId, subjectId),
    queryFn: () => attendanceApi.getTodaysAttendance(classId, subjectId),
    enabled: !!classId,
    staleTime: 1 * 60 * 1000,
  });
};

export const useAttendanceByDate = (params: { classId?: string; subjectId?: string; date?: string } | string, dateOrParams?: string | { classId?: string; subjectId?: string }) => {
  return useQuery({
    queryKey: attendanceKeys.byDate(typeof params === "string" ? { date: params } : params),
    queryFn: () => attendanceApi.getByDate(params, dateOrParams),
    enabled: typeof params === "string" ? !!params : !!params?.date,
    staleTime: 2 * 60 * 1000,
  });
};

// ============================================
// REPORTS
// ============================================

export const useAttendanceClassReport = (classId: string, params?: { dateFrom?: string; dateTo?: string; subjectId?: string }) => {
  return useQuery({
    queryKey: attendanceKeys.classReport(classId, params),
    queryFn: () => attendanceApi.getClassAttendanceReport(classId, params),
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAttendanceStudentReport = (studentId: string, params?: { dateFrom?: string; dateTo?: string; classId?: string; subjectId?: string }) => {
  return useQuery({
    queryKey: attendanceKeys.studentReport(studentId, params),
    queryFn: () => attendanceApi.getStudentAttendanceReport(studentId, params),
    enabled: !!studentId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAttendanceStats = (params?: { dateFrom?: string; dateTo?: string; classId?: string }) => {
  return useQuery({
    queryKey: attendanceKeys.stats(params),
    queryFn: () => attendanceApi.getAttendanceStats(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useLowAttendanceAlerts = (params?: { threshold?: number; dateFrom?: string; dateTo?: string; classId?: string }) => {
  return useQuery({
    queryKey: attendanceKeys.lowAttendanceAlerts(params),
    queryFn: () => attendanceApi.getLowAttendanceAlerts(params),
    staleTime: 5 * 60 * 1000,
  });
};