import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { academicApi } from "@/services/api";
import type { School, AcademicYear, GradeLevel, Subject, Class, TimetableEntry, Semester, Department, Stream, GradingPolicyVersion, PromotionPolicyVersion, TeacherAssignment, Period, Classroom } from "@/types/api";

// Query keys
export const academicKeys = {
  all: ["academic"] as const,
  schools: () => [...academicKeys.all, "schools"] as const,
  school: (id: string) => [...academicKeys.schools(), id] as const,
  academicYears: (schoolId: string) => [...academicKeys.all, "academic-years", schoolId] as const,
  academicYear: (id: string) => [...academicKeys.all, "academic-year", id] as const,
  currentAcademicYear: (schoolId: string) => [...academicKeys.all, "current-academic-year", schoolId] as const,
  gradeLevels: (schoolId: string) => [...academicKeys.all, "grade-levels", schoolId] as const,
  gradeLevel: (id: string) => [...academicKeys.all, "grade-level", id] as const,
  subjects: (gradeLevelId: string) => [...academicKeys.all, "subjects", gradeLevelId] as const,
  subject: (id: string) => [...academicKeys.all, "subject", id] as const,
  classes: () => [...academicKeys.all, "classes"] as const,
  class: (id: string) => [...academicKeys.all, "class", id] as const,
  classSubjects: (classId: string) => [...academicKeys.all, "class-subjects", classId] as const,
  timetable: (classId: string, timetableId?: string) => [...academicKeys.all, "timetable", classId, timetableId] as const,
  teacherTimetable: (teacherId: string, timetableId?: string) => [...academicKeys.all, "teacher-timetable", teacherId, timetableId] as const,
  schoolDays: (schoolId: string) => [...academicKeys.all, "school-days", schoolId] as const,
  periods: (schoolId: string) => [...academicKeys.all, "periods", schoolId] as const,
  classrooms: (schoolId: string) => [...academicKeys.all, "classrooms", schoolId] as const,
  timetables: (filters?: { schoolId?: string; academicYearId?: string; semesterId?: string; status?: string }) =>
    [...academicKeys.all, "timetables", filters] as const,
  teacherAssignments: (filters?: { teacherId?: string; departmentId?: string; academicYearId?: string; status?: string }) =>
    ["academic", "teacher-assignments", filters] as const,
  teacherAssignment: (id: string) => ["academic", "teacher-assignment", id] as const,
  teacherAssignmentHistory: (id: string) => ["academic", "teacher-assignment-history", id] as const,
};

// ============================================
// SCHOOL QUERIES & MUTATIONS
// ============================================

export const useSchools = (params?: { skip?: number; take?: number; search?: string }) => {
  return useQuery({
    queryKey: academicKeys.schools(),
    queryFn: () => academicApi.getSchools(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useSchool = (id: string) => {
  return useQuery({
    queryKey: academicKeys.school(id),
    queryFn: () => academicApi.getSchoolById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateSchool = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      name: string;
      address?: string;
      phone?: string;
      email?: string;
      website?: string;
      academicYearStart: number;
      academicYearEnd: number;
      timezone?: string;
      currency?: string;
    }) => academicApi.createSchool(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.schools() });
    },
  });
};

export const useUpdateSchool = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<School> }) => academicApi.updateSchool(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.school(id) });
      queryClient.invalidateQueries({ queryKey: academicKeys.schools() });
    },
  });
};

export const useDeleteSchool = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteSchool(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.schools() });
    },
  });
};

// ============================================
// ACADEMIC YEAR QUERIES & MUTATIONS
// ============================================

export const useAcademicYears = (schoolId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: academicKeys.academicYears(schoolId),
    queryFn: () => academicApi.getAcademicYears(schoolId, params),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCurrentAcademicYear = (schoolId: string) => {
  return useQuery({
    queryKey: academicKeys.currentAcademicYear(schoolId),
    queryFn: () => academicApi.getCurrentAcademicYear(schoolId),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAcademicYear = (id: string) => {
  return useQuery({
    queryKey: academicKeys.academicYear(id),
    queryFn: () => academicApi.getAcademicYearById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateAcademicYear = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: { name: string; startDate: string; endDate: string; isCurrent?: boolean } }) =>
      academicApi.createAcademicYear(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYears(schoolId) });
    },
  });
};

export const useUpdateAcademicYear = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AcademicYear> }) => academicApi.updateAcademicYear(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYear(id) });
    },
  });
};

export const useDeleteAcademicYear = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteAcademicYear(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYears("") });
    },
  });
};

// ============================================
// GRADE LEVEL QUERIES & MUTATIONS
// ============================================

export const useGradeLevels = (schoolId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: academicKeys.gradeLevels(schoolId),
    queryFn: () => academicApi.getGradeLevels(schoolId, params),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useGradeLevel = (id: string) => {
  return useQuery({
    queryKey: academicKeys.gradeLevel(id),
    queryFn: () => academicApi.getGradeLevelById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateGradeLevel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: { name: string; order: number } }) =>
      academicApi.createGradeLevel(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.gradeLevels(schoolId) });
    },
  });
};

export const useUpdateGradeLevel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<GradeLevel> }) => academicApi.updateGradeLevel(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.gradeLevel(id) });
    },
  });
};

export const useDeleteGradeLevel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteGradeLevel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.gradeLevels("") });
    },
  });
};

// ============================================
// SUBJECT QUERIES & MUTATIONS
// ============================================

export const useSubjects = (gradeLevelId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: academicKeys.subjects(gradeLevelId),
    queryFn: () => academicApi.getSubjects(gradeLevelId, params),
    enabled: !!gradeLevelId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useSubject = (id: string) => {
  return useQuery({
    queryKey: academicKeys.subject(id),
    queryFn: () => academicApi.getSubjectById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateSubject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ gradeLevelId, data }: { gradeLevelId: string; data: { name: string; code: string; description?: string; isCore?: boolean; color?: string } }) =>
      academicApi.createSubject(gradeLevelId, data),
    onSuccess: (_, { gradeLevelId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.subjects(gradeLevelId) });
    },
  });
};

export const useUpdateSubject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Subject> }) => academicApi.updateSubject(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.subject(id) });
    },
  });
};

export const useDeleteSubject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteSubject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.subjects("") });
    },
  });
};

// ============================================
// CLASS QUERIES & MUTATIONS
// ============================================

export const useClasses = (params?: { skip?: number; take?: number; gradeLevelId?: string; academicYearId?: string; search?: string }) => {
  return useQuery({
    queryKey: academicKeys.classes(),
    queryFn: () => academicApi.getClasses(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useClass = (id: string) => {
  return useQuery({
    queryKey: academicKeys.class(id),
    queryFn: () => academicApi.getClassById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateClass = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      name: string;
      gradeLevelId: string;
      academicYearId: string;
      homeroomTeacherId?: string;
      capacity?: number;
      room?: string;
    }) => academicApi.createClass(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classes() });
    },
  });
};

export const useUpdateClass = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Class> }) => academicApi.updateClass(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.class(id) });
      queryClient.invalidateQueries({ queryKey: academicKeys.classes() });
    },
  });
};

export const useDeleteClass = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classes() });
    },
  });
};

// ============================================
// CLASS SUBJECT QUERIES & MUTATIONS
// ============================================

export const useClassSubjects = (classId: string) => {
  return useQuery({
    queryKey: academicKeys.classSubjects(classId),
    queryFn: () => academicApi.getClassSubjects(classId),
    enabled: !!classId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useAssignSubjectToClass = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ classId, data }: { classId: string; data: { subjectId: string; teacherId?: string } }) =>
      academicApi.assignSubjectToClass(classId, data),
    onSuccess: (_, { classId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classSubjects(classId) });
      queryClient.invalidateQueries({ queryKey: academicKeys.class(classId) });
    },
  });
};

export const useUpdateClassSubject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => academicApi.updateClassSubject(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classSubjects("") });
    },
  });
};

export const useRemoveSubjectFromClass = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ classId, subjectId }: { classId: string; subjectId: string }) =>
      academicApi.removeSubjectFromClass(classId, subjectId),
    onSuccess: (_, { classId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classSubjects(classId) });
      queryClient.invalidateQueries({ queryKey: academicKeys.class(classId) });
    },
  });
};

// ============================================
// TIMETABLE QUERIES & MUTATIONS
// ============================================

export const useAcademicTimetable = (classId: string, timetableId?: string) => {
  return useQuery({
    queryKey: academicKeys.timetable(classId, timetableId),
    queryFn: () => academicApi.getTimetable(timetableId ? { classId, timetableId } : classId),
    enabled: !!classId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useAcademicTeacherTimetable = (teacherId: string, timetableId?: string) => {
  return useQuery({
    queryKey: academicKeys.teacherTimetable(teacherId, timetableId),
    queryFn: () => academicApi.getTeacherTimetable(teacherId, timetableId),
    enabled: !!teacherId,
    staleTime: 2 * 60 * 1000,
  });
};

export const useAcademicCreateTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ classId, data }: { classId: string; data: {
      subjectId: string;
      teacherId?: string;
      timetableId?: string;
      periodId?: string;
      classroomId?: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      room?: string;
      semesterId?: string;
    } }) => academicApi.createTimetableEntry(classId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.all });
    },
  });
};

export const useSchoolDays = (schoolId: string) => {
  return useQuery({
    queryKey: academicKeys.schoolDays(schoolId),
    queryFn: () => academicApi.getSchoolDays(schoolId),
    enabled: !!schoolId,
  });
};

export const useUpsertSchoolDays = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, days }: { schoolId: string; days: Array<{ dayOfWeek: number; name: string; isActive: boolean; order?: number }> }) =>
      academicApi.upsertSchoolDays(schoolId, days),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.schoolDays(schoolId) });
    },
  });
};

export const usePeriods = (schoolId: string) => {
  return useQuery({
    queryKey: academicKeys.periods(schoolId),
    queryFn: () => academicApi.getPeriods(schoolId),
    enabled: !!schoolId,
  });
};

export const useCreatePeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: Partial<Period> }) =>
      academicApi.createPeriod(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.periods(schoolId) });
    },
  });
};

export const useDeletePeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => academicApi.deletePeriod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.all });
    },
  });
};

export const useClassrooms = (schoolId: string) => {
  return useQuery({
    queryKey: academicKeys.classrooms(schoolId),
    queryFn: () => academicApi.getClassrooms(schoolId),
    enabled: !!schoolId,
  });
};

export const useCreateClassroom = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: Partial<Classroom> }) =>
      academicApi.createClassroom(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classrooms(schoolId) });
    },
  });
};

export const useDeleteClassroom = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => academicApi.deleteClassroom(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.all });
    },
  });
};

export const useTimetables = (params?: { schoolId?: string; academicYearId?: string; semesterId?: string; status?: string }) => {
  return useQuery({
    queryKey: academicKeys.timetables(params),
    queryFn: () => academicApi.getTimetables(params),
    enabled: !!(params?.schoolId || params?.academicYearId),
  });
};

export const useCreateTimetable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { schoolId: string; academicYearId: string; semesterId?: string; name: string; notes?: string; cloneFromTimetableId?: string }) =>
      academicApi.createTimetable(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.all });
    },
  });
};

export const usePublishTimetable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => academicApi.publishTimetable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.all });
    },
  });
};

export const useAcademicUpdateTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TimetableEntry> }) => academicApi.updateTimetableEntry(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.timetable("") });
      queryClient.invalidateQueries({ queryKey: academicKeys.teacherTimetable("") });
    },
  });
};

export const useAcademicDeleteTimetableEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteTimetableEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.timetable("") });
      queryClient.invalidateQueries({ queryKey: academicKeys.teacherTimetable("") });
    },
  });
};

// ============================================
// BULK OPERATIONS
// ============================================

export const useBulkCreateClasses = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (classes: Array<{
      name: string;
      gradeLevelId: string;
      academicYearId: string;
      homeroomTeacherId?: string;
      capacity?: number;
      room?: string;
    }>) => academicApi.bulkCreateClasses(classes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classes() });
    },
  });
};

export const usePromoteStudents = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { currentAcademicYearId: string; nextAcademicYearId: string }) =>
      academicApi.promoteStudents(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: academicKeys.classes() });
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYears("") });
    },
  });
};
// ============================================
// SEMESTER QUERIES & MUTATIONS
// ============================================

// Add semester keys
// Note: Adding to academicKeys inline here since we can't modify the exported object easily
const semesterKeys = {
  all: (academicYearId: string) => ["academic", "semesters", academicYearId] as const,
  semester: (id: string) => ["academic", "semester", id] as const,
};



export const useCreateSemester = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ academicYearId, data }: { academicYearId: string; data: { name: "SEMESTER_1" | "SEMESTER_2"; startDate: string; endDate: string; status?: string } }) =>
      academicApi.createSemester(academicYearId, data),
    onSuccess: (_, { academicYearId }) => {
      queryClient.invalidateQueries({ queryKey: semesterKeys.all(academicYearId) });
    },
  });
};

export const useUpdateSemester = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Semester> }) => academicApi.updateSemester(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: semesterKeys.semester(id) });
    },
  });
};

export const useDeleteSemester = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteSemester(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "semesters"] });
    },
  });
};

// ============================================
// DEPARTMENT QUERIES & MUTATIONS
// ============================================

const departmentKeys = {
  all: (schoolId: string) => ["academic", "departments", schoolId] as const,
  department: (id: string) => ["academic", "department", id] as const,
};

export const useDepartments = (schoolId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: departmentKeys.all(schoolId),
    queryFn: () => academicApi.getDepartments(schoolId, params),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useDepartment = (id: string) => {
  return useQuery({
    queryKey: departmentKeys.department(id),
    queryFn: () => academicApi.getDepartmentById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateDepartment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: { name: string; code: string; description?: string; headId?: string } }) =>
      academicApi.createDepartment(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({ queryKey: departmentKeys.all(schoolId) });
    },
  });
};

export const useUpdateDepartment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Department> }) => academicApi.updateDepartment(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: departmentKeys.department(id) });
      queryClient.invalidateQueries({ queryKey: departmentKeys.all("") });
    },
  });
};

export const useDeleteDepartment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteDepartment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: departmentKeys.all("") });
    },
  });
};

// ============================================
// SEMESTER QUERIES & MUTATIONS (Complete)
// ============================================

export const useSemesters = (academicYearId: string) => {
  return useQuery({
    queryKey: semesterKeys.all(academicYearId),
    queryFn: () => academicApi.getSemesters(academicYearId),
    enabled: !!academicYearId,
    staleTime: 5 * 60 * 1000,
  });
};

// ============================================
// STREAM QUERIES & MUTATIONS
// ============================================

const streamKeys = {
  all: (gradeLevelId: string) => ["academic", "streams", gradeLevelId] as const,
  stream: (id: string) => ["academic", "stream", id] as const,
};

export const useStreams = (gradeLevelId: string, params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: streamKeys.all(gradeLevelId),
    queryFn: () => academicApi.getStreams(gradeLevelId, params),
    enabled: !!gradeLevelId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useStream = (id: string) => {
  return useQuery({
    queryKey: streamKeys.stream(id),
    queryFn: () => academicApi.getStreamById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateStream = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ schoolId, gradeLevelId, data }: { schoolId: string; gradeLevelId: string; data: { name: string; code: string; type?: string; description?: string; capacity?: number } }) =>
      academicApi.createStream(schoolId, gradeLevelId, data),
    onSuccess: (_, { gradeLevelId }) => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all(gradeLevelId) });
    },
  });
};

export const useUpdateStream = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Stream> }) => academicApi.updateStream(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: streamKeys.stream(id) });
      queryClient.invalidateQueries({ queryKey: streamKeys.all("") });
    },
  });
};

export const useDeleteStream = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteStream(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all("") });
    },
  });
};

// ============================================
// GRADING POLICY QUERIES & MUTATIONS
// ============================================

const gradingPolicyKeys = {
  all: (academicYearId: string) => ["academic", "grading-policies", academicYearId] as const,
  policy: (id: string) => ["academic", "grading-policy", id] as const,
};

export const useGradingPolicies = (academicYearId: string) => {
  return useQuery({
    queryKey: gradingPolicyKeys.all(academicYearId),
    queryFn: () => academicApi.getAcademicYearById(academicYearId).then(ay => ay.gradingPolicies || []),
    enabled: !!academicYearId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useGradingPolicy = (id: string) => {
  // We'll fetch via academic year and filter
  return useQuery({
    queryKey: gradingPolicyKeys.policy(id),
    queryFn: async () => {
      // This would need a backend endpoint; for now, return null
      return null;
    },
    enabled: false, // Disabled until backend provides GET endpoint
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateGradingPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ academicYearId, data }: { academicYearId: string; data: Partial<GradingPolicyVersion> }) =>
      academicApi.createGradingPolicy(academicYearId, data),
    onSuccess: (_, { academicYearId }) => {
      queryClient.invalidateQueries({ queryKey: gradingPolicyKeys.all(academicYearId) });
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYear(academicYearId) });
    },
  });
};

export const useUpdateGradingPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<GradingPolicyVersion> }) => academicApi.updateGradingPolicy(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradingPolicyKeys.all("") });
    },
  });
};

export const useDeleteGradingPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteGradingPolicy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradingPolicyKeys.all("") });
    },
  });
};

// ============================================
// PROMOTION POLICY QUERIES & MUTATIONS
// ============================================

const promotionPolicyKeys = {
  all: (academicYearId: string) => ["academic", "promotion-policies", academicYearId] as const,
  policy: (id: string) => ["academic", "promotion-policy", id] as const,
};

export const usePromotionPolicies = (academicYearId: string) => {
  return useQuery({
    queryKey: promotionPolicyKeys.all(academicYearId),
    queryFn: () => academicApi.getAcademicYearById(academicYearId).then(ay => ay.promotionPolicies || []),
    enabled: !!academicYearId,
    staleTime: 5 * 60 * 1000,
  });
};

export const usePromotionPolicy = (id: string) => {
  return useQuery({
    queryKey: promotionPolicyKeys.policy(id),
    queryFn: async () => {
      return null;
    },
    enabled: false,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreatePromotionPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ academicYearId, data }: { academicYearId: string; data: Partial<PromotionPolicyVersion> }) =>
      academicApi.createPromotionPolicy(academicYearId, data),
    onSuccess: (_, { academicYearId }) => {
      queryClient.invalidateQueries({ queryKey: promotionPolicyKeys.all(academicYearId) });
      queryClient.invalidateQueries({ queryKey: academicKeys.academicYear(academicYearId) });
    },
  });
};

export const useUpdatePromotionPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PromotionPolicyVersion> }) => academicApi.updatePromotionPolicy(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: promotionPolicyKeys.all("") });
    },
  });
};

export const useDeletePromotionPolicy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deletePromotionPolicy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: promotionPolicyKeys.all("") });
    },
  });
};

// ============================================
// TEACHER ASSIGNMENT QUERIES & MUTATIONS
// ============================================

export const useTeacherAssignments = (params?: { skip?: number; take?: number; teacherId?: string; departmentId?: string; academicYearId?: string; status?: string }) => {
  return useQuery({
    queryKey: academicKeys.teacherAssignments(params),
    queryFn: () => academicApi.getTeacherAssignments(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useTeacherAssignment = (id: string) => {
  return useQuery({
    queryKey: academicKeys.teacherAssignment(id),
    queryFn: () => academicApi.getTeacherAssignmentById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useTeacherAssignmentHistory = (id: string) => {
  return useQuery({
    queryKey: academicKeys.teacherAssignmentHistory(id),
    queryFn: () => academicApi.getTeacherAssignmentHistory(id),
    enabled: !!id,
  });
};

export const useCreateTeacherAssignment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<TeacherAssignment>) => academicApi.createTeacherAssignment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const useUpdateTeacherAssignment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TeacherAssignment> }) => academicApi.updateTeacherAssignment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const useDeleteTeacherAssignment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicApi.deleteTeacherAssignment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const useProposeTeacherAssignment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      academicApi.proposeTeacherAssignment(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const useApproveTeacherAssignment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      academicApi.approveTeacherAssignment(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const useRejectTeacherAssignment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      academicApi.rejectTeacherAssignment(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};

export const usePublishTeacherAssignment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      academicApi.publishTeacherAssignment(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic", "teacher-assignments"] });
    },
  });
};
