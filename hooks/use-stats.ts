"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api-client"
import type { Paginated, TeacherRanking, TeacherStats } from "@/types"

export interface AdminStats {
  students: number
  teachers: number
  pendingUsers: number
  pendingRedemptions: number
  activePremium: number
  // Joriy Toshkent kalendar oyi, tiyinda
  paymentsThisMonth: { total: number; count: number }
}

export interface StudentStats {
  completedLessons: number
  certificatesCount: number
  rank: number | null
  activeQuizzesCount: number
}

export type TopTeachersResult = Paginated<TeacherRanking> & {
  me?: { rank: number; activityScore: number } | null
}

// Backend javobi `{ stats: {...} }` (teacher kabi) yoki to'g'ridan-to'g'ri obyekt bo'lishi mumkin
function unwrapStats<T extends object>(res: T | { stats: T }): T {
  return "stats" in res && res.stats && typeof res.stats === "object" ? (res.stats as T) : (res as T)
}

export function useTeacherStats() {
  return useQuery({
    queryKey: ["teacher-stats"],
    queryFn: async () => {
      const res = await api.get<{ stats: TeacherStats }>("/stats/teacher")
      return res.stats
    },
  })
}

export type QuizTrendDays = 7 | 30 | 90

// Urinish bo'lmasa avgScore va passRate — null
export interface QuizPeriodResult {
  attempts: number
  avgScore: number | null
  passRate: number | null
}

// from/to — Toshkent kunlari ("2026-12-04"); kunlik nuqtada ikkalasi bir xil
export type QuizTrendPoint = QuizPeriodResult & { from: string; to: string }

export interface QuizTrends {
  days: QuizTrendDays
  bucket: "day" | "week"
  summary: QuizPeriodResult
  previous: QuizPeriodResult
  timeline: QuizTrendPoint[]
  // Faqat shu davrda ishlangan testlar
  quizzes: (QuizPeriodResult & { quiz: string })[]
}

// days berilmasa (butun davr) so'rov yuborilmaydi
// keepPrevious — davr almashganda yangi javob kelguncha eskisi ko'rinib turadi
export function useTeacherQuizTrends(
  days: QuizTrendDays | null,
  { keepPrevious = false }: { keepPrevious?: boolean } = {}
) {
  return useQuery({
    queryKey: ["teacher-stats", "quizzes", days],
    queryFn: async () => {
      const res = await api.get<{ trends: QuizTrends }>("/stats/teacher/quizzes", { days: days! })
      return res.trends
    },
    enabled: days !== null,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  })
}

// Ochiq — istalgan login qilgan foydalanuvchi (student/teacher/admin) ko'ra oladi,
// o'quvchilar reytingi bilan bir xil ochiqlik darajasida.
export function useTopTeachers(page = 1, limit = 10, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["top-teachers", page, limit],
    queryFn: () => api.get<TopTeachersResult>("/stats/top-teachers", { page, limit }),
    placeholderData: (prev) => prev,
    enabled: options.enabled,
  })
}

export function useAdminStats(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => unwrapStats(await api.get<AdminStats | { stats: AdminStats }>("/stats/admin")),
    enabled: options.enabled ?? true,
  })
}

export function useStudentStats() {
  return useQuery({
    queryKey: ["student-stats"],
    queryFn: async () =>
      unwrapStats(await api.get<StudentStats | { stats: StudentStats }>("/stats/student")),
  })
}

// Oylik to'lovlar — Toshkent kalendar oyi bo'yicha, summalar tiyinda.
// To'lovsiz oylar ham 0 bilan keladi.
export interface MonthlyPaymentsRow {
  month: string // "2026-12"
  total: number
  count: number
  wallet: number
  course: number
  premium: number
  donation: number
}

export function useMonthlyPayments(months = 12, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["payments-monthly", months],
    queryFn: async () => {
      const res = await api.get<{ months: MonthlyPaymentsRow[] }>("/stats/payments-monthly", { months })
      return res.months
    },
    placeholderData: (prev) => prev,
    enabled: options.enabled ?? true,
  })
}

export type DailyPaymentsRow = Omit<MonthlyPaymentsRow, "month"> & {
  date: string // "2026-12-04"
}

export function useDailyPayments(days = 30, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["payments-daily", days],
    queryFn: async () => {
      const res = await api.get<{ days: DailyPaymentsRow[] }>("/stats/payments-daily", { days })
      return res.days
    },
    placeholderData: (prev) => prev,
    enabled: options.enabled ?? true,
  })
}
