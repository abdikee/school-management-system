import { useState, useEffect, useCallback } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAcademicYears } from "@/hooks/useAcademic";
import { useSemesters } from "@/hooks/useAcademic";
import type { AcademicYear, Semester } from "@/types/api";

interface CurrentYearSemesterSelectorProps {
  onChange?: (yearId: string, semesterId?: string) => void;
  defaultYearId?: string;
  defaultSemesterId?: string;
  showSemester?: boolean;
  className?: string;
  disabled?: boolean;
}

export function CurrentYearSemesterSelector({
  onChange,
  defaultYearId,
  defaultSemesterId,
  showSemester = true,
  className = "",
  disabled = false,
}: CurrentYearSemesterSelectorProps) {
  const { user } = useAuth();
  const schoolId = user?.schoolId;
  const [selectedYearId, setSelectedYearId] = useState<string>(defaultYearId || "");
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(defaultSemesterId || "");
  const [yearOptions, setYearOptions] = useState<{ value: string; label: string }[]>([]);
  const [semesterOptions, setSemesterOptions] = useState<{ value: string; label: string }[]>([]);

  // Fetch academic years - hook handles enabled internally based on schoolId
  const { data: academicYears, isLoading: yearsLoading, refetch: refetchYears } = useAcademicYears(
    schoolId || ""
  );

  // Fetch semesters for selected year - hook handles enabled internally based on academicYearId
  const { data: semesters, isLoading: semestersLoading, refetch: refetchSemesters } = useSemesters(
    selectedYearId
  );

  useEffect(() => {
    if (academicYears?.data) {
      const options = academicYears.data.map((ay: AcademicYear) => ({
        value: ay.id,
        label: `${ay.name} (${ay.status})${ay.isCurrent ? " • Current" : ""}`,
      }));
      setYearOptions(options);

      // Auto-select current year if no default
      if (!defaultYearId && !selectedYearId) {
        const currentYear = academicYears.data.find((ay: AcademicYear) => ay.isCurrent);
        if (currentYear) {
          setSelectedYearId(currentYear.id);
        } else if (options.length > 0) {
          setSelectedYearId(options[0].value);
        }
      }
    }
  }, [academicYears, defaultYearId, selectedYearId]);

  useEffect(() => {
    if (semesters) {
      const options = semesters.map((sem: Semester) => ({
        value: sem.id,
        label: `${sem.name} (${sem.status})`,
      }));
      setSemesterOptions(options);

      // Auto-select first semester if no default
      if (!defaultSemesterId && !selectedSemesterId && options.length > 0) {
        setSelectedSemesterId(options[0].value);
      }
    }
  }, [semesters, defaultSemesterId, selectedSemesterId]);

  const handleYearChange = useCallback((yearId: string) => {
    setSelectedYearId(yearId);
    setSelectedSemesterId(""); // Reset semester when year changes
    if (onChange) {
      onChange(yearId, undefined);
    }
    // Trigger semesters refetch
    refetchSemesters();
  }, [onChange, refetchSemesters]);

  const handleSemesterChange = useCallback((semesterId: string) => {
    setSelectedSemesterId(semesterId);
    if (onChange) {
      onChange(selectedYearId, semesterId);
    }
  }, [onChange, selectedYearId]);

  // Find selected year and semester for display
  const selectedYear = academicYears?.data?.find((ay: AcademicYear) => ay.id === selectedYearId);
  const selectedSemester = semesters?.find((sem: Semester) => sem.id === selectedSemesterId);

  if (!schoolId) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <span className="text-gray-500 text-sm">No school context</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {/* Academic Year Selector */}
      <div className="relative">
        <Select
          value={selectedYearId}
          onValueChange={handleYearChange}
          disabled={disabled || yearsLoading}
        >
          <SelectTrigger className="w-56 md:w-64">
            <Calendar className="h-4 w-4 mr-2" />
            <SelectValue
              placeholder={yearsLoading ? "Loading..." : "Select Academic Year"}
            />
          </SelectTrigger>
          <SelectContent>
            {yearsLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Loading academic years...
              </div>
            ) : yearOptions.length === 0 ? (
              <div className="py-4 text-center text-gray-500">No academic years found</div>
            ) : (
              yearOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Semester Selector */}
      {showSemester && (
        <div className="relative">
          <Select
            value={selectedSemesterId}
            onValueChange={handleSemesterChange}
            disabled={disabled || semestersLoading || !selectedYearId}
          >
            <SelectTrigger className="w-44 md:w-48">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue placeholder={!selectedYearId ? "Select Year First" : semestersLoading ? "Loading..." : "Select Semester"} />
            </SelectTrigger>
            <SelectContent>
              {!selectedYearId ? (
                <div className="py-4 text-center text-gray-500">Please select an academic year first</div>
              ) : semestersLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Loading semesters...
                </div>
              ) : semesterOptions.length === 0 ? (
                <div className="py-4 text-center text-gray-500">No semesters configured</div>
              ) : (
                semesterOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Current Selection Display */}
      {(selectedYear || selectedSemester) && (
        <div className="ml-2 flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
          {selectedYear && <span>{selectedYear.name}</span>}
          {selectedSemester && <span>• {selectedSemester.name}</span>}
        </div>
      )}
    </div>
  );
}

/* Hook version for easy use in other components */
export function useCurrentYearSemester() {
  const { user } = useAuth();
  const schoolId = user?.schoolId;
  const [selectedYearId, setSelectedYearId] = useState<string>("");
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");

  const { data: academicYears, isLoading: yearsLoading } = useAcademicYears(
    schoolId || ""
  );

  const { data: semesters, isLoading: semestersLoading } = useSemesters(
    selectedYearId
  );

  useEffect(() => {
    if (academicYears?.data) {
      const currentYear = academicYears.data.find((ay: AcademicYear) => ay.isCurrent);
      if (currentYear && !selectedYearId) {
        setSelectedYearId(currentYear.id);
      }
    }
  }, [academicYears, selectedYearId]);

  const year = academicYears?.data?.find((ay: AcademicYear) => ay.id === selectedYearId);
  const semester = semesters?.find((sem: Semester) => sem.id === selectedSemesterId);

  return {
    selectedYearId,
    setSelectedYearId,
    selectedSemesterId,
    setSelectedSemesterId,
    year,
    semester,
    academicYears: academicYears?.data || [],
    semesters: semesters || [],
    isLoading: yearsLoading || semestersLoading,
  };
}