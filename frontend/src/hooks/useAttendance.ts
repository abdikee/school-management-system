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

// ============================================
// SESSION LOCK/REOPEN
// ============================================

export const useLockAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.lockAttendanceSession(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

export const useReopenAttendanceSession = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => attendanceApi.reopenAttendanceSession(id, reason),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions() });
    },
  });
};

// ============================================
// ATTENDANCE CORRECTIONS
// ============================================

export const attendanceCorrectionKeys = {
  all: ["attendance", "corrections"] as const,
  list: (params?: Record<string, any>) => [...attendanceCorrectionKeys.all, "list", params] as const,
  detail: (id: string) => [...attendanceCorrectionKeys.all, "detail", id] as const,
};

export const useRequestCorrection = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ attendanceId, data }: { attendanceId: string; data: { requestedStatus: string; reason: string } }) =>
      attendanceApi.requestCorrection(attendanceId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceCorrectionKeys.all });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
    },
  });
};

export const useCorrections = (params?: { skip?: number; take?: number; status?: string; classId?: string; studentId?: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: attendanceCorrectionKeys.list(params),
    queryFn: () => attendanceApi.getCorrections(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useReviewCorrection = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status, reviewNotes }: { id: string; status: 'APPROVED' | 'REJECTED'; reviewNotes?: string }) =>
      attendanceApi.reviewCorrection(id, status, reviewNotes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceCorrectionKeys.all });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.records() });
    },
  });
};

// ============================================
// STAFF ATTENDANCE
// ============================================

export const staffAttendanceKeys = {
  all: ["attendance", "staff"] as const,
  list: (params?: Record<string, any>) => [...staffAttendanceKeys.all, "list", params] as const,
  detail: (id: string) => [...staffAttendanceKeys.all, "detail", id] as const,
};

export const useRecordStaffAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { employeeId: string; date: string; status: string; checkIn?: string; checkOut?: string; notes?: string; overrideLeave?: boolean }) =>
      attendanceApi.recordStaffAttendance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffAttendanceKeys.all });
    },
  });
};

export const useStaffAttendances = (params?: { skip?: number; take?: number; employeeId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string }) => {
  return useQuery({
    queryKey: staffAttendanceKeys.list(params),
    queryFn: () => attendanceApi.getStaffAttendances(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useStaffAttendanceById = (id: string) => {
  return useQuery({
    queryKey: staffAttendanceKeys.detail(id),
    queryFn: () => attendanceApi.getStaffAttendanceById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useUpdateStaffAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status?: string; checkIn?: string; checkOut?: string; notes?: string } }) =>
      attendanceApi.updateStaffAttendance(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: staffAttendanceKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: staffAttendanceKeys.all });
    },
  });
};

export const useDeleteStaffAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceApi.deleteStaffAttendance(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffAttendanceKeys.all });
    },
  });
};

// ============================================
// LEAVE REQUESTS
// ============================================

export const attendanceLeaveRequestKeys = {
  all: ["attendance", "leave"] as const,
  list: (params?: Record<string, any>) => [...attendanceLeaveRequestKeys.all, "list", params] as const,
  myList: (params?: Record<string, any>) => [...attendanceLeaveRequestKeys.all, "my-list", params] as const,
  detail: (id: string) => [...attendanceLeaveRequestKeys.all, "detail", id] as const,
};

export const useCreateAttendanceLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { employeeId?: string; type: string; startDate: string; endDate: string; reason: string }) =>
      attendanceApi.createLeaveRequest(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceLeaveRequestKeys.all });
    },
  });
};

export const useAttendanceLeaveRequests = (params?: { skip?: number; take?: number; employeeId?: string; status?: string; type?: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: attendanceLeaveRequestKeys.list(params),
    queryFn: () => attendanceApi.getLeaveRequests(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useMyAttendanceLeaveRequests = (params?: { skip?: number; take?: number; status?: string }) => {
  return useQuery({
    queryKey: attendanceLeaveRequestKeys.myList(params),
    queryFn: () => attendanceApi.getMyLeaveRequests(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useAttendanceLeaveRequestById = (id: string) => {
  return useQuery({
    queryKey: attendanceLeaveRequestKeys.detail(id),
    queryFn: () => attendanceApi.getLeaveRequestById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useReviewAttendanceLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status, rejectionReason }: { id: string; status: 'APPROVED' | 'REJECTED'; rejectionReason?: string }) =>
      attendanceApi.reviewLeaveRequest(id, status, rejectionReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceLeaveRequestKeys.all });
    },
  });
};

// ============================================
// ATTENDANCE SETTINGS
// ============================================

export const attendanceSettingsKeys = {
  all: ["attendance", "settings"] as const,
  detail: (schoolId: string) => [...attendanceSettingsKeys.all, "detail", schoolId] as const,
};

export const useAttendanceSettings = (schoolId: string) => {
  return useQuery({
    queryKey: attendanceSettingsKeys.detail(schoolId),
    queryFn: () => attendanceApi.getAttendanceSettings(schoolId),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useUpdateAttendanceSettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: { subjectAttendanceEnabled?: boolean; notifyParentOnAbsence?: boolean; notifyParentOnLate?: boolean; lowAttendanceThreshold?: number; autoLockOnClose?: boolean } }) =>
      attendanceApi.updateAttendanceSettings(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: attendanceSettingsKeys.detail(schoolId) });
    },
  });
};