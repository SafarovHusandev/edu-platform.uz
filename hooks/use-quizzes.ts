'use client';

import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api-client';
import { refreshCurrentUser } from '@/hooks/use-auth';
import { notifyPremiumRequired } from '@/lib/notify-premium';
import { useAuthStore } from '@/store/auth-store';
import type {
  Attempt,
  AttemptAnswer,
  AttemptViolationKind,
  Paginated,
  Question,
  Quiz,
  QuizAntiCheat,
  QuizAudience,
  QuizShare,
  QuizShareStatus,
} from '@/types';

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

// Student uchun test o'z sinfiga mo'ljallanmagan bo'lsa backend 403 qaytaradi
// ("Bu test sizning sinfingiz uchun emas"), o'qituvchiga berilmagan bo'lsa ham
// ("Bu test sizga berilmagan") — GET /quizzes/:id va POST .../start
export function isWrongGradeError(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.status === 400) &&
    (error.message.includes('sinfingiz uchun') || error.message.includes('sizga berilmagan'))
  );
}

// Token yuboriladi: student uchun backend ro'yxatni o'z sinfi bo'yicha filtrlaydi
// (meta.total ham shu bo'yicha). Mehmonda token yo'q — header qo'shilmaydi.
export function useQuizzes(filters: { page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: ['quizzes', filters],
    queryFn: async () => {
      const result = await api.get<Paginated<Quiz> | { quizzes: Quiz[] }>('/quizzes', {
        ...filters,
      });
      if ('items' in result) return result;
      const items = result.quizzes ?? [];
      return {
        items,
        total: items.length,
        page: filters.page ?? 1,
        limit: filters.limit ?? items.length,
        totalPages: 1,
      } satisfies Paginated<Quiz>;
    },
    placeholderData: (prev) => prev,
  });
}

// O'qituvchining o'ziga ishlash uchun berilgan faol testlar (myAttempts bilan)
export function useAssignedQuizzes() {
  return useQuery({
    queryKey: ['quizzes', 'assigned'],
    queryFn: () => api.get<Paginated<Quiz>>('/quizzes/assigned', { page: 1, limit: 50 }),
  });
}

// Backend /quizzes/my filtrlari — ro'yxatni klientda filtrlamang, shularni yuboring
export interface MyQuizFilters {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  targetType?: 'course' | 'lesson' | 'standalone';
  targetId?: string;
}

export function useQuizzesMy(filters: MyQuizFilters = {}) {
  return useQuery({
    // useQuizzes bilan bir xil filtrda keshi aralashmasin ('quizzes' prefiksi invalidatsiya uchun)
    queryKey: ['quizzes', 'my', filters],
    queryFn: async () => {
      const result = await api.get<Paginated<Quiz> | { quizzes: Quiz[] }>(
        '/quizzes/my',
        { ...filters },
        { skipAuth: false }
      );
      if ('items' in result) return result;
      const items = result.quizzes ?? [];
      return {
        items,
        total: items.length,
        page: filters.page ?? 1,
        limit: filters.limit ?? items.length,
        totalPages: 1,
      } satisfies Paginated<Quiz>;
    },
    placeholderData: (prev) => prev,
  });
}

// O'qituvchining barcha testlari (statistika uchun: saralash va filtr butun ro'yxat bo'yicha).
// Backend bir so'rovda ko'pi bilan 100 ta qaytaradi — qolgan sahifalar ketidan olinadi.
export function useAllMyQuizzes() {
  return useQuery({
    queryKey: ['quizzes', 'my', 'all'],
    queryFn: async () => {
      const fetchPage = (page: number) =>
        api.get<Paginated<Quiz> | { quizzes: Quiz[] }>('/quizzes/my', { page, limit: 100 });
      const first = await fetchPage(1);
      if (!('items' in first)) return first.quizzes ?? [];
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => fetchPage(i + 2))
      );
      return [first, ...rest].flatMap((res) => ('items' in res ? res.items : res.quizzes));
    },
  });
}

// Standart tarifda haftasiga `limit` ta yangi test faollashtiriladi. Premium va admin
// uchun unlimited: true. resetsAt — keyingi dushanba 00:00 (Toshkent).
export interface QuizActivationUsage {
  unlimited: boolean;
  limit: number;
  used: number;
  remaining: number | null;
  resetsAt: string;
}

export function useQuizActivationUsage() {
  const role = useAuthStore((s) => s.user?.role);
  return useQuery({
    // 'quizzes' prefiksi: test yangilanganda hisob ham qayta olinadi
    queryKey: ['quizzes', 'activation-usage'],
    queryFn: async () =>
      (await api.get<{ usage: QuizActivationUsage }>('/quizzes/activation-usage')).usage,
    enabled: role === 'teacher',
    retry: false,
  });
}

export function useQuiz(id: string | undefined) {
  return useQuery({
    queryKey: ['quiz', id],
    queryFn: async () => {
      // Backend token o'qiydi: o'quvchi sinfiga mos bo'lmagan test uchun 403
      const res = await api.get<{ quiz: Quiz; questions: Question[] }>(`/quizzes/${id}`);
      return { ...res.quiz, questions: res.questions };
    },
    enabled: !!id,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 3,
  });
}

export function useQuizWithAnswers(id: string | undefined) {
  return useQuery({
    queryKey: ['quiz-answers', id],
    queryFn: async () => {
      const res = await api.get<{ quiz: Quiz; questions: Question[] }>(`/quizzes/${id}/answers`);
      return { ...res.quiz, questions: res.questions };
    },
    enabled: !!id,
  });
}

export interface TargetGradeInput {
  number: number;
  letter?: string;
  availableFrom?: string | null;
  availableUntil?: string | null;
  maxAttempts?: number;
  timeLimit?: number;
}

export interface QuizPayload {
  title: string;
  description?: string;
  targetType: 'standalone' | 'course' | 'lesson';
  targetId?: string;
  passingScore: number;
  maxAttempts: number;
  timeLimit: number;
  availableFrom?: string | null;
  availableUntil?: string | null;
  targetGrades?: TargetGradeInput[];
  // Yaratishda beriladi, keyin o'zgarmaydi
  audience?: QuizAudience;
  // audience 'teachers' bo'lsa — o'qituvchilar ID'lari
  targetTeachers?: string[];
  // Barcha o'qituvchilarga — targetTeachers kerak emas
  allTeachers?: boolean;
  isActive?: boolean;
  antiCheat?: QuizAntiCheat;
  // Har bir o'quvchiga tasodifiy tushadigan savollar soni; null — hammasi
  questionsPerAttempt?: number | null;
}

export function useCreateQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: QuizPayload) => {
      const res = await api.post<{ quiz: Quiz }>('/quizzes', payload);
      return res.quiz;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Test yaratildi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Test yaratishda xatolik')),
  });
}

export function useUpdateQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<QuizPayload> & { id: string }) => {
      const res = await api.patch<{ quiz: Quiz }>(`/quizzes/${id}`, payload);
      return res.quiz;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['quiz', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['quiz-answers', variables.id] });
      toast.success('Test yangilandi');
    },
    onError: (error) => {
      // Haftalik faollashtirish limiti tugagan
      if (error instanceof ApiError && error.code === 'PREMIUM_REQUIRED') {
        notifyPremiumRequired(error.message);
        queryClient.invalidateQueries({ queryKey: ['quizzes', 'activation-usage'] });
        return;
      }
      toast.error(errorMessage(error, 'Testni yangilashda xatolik'));
    },
  });
}

export function useDeleteQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/quizzes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success("Test o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "Testni o'chirishda xatolik")),
  });
}

export interface QuestionPayload {
  text: string;
  type: 'multiple_choice' | 'true_false' | 'open_ended';
  options?: { label: string; text: string }[];
  correctAnswer?: number | boolean;
  sampleAnswer?: string;
  points: number;
}

export function useAddQuestion(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: QuestionPayload) => {
      const res = await api.post<{ question: Question }>(`/quizzes/${quizId}/questions`, payload);
      return res.question;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-answers', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success("Savol qo'shildi");
    },
    onError: (error) => toast.error(errorMessage(error, "Savol qo'shishda xatolik")),
  });
}

export interface BulkAddQuestionsResult {
  created: Question[];
  failed: { index: number; message: string }[];
}

// Har bir savol alohida, ketma-ket POST qilinadi (backend'da bulk endpoint yo'q)
// va xato bo'lgan savol butun partiyani to'xtatmaydi — natijada yaroqli
// savollar baribir qo'shiladi, xatolari esa alohida qaytariladi.
export function useBulkAddQuestions(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payloads: QuestionPayload[]): Promise<BulkAddQuestionsResult> => {
      const created: Question[] = [];
      const failed: { index: number; message: string }[] = [];
      for (let i = 0; i < payloads.length; i++) {
        try {
          const res = await api.post<{ question: Question }>(
            `/quizzes/${quizId}/questions`,
            payloads[i]
          );
          created.push(res.question);
        } catch (error) {
          failed.push({ index: i, message: errorMessage(error, "Noma'lum xatolik") });
        }
      }
      return { created, failed };
    },
    onSuccess: ({ created, failed }) => {
      queryClient.invalidateQueries({ queryKey: ['quiz-answers', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      if (created.length > 0) {
        toast.success(
          `${created.length} ta savol qo'shildi` +
            (failed.length > 0 ? `, ${failed.length} tasi xato bilan o'tkazib yuborildi` : '')
        );
      } else if (failed.length > 0) {
        toast.error("Birorta ham savol qo'shilmadi");
      }
    },
  });
}

export function useUpdateQuestion(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<QuestionPayload> & { id: string }) => {
      const res = await api.patch<{ question: Question }>(`/quizzes/questions/${id}`, payload);
      return res.question;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-answers', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
      toast.success('Savol yangilandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Savolni yangilashda xatolik')),
  });
}

export function useDeleteQuestion(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/quizzes/questions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-answers', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success("Savol o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "Savolni o'chirishda xatolik")),
  });
}

// "Bu test sizning sinfingiz uchun emas" (403) xatosi alohida ko'rsatiladi
// (test sahifasida xabar sifatida) — shu sabab bu yerda toast chiqarilmaydi.
export function useStartAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (quizId: string) => {
      const res = await api.post<{ attempt: Attempt }>(`/quizzes/${quizId}/start`);
      return res.attempt;
    },
    // Boshlangan urinishni keshga darhol qo'shamiz: test sahifasi ochilganda
    // eski ma'lumot bilan "Boshlash" ekranini ko'rsatib qo'ymasin
    onSuccess: (attempt, quizId) => {
      queryClient.setQueryData<MyAttemptsResult>(['my-attempts', quizId], (old) =>
        old ? { ...old, attempts: [attempt, ...old.attempts] } : old
      );
      queryClient.invalidateQueries({ queryKey: ['my-attempts', quizId] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
    },
    onError: (error) => {
      if (isWrongGradeError(error)) return;
      toast.error(errorMessage(error, 'Testni boshlashda xatolik'));
    },
  });
}

// Backend vaqt limitini tekshiradi: muddati o'tgan urinish submit qilinsa 400
// "Vaqt tugagan (X daqiqa) — bu urinish bekor qilindi" qaytadi va urinish
// "expired" holatiga o'tadi.
export function isAttemptExpiredError(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 400) return false;
  // Eski backend versiyasi uchun matn bo'yicha zaxira tekshiruv
  return error.code === 'ATTEMPT_EXPIRED' || error.message.includes('Vaqt tugagan');
}

// Vaqt tugash xatosi chaqiruvchi komponentda alohida ekran sifatida
// ko'rsatiladi — shu sabab bu yerda toast chiqarilmaydi.
export function useSubmitAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      attemptId,
      answers,
      autoSubmitReason,
    }: {
      attemptId: string;
      answers: AttemptAnswer[];
      // Test o'quvchi tugmasi bilan emas, avtomatik yakunlansa — o'qituvchiga ko'rsatiladi
      autoSubmitReason?: 'violations' | 'time';
    }) => {
      const res = await api.post<{ attempt: Attempt }>(`/quizzes/attempts/${attemptId}/submit`, {
        answers,
        ...(autoSubmitReason ? { autoSubmitReason } : {}),
      });
      return res.attempt;
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['my-attempts'] });
      await refreshCurrentUser();
      toast.success('Test yakunlandi');
    },
    onError: (error) => {
      if (isAttemptExpiredError(error)) {
        queryClient.invalidateQueries({ queryKey: ['my-attempts'] });
        return;
      }
      toast.error(errorMessage(error, 'Testni yuborishda xatolik'));
    },
  });
}

// Test vaqtida o'quvchi test oynasidan chiqqanini (anti-cheat) backendga yozadi.
// Xato bo'lsa jim o'tkaziladi — test baribir davom etadi, son frontendda ham sanaladi.
// Test davomida belgilangan javoblarni serverga saqlaydi (baholanmaydi). O'quvchi
// yubormay ketsa, vaqt tugagach backend shular bo'yicha baholaydi. Xato bo'lsa
// false qaytadi — keyingi o'zgarishda qayta uriniladi
export async function saveAttemptDraft(attemptId: string, answers: AttemptAnswer[]) {
  try {
    await api.put(`/quizzes/attempts/${attemptId}/answers`, { answers });
    return true;
  } catch {
    return false;
  }
}

export async function logAttemptViolation(
  attemptId: string,
  violation: { kind: AttemptViolationKind; durationMs?: number | null }
) {
  try {
    await api.post(`/quizzes/attempts/${attemptId}/violations`, violation);
  } catch {
    // tarmoq xatosi — e'tiborsiz
  }
}

export interface MyAttemptsResult {
  attempts: Attempt[];
  attemptsUsed: number;
  attemptsRemaining: number;
  maxAttempts: number;
}

export function useMyAttempts(quizId: string | undefined) {
  return useQuery({
    queryKey: ['my-attempts', quizId],
    queryFn: async () => {
      const res = await api.get<MyAttemptsResult | Attempt[]>(`/quizzes/${quizId}/my-attempts`);
      if (Array.isArray(res)) {
        return { attempts: res, attemptsUsed: res.length, attemptsRemaining: 0, maxAttempts: 0 };
      }
      return res;
    },
    enabled: !!quizId,
  });
}

// Testlar ro'yxatida har bir test uchun urinishlar holatini ko'rsatish uchun.
// useMyAttempts bilan bir xil kalit — test sahifasiga o'tilganda kesh tayyor.
export function useMyAttemptsMany(quizIds: string[]) {
  return useQueries({
    queries: quizIds.map((quizId) => ({
      queryKey: ['my-attempts', quizId],
      queryFn: async (): Promise<MyAttemptsResult> => {
        const res = await api.get<MyAttemptsResult | Attempt[]>(`/quizzes/${quizId}/my-attempts`);
        if (Array.isArray(res)) {
          return { attempts: res, attemptsUsed: res.length, attemptsRemaining: 0, maxAttempts: 0 };
        }
        return res;
      },
    })),
  });
}

export function useQuizResults(quizId: string | undefined) {
  return useQuery({
    queryKey: ['quiz-results', quizId],
    queryFn: async () => {
      const res = await api.get<Attempt[] | { attempts: Attempt[] }>(`/quizzes/${quizId}/results`);
      return Array.isArray(res) ? res : res.attempts;
    },
    enabled: !!quizId,
  });
}

export function useReviewOpenEnded(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      attemptId,
      reviewedAnswers,
    }: {
      attemptId: string;
      reviewedAnswers: {
        questionId: string;
        pointsEarned: number;
        isCorrect: boolean;
        feedback?: string;
      }[];
    }) => {
      const res = await api.patch<{ attempt: Attempt }>(`/quizzes/attempts/${attemptId}/review`, {
        reviewedAnswers,
      });
      return res.attempt;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-results', quizId] });
      queryClient.invalidateQueries({ queryKey: ['pending-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['teacher-stats'] });
      queryClient.invalidateQueries({ queryKey: ['quizzes', 'my'] });
      toast.success('Baholandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Baholashda xatolik')),
  });
}

// Bitta urinishni savol-javob tafsiloti bilan olish (student o'zi yoki
// teacher/admin/superadmin).
export function useAttempt(attemptId: string | undefined) {
  return useQuery({
    queryKey: ['attempt', attemptId],
    queryFn: async () => {
      const res = await api.get<{ attempt: Attempt } | Attempt>(`/quizzes/attempts/${attemptId}`);
      return 'attempt' in res ? res.attempt : res;
    },
    enabled: !!attemptId,
  });
}

// Faqat superadmin: texnik xato bo'lgan urinishni o'chiradi. Student qayta urina
// oladi, berilgan diamond esa backend tomonidan avtomatik qaytarib olinadi.
export function useDeleteAttempt(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attemptId: string) => api.delete(`/quizzes/attempts/${attemptId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-results', quizId] });
      queryClient.invalidateQueries({ queryKey: ['pending-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['teacher-stats'] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success("Urinish o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "Urinishni o'chirishda xatolik")),
  });
}

// --- Testlarni o'qituvchilar orasida ulashish (nusxa orqali) ---

export function useQuizShares(
  direction: 'incoming' | 'outgoing',
  status?: QuizShareStatus,
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey: ['quiz-shares', direction, status ?? 'all'],
    queryFn: async () => {
      // incoming'da fromTeacher, outgoing'da toTeacher populatsiya qilingan
      const res = await api.get<{ shares: QuizShare[] }>(
        `/quizzes/shares/${direction}`,
        status ? { status } : undefined
      );
      return res.shares;
    },
  });
}

export function useShareQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ quizId, toTeacherPhone }: { quizId: string; toTeacherPhone: string }) =>
      // Javobdagi share populatsiya qilinmagan — ko'rsatish uchun ro'yxat qayta so'raladi
      api.post(`/quizzes/${quizId}/share`, { toTeacherPhone }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-shares', 'outgoing'] });
      toast.success('Test ulashildi — qabul qiluvchi tasdiqlashi kutilmoqda');
    },
    onError: (error) => toast.error(errorMessage(error, 'Testni ulashishda xatolik')),
  });
}

export function useAcceptQuizShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (shareId: string) => {
      const res = await api.patch<{ clonedQuiz: Quiz }>(`/quizzes/shares/${shareId}/accept`);
      return res.clonedQuiz;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-shares'] });
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Test qabul qilindi — endi sinfingizni tanlang');
    },
    onError: (error) => toast.error(errorMessage(error, 'Qabul qilishda xatolik')),
  });
}

export function useRejectQuizShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shareId: string) => api.patch(`/quizzes/shares/${shareId}/reject`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-shares'] });
      toast.success('Ulashish rad etildi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Rad etishda xatolik')),
  });
}

// Baholash kutayotgan urinishlar (o'qituvchi: o'z testlari, admin: hammasi).
// Eng eski topshirilgan birinchi; student va quiz populatsiya qilingan.
export function usePendingReviews(
  params: { quizId?: string; page?: number; limit?: number } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: ['pending-reviews', params],
    queryFn: () =>
      api.get<{ items: Attempt[]; total: number }>('/quizzes/pending-reviews', { ...params }),
    enabled: options.enabled ?? true,
    placeholderData: (prev) => prev,
  });
}

export function usePendingReviewsCount(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['pending-reviews', 'count'],
    queryFn: async () => {
      const res = await api.get<{ count: number }>('/quizzes/pending-reviews/count');
      return res.count;
    },
    enabled: options.enabled ?? true,
    refetchInterval: 120_000,
  });
}
