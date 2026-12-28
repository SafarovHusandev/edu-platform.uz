import type { Attempt, Question, Quiz, QuizAudience } from '@/types';

// Test ishlash sahifalari: o'quvchi va (o'ziga test berilgan) o'qituvchi uchun
export const QUIZ_TAKER_PATHS: Record<QuizAudience, { list: string; home: string }> = {
  students: { list: '/student/quizzes', home: '/student' },
  teachers: { list: '/teacher/assigned-quizzes', home: '/teacher' },
};

export function isTeacherQuiz(quiz: Pick<Quiz, 'audience'>) {
  return quiz.audience === 'teachers';
}

// Ro'yxatlarda test kimlarga berilganini ko'rsatish uchun
export function teachersCountLabel(quiz: Pick<Quiz, 'targetTeachers' | 'allTeachers'>) {
  if (quiz.allTeachers) return "Barcha o'qituvchilar";
  return `${quiz.targetTeachers?.length ?? 0} ta o'qituvchi`;
}

// Backenddagi config/quizRules.js bilan bir xil: quizni faollashtirish
// (isActive: true) uchun kamida shuncha savol bo'lishi shart — uch bosqich:
// 1-4 (boshlang'ich), 5-8 (o'rta), 9-11 (yuqori).
export const ELEMENTARY_MAX_GRADE = 4;
export const MIDDLE_MAX_GRADE = 8;
export const MIN_QUESTIONS_ELEMENTARY = 10; // 1-4-sinflar uchun
export const MIN_QUESTIONS_MIDDLE = 20; // 5-8-sinflar uchun
export const MIN_QUESTIONS_SENIOR = 25; // 9-11-sinflar uchun

export function getMinQuestions(grade: number | undefined) {
  const g = grade ?? 1;
  if (g <= ELEMENTARY_MAX_GRADE) return MIN_QUESTIONS_ELEMENTARY;
  if (g <= MIDDLE_MAX_GRADE) return MIN_QUESTIONS_MIDDLE;
  return MIN_QUESTIONS_SENIOR;
}

// Bitta quiz endi bir nechta sinfga tayinlanishi mumkin — eng qattiq talabga
// (eng yuqori bosqichga) mos son qaytariladi.
export function getMinQuestionsForGrades(grades: { number: number }[]) {
  if (grades.length === 0) return MIN_QUESTIONS_ELEMENTARY;
  return Math.max(...grades.map((g) => getMinQuestions(g.number)));
}

// O'qituvchilar testida sinf yo'q — bitta savol yetarli (backend bilan bir xil)
export function getQuizMinQuestions(quiz: Pick<Quiz, 'audience' | 'targetGrades'>) {
  return isTeacherQuiz(quiz) ? 1 : getMinQuestionsForGrades(quiz.targetGrades);
}

// Backenddagi quiz.antiCheat standart qiymatlari bilan bir xil — maydon kelmagan
// (eski) testlar uchun ham shu qo'llaniladi
export const DEFAULT_ANTI_CHEAT = { enabled: true, maxViolations: 3 } as const;
export const MAX_ANTI_CHEAT_VIOLATIONS = 20;

export function getAntiCheat(quiz: { antiCheat?: { enabled?: boolean; maxViolations?: number } | null }) {
  return {
    enabled: quiz.antiCheat?.enabled ?? DEFAULT_ANTI_CHEAT.enabled,
    maxViolations: quiz.antiCheat?.maxViolations ?? DEFAULT_ANTI_CHEAT.maxViolations,
  };
}

// O'quvchiga bitta urinishda tushadigan savollar soni: test "har o'quvchiga N ta
// tasodifiy savol" bo'lsa N (savollar undan kam bo'lsa — hammasi), aks holda barcha savollar
export function studentQuestionCount(quiz: {
  questionsCount?: number | null;
  questions?: unknown[] | null;
  questionsPerAttempt?: number | null;
}): number | undefined {
  const pool = quiz.questionsCount ?? quiz.questions?.length;
  if (pool == null) return undefined;
  return quiz.questionsPerAttempt ? Math.min(quiz.questionsPerAttempt, pool) : pool;
}

// Shu urinishda o'quvchiga tushgan savollar: test "har o'quvchiga N ta tasodifiy
// savol" bo'lsa faqat tanlanganlari, aks holda (eski urinishlar ham) testdagi hammasi
export function getAttemptQuestions(
  questions: Question[] | null | undefined,
  attempt: Pick<Attempt, 'questions'>
): Question[] {
  const all = questions ?? [];
  const picked = attempt.questions;
  return picked?.length ? all.filter((q) => picked.includes(q._id)) : all;
}
