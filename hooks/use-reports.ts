'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Paginated } from '@/types';

// Direktor hisobotlari (backend: /reports, ruxsat — director, superadmin).
// `days` — test natijalari va faollik qaysi davr uchun hisoblanadi.

export const REPORT_PERIODS = [7, 30, 90, 365] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
export const DEFAULT_PERIOD: ReportPeriod = 30;

export interface GradeRef {
  number: number;
  letter: string | null;
}

export interface ReportClassRow {
  grade: GradeRef | null;
  label: string;
  students: number;
  activeStudents: number;
  attempts: number;
  avgScore: number | null;
  avgProgress: number | null;
  certificates: number;
}

export interface ReportOverview {
  days: number;
  totals: {
    students: number;
    activeStudents: number;
    teachers: number;
    activeTeachers: number;
    attempts: number;
    avgScore: number | null;
  };
  classes: ReportClassRow[];
}

export interface StudentReportRow {
  _id: string;
  name: string;
  phone: string;
  grade: GradeRef | null;
  diamonds: number;
  lastLogin: string | null;
  isBlocked: boolean;
  attempts: number;
  avgScore: number | null;
  passed: number;
  lastAttemptAt: string | null;
  courses: number;
  avgProgress: number | null;
  completedCourses: number;
  certificates: number;
  activeDays: number;
}

export interface StudentReport {
  student: StudentReportRow & { createdAt: string };
  attempts: {
    _id: string;
    quiz: { _id: string; title: string; teacher: string | null } | null;
    scorePercent: number;
    passed: boolean;
    status: string;
    attemptNumber: number;
    submittedAt: string;
  }[];
  courses: {
    _id: string;
    course: { _id: string; title: string; teacher: string | null } | null;
    status: 'active' | 'completed';
    progress: number;
    enrolledAt: string;
  }[];
  days: number;
}

export interface TeacherReportRow {
  _id: string;
  name: string;
  phone: string;
  lastLogin: string | null;
  isBlocked: boolean;
  tarif: string;
  courses: number;
  publishedCourses: number;
  lessons: number;
  quizzes: number;
  liveQuizzes: number;
  boardLessons: number;
  zakovatSets: number;
  courseStudents: number;
  avgCourseProgress: number | null;
  quizAttempts: number;
  quizStudents: number;
  avgQuizScore: number | null;
  passRate: number | null;
  toolUses: number;
  activeDays: number;
}

export interface TeacherReport {
  teacher: TeacherReportRow & { createdAt: string };
  courses: {
    _id: string;
    title: string;
    isPublished: boolean;
    lessons: number;
    students: number;
    completed: number;
    avgProgress: number | null;
  }[];
  quizzes: {
    _id: string;
    title: string;
    isActive: boolean;
    targetGrades: string[];
    attempts: number;
    students: number;
    avgScore: number | null;
    passRate: number | null;
  }[];
  days: number;
}

export interface ReportFilters {
  days: ReportPeriod;
  search?: string;
  gradeNumber?: string;
  gradeLetter?: string;
  page?: number;
}

const PAGE_SIZE = 20;

// Filtrlar URL'da saqlanadi: sinf jadvalidan o'quvchilar ro'yxatiga havola, sahifa
// yangilanishi va batafsil sahifadan orqaga qaytishda tanlov yo'qolmaydi.
// Komponent <Suspense> ichida bo'lishi kerak (useSearchParams talabi).
export function useReportParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawDays = Number(searchParams.get('days'));
  const days = (REPORT_PERIODS as readonly number[]).includes(rawDays)
    ? (rawDays as ReportPeriod)
    : DEFAULT_PERIOD;
  const filters: ReportFilters = {
    days,
    search: searchParams.get('search')?.trim() || undefined,
    gradeNumber: searchParams.get('gradeNumber') || undefined,
    gradeLetter: searchParams.get('gradeLetter') || undefined,
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  };

  // null — parametrni olib tashlaydi. Sahifa raqamidan boshqa narsa o'zgarsa, 1-sahifaga qaytiladi.
  const update = useCallback(
    (patch: Record<string, string | number | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '' || (key === 'days' && value === DEFAULT_PERIOD)) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }
      if (!('page' in patch)) params.delete('page');
      if (params.get('page') === '1') params.delete('page');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  // Davrni boshqa hisobot sahifasiga olib o'tish uchun
  const periodQuery = days === DEFAULT_PERIOD ? '' : `?days=${days}`;

  return { filters, update, periodQuery };
}

export function useReportOverview(days: ReportPeriod) {
  return useQuery({
    queryKey: ['reports', 'overview', days],
    queryFn: async () =>
      (await api.get<{ overview: ReportOverview }>('/reports/overview', { days })).overview,
    placeholderData: (prev) => prev,
  });
}

export function useStudentReports(filters: ReportFilters) {
  return useQuery({
    queryKey: ['reports', 'students', filters],
    queryFn: () =>
      api.get<Paginated<StudentReportRow>>('/reports/students', { ...filters, limit: PAGE_SIZE }),
    placeholderData: (prev) => prev,
  });
}

export function useStudentReport(id: string, days: ReportPeriod) {
  return useQuery({
    queryKey: ['reports', 'student', id, days],
    queryFn: async () =>
      (await api.get<{ report: StudentReport }>(`/reports/students/${id}`, { days })).report,
    placeholderData: (prev) => prev,
  });
}

export function useTeacherReports(filters: ReportFilters) {
  return useQuery({
    queryKey: ['reports', 'teachers', filters],
    queryFn: () =>
      api.get<Paginated<TeacherReportRow>>('/reports/teachers', {
        days: filters.days,
        search: filters.search,
        page: filters.page,
        limit: PAGE_SIZE,
      }),
    placeholderData: (prev) => prev,
  });
}

export function useTeacherReport(id: string, days: ReportPeriod) {
  return useQuery({
    queryKey: ['reports', 'teacher', id, days],
    queryFn: async () =>
      (await api.get<{ report: TeacherReport }>(`/reports/teachers/${id}`, { days })).report,
    placeholderData: (prev) => prev,
  });
}

// Sinf test jurnali: o'quvchi × test, katakda eng yaxshi natija (foiz)
export interface ClassJournal {
  days: number;
  totalQuizzes: number;
  quizzes: { _id: string; title: string }[];
  students: {
    _id: string;
    name: string;
    grade: GradeRef | null;
    scores: Record<string, number>;
    taken: number;
    avg: number | null;
  }[];
  average: { scores: Record<string, number | null>; avg: number | null } | null;
}

export function useClassJournal(
  filters: Pick<ReportFilters, 'days' | 'gradeNumber' | 'gradeLetter'>,
  enabled = true
) {
  const { days, gradeNumber, gradeLetter } = filters;
  return useQuery({
    queryKey: ['reports', 'journal', days, gradeNumber, gradeLetter],
    queryFn: async () =>
      (
        await api.get<{ journal: ClassJournal }>('/reports/classes/journal', {
          days,
          gradeNumber,
          gradeLetter,
        })
      ).journal,
    enabled: enabled && !!gradeNumber,
    placeholderData: (prev) => prev,
  });
}
