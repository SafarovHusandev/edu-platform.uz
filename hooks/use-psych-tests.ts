'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, validationMessages } from '@/lib/api-client';
import type { Paginated } from '@/types';

export interface PsychType {
  code: string;
  name: string;
  description?: string;
  professions?: string[];
}

// null — cheklov yo'q (sinfda: testning umumiy sozlamasi ishlaydi)
export interface PsychSchedule {
  availableFrom?: string | null;
  availableUntil?: string | null;
  maxAttempts?: number | null;
  // Daqiqada
  timeLimit?: number | null;
}

export type PsychTargetGrade = PsychSchedule & { number: number; letter?: string | null };

export interface PsychTest extends PsychSchedule {
  _id: string;
  title: string;
  description?: string;
  types: PsychType[];
  isActive: boolean;
  // Bo'sh — hamma sinfga
  targetGrades?: PsychTargetGrade[];
  // Yaratgan foydalanuvchi o'chirilgan bo'lsa null
  createdBy?: { _id: string; name: string } | null;
}

export type PsychTestListItem = PsychTest & { questionCount: number; participants: number };

export interface PsychOption {
  label: string;
  typeCode: string;
}

export interface PsychQuestion {
  _id: string;
  order: number;
  optionA: PsychOption;
  optionB: PsychOption;
}

export interface PsychTestPayload extends PsychSchedule {
  title: string;
  description: string;
  isActive: boolean;
  types: PsychType[];
  targetGrades: PsychTargetGrade[];
}

export type PsychQuestionPayload = Omit<PsychQuestion, '_id'>;

export interface PsychStats {
  test: { _id: string; title: string };
  participants: number;
  types: { code: string; name: string; topCount: number; avgScore: number }[];
  // Har bir o'quvchi natijasini faqat testni yaratgan psixolog va admin ko'radi
  canViewResults?: boolean;
}

export interface PsychStatsFilters {
  grade?: number;
  gradeLetter?: string;
}

export interface PsychStudentResult {
  _id: string;
  // Hisobi o'chirilgan o'quvchida null
  student: { _id: string; name: string } | null;
  grade: { number: number; letter: string | null };
  ranked: { code: string; name: string; score: number }[];
  // answeredCount kam bo'lsa — vaqt tugab qolgan. Eski natijalarda questionCount null
  questionCount?: number | null;
  answeredCount?: number;
  createdAt: string;
}

export interface StudentPsychTest extends PsychSchedule {
  _id: string;
  title: string;
  description?: string;
  questionCount: number;
  // O'quvchining sinfi bo'yicha
  status?: 'open' | 'upcoming' | 'closed';
  // null — cheklanmagan
  attemptsLeft?: number | null;
  // Vaqti cheklangan test boshlangan, vaqti hali tugamagan
  inProgress?: boolean;
  lastResult: { _id: string; createdAt: string } | null;
}

export interface StudentPsychQuestion {
  _id: string;
  order: number;
  optionA: { label: string };
  optionB: { label: string };
}

export interface PsychResult {
  _id: string;
  test: string;
  testTitle: string;
  student: { _id: string; name: string } | string | null;
  grade?: { number: number | null; letter: string | null };
  topTypeCode: string;
  questionCount?: number | null;
  answers?: unknown[];
  ranked: (PsychType & { score: number })[];
  createdAt: string;
}

const KEY = 'psych-tests';

function errorMessage(error: unknown, fallback: string) {
  const messages = validationMessages(error);
  if (messages.length) return messages.join('\n');
  return error instanceof Error ? error.message : fallback;
}

// Har bir o'zgarishdan keyin ro'yxat, test va statistika birga yangilanadi
function usePsychMutation<V, R>(fn: (values: V) => Promise<R>, success: string, fallback: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      return queryClient.invalidateQueries({ queryKey: [KEY] });
    },
    onError: (error) => toast.error(errorMessage(error, fallback)),
  });
}

// --- Boshqaruv (admin, psixolog) ---

export function useManagePsychTests() {
  return useQuery({
    queryKey: [KEY, 'manage'],
    queryFn: async () => (await api.get<{ tests: PsychTestListItem[] }>('/psych-tests/manage')).tests,
  });
}

export function useManagePsychTest(id: string) {
  return useQuery({
    queryKey: [KEY, 'manage', id],
    queryFn: () =>
      api.get<{ test: PsychTest; questions: PsychQuestion[] }>(`/psych-tests/${id}/manage`),
  });
}

export function usePsychStats(id: string, filters: PsychStatsFilters) {
  return useQuery({
    queryKey: [KEY, 'stats', id, filters],
    queryFn: () => api.get<PsychStats>(`/psych-tests/${id}/stats`, { ...filters }),
    placeholderData: (prev) => prev,
  });
}

// PUT'da yuborilmagan maydon o'zgarmaydi
export function useSavePsychTest(id?: string) {
  return usePsychMutation(
    async (payload: Partial<PsychTestPayload>) => {
      const res = id
        ? await api.put<{ test: PsychTest }>(`/psych-tests/${id}`, payload)
        : await api.post<{ test: PsychTest }>('/psych-tests', payload);
      return res.test;
    },
    id ? 'Test yangilandi' : 'Test yaratildi',
    'Testni saqlashda xatolik'
  );
}

export function useDeletePsychTest() {
  return usePsychMutation(
    (id: string) => api.delete(`/psych-tests/${id}`),
    "Test o'chirildi",
    "Testni o'chirishda xatolik"
  );
}

export function useSavePsychQuestion(testId: string, questionId?: string) {
  const path = `/psych-tests/${testId}/questions`;
  return usePsychMutation(
    (payload: PsychQuestionPayload) =>
      questionId ? api.put(`${path}/${questionId}`, payload) : api.post(path, payload),
    questionId ? 'Savol yangilandi' : "Savol qo'shildi",
    'Savolni saqlashda xatolik'
  );
}

export function useDeletePsychQuestion(testId: string) {
  return usePsychMutation(
    (questionId: string) => api.delete(`/psych-tests/${testId}/questions/${questionId}`),
    "Savol o'chirildi",
    "Savolni o'chirishda xatolik"
  );
}

// Xatolar toast emas, oynaning o'zida qator raqamlari bilan ko'rsatiladi
export function useImportPsychQuestions(testId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post<{ added: number }>(`/psych-tests/${testId}/questions/bulk-import`, formData);
    },
    onSuccess: ({ added }) => {
      toast.success(`${added} ta savol qo'shildi`);
      return queryClient.invalidateQueries({ queryKey: [KEY] });
    },
  });
}

type PsychResultsFilters = PsychStatsFilters & { search?: string };

const fetchPsychResults = (id: string, params: PsychResultsFilters & { page: number; limit: number }) =>
  api.get<Paginated<PsychStudentResult>>(`/psych-tests/${id}/results`, { ...params });

export function usePsychTestResults(id: string, params: PsychResultsFilters & { page: number }) {
  return useQuery({
    queryKey: [KEY, 'results', id, params],
    queryFn: () => fetchPsychResults(id, { ...params, limit: 20 }),
    placeholderData: (prev) => prev,
  });
}

// Excel uchun: filtrga mos hamma natija, sahifama-sahifa
export async function fetchAllPsychResults(id: string, filters: PsychResultsFilters) {
  const items: PsychStudentResult[] = [];
  for (let page = 1; ; page += 1) {
    const data = await fetchPsychResults(id, { ...filters, page, limit: 100 });
    items.push(...data.items);
    if (page >= data.totalPages) return items;
  }
}

// --- O'quvchi ---

export function useStudentPsychTests({ enabled = true } = {}) {
  return useQuery({
    enabled,
    queryKey: [KEY, 'student'],
    queryFn: async () => (await api.get<{ tests: StudentPsychTest[] }>('/psych-tests')).tests,
    // Ochilish vaqti kelganda "Boshlash" o'zi yonsin
    refetchInterval: 60_000,
  });
}

export type StudentPsychTestInfo = Pick<
  StudentPsychTest,
  '_id' | 'title' | 'description' | 'questionCount' | 'timeLimit' | 'maxAttempts' | 'attemptsLeft' | 'inProgress'
>;

// Boshlaydi yoki boshlanganini davom ettiradi. Tugash payti brauzer soati bo'yicha hisoblanadi
export function useStartPsychTest(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { attempt, questions } = await api.post<{
        attempt: { _id: string; remainingMs: number };
        questions: StudentPsychQuestion[];
      }>(`/psych-tests/${id}/start`);
      return { attemptId: attempt._id, endsAt: Date.now() + attempt.remainingMs, questions };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [KEY, 'student'], exact: true });
    },
    onError: (error) => toast.error(errorMessage(error, 'Testni boshlashda xatolik')),
  });
}

// Test ishlanayotganda savollar almashib qolmasin: qayta so'ralmaydi, keyingi kirishda yangidan
export function useStudentPsychTest(id: string) {
  return useQuery({
    queryKey: [KEY, 'student', id],
    queryFn: () =>
      api.get<{
        test: StudentPsychTestInfo;
        // timeLimit bo'lsa bo'sh: savollar taymer boshlangach keladi (useStartPsychTest)
        questions: StudentPsychQuestion[];
      }>(`/psych-tests/${id}`),
    staleTime: Infinity,
    gcTime: 0,
  });
}

export function useSubmitPsychTest(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (answers: { question: string; choice: 'A' | 'B' }[]) =>
      (await api.post<{ result: PsychResult }>(`/psych-tests/${id}/submit`, { answers })).result,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [KEY, 'student'], exact: true });
    },
    onError: (error) => toast.error(errorMessage(error, 'Javoblarni yuborishda xatolik')),
  });
}

export function usePsychResult(testId: string, resultId: string) {
  return useQuery({
    queryKey: [KEY, 'result', testId, resultId],
    queryFn: async () =>
      (await api.get<{ result: PsychResult }>(`/psych-tests/${testId}/results/${resultId}`)).result,
  });
}
