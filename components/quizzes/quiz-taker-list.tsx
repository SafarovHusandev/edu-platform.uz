'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { UseQueryResult } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonList } from '@/components/ui/skeleton';
import { StatusPill, type StatusPillTone } from '@/components/dashboard/dashboard-ui';
import { StartQuizDialog } from '@/components/quizzes/start-quiz-dialog';
import { requestQuizFullscreen } from '@/hooks/use-quiz-proctoring';
import { getAntiCheat, QUIZ_TAKER_PATHS, studentQuestionCount } from '@/lib/quiz-rules';
import { FilterPills } from '@/components/ui/filter-pills';
import { useMyAttemptsMany, useStartAttempt, type MyAttemptsResult } from '@/hooks/use-quizzes';
import { useAuthStore } from '@/store/auth-store';
import { formatTashkentDateTime, formatTimeLeft } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Grade, Quiz, Paginated, QuizAudience, QuizMyAttempts, QuizTargetType } from '@/types';

const TYPE_LABELS: Record<QuizTargetType, string> = {
  course: 'Kurs',
  lesson: 'Dars',
  standalone: 'Mustaqil',
};

// Test qatorining holati (getRowState bilan bir xil tartibda)
type RowStatusKey = 'upcoming' | 'in_progress' | 'exhausted' | 'closed' | 'solved' | 'new';

// O'quvchi uchun filtr. Faol emas — muddati o'tgan yoki shu o'quvchining
// urinishlari tugagan testlar; qolgani (hali ochilmaganlari ham) faol.
type StatusFilter = 'all' | 'active' | 'inactive';

const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'Barchasi',
  active: 'Faol',
  inactive: 'Faol emas',
};

const STATUS_FILTER_GROUPS: Record<Exclude<StatusFilter, 'all'>, RowStatusKey[]> = {
  active: ['new', 'upcoming', 'in_progress', 'solved'],
  inactive: ['closed', 'exhausted'],
};

const EMPTY_FILTER_TITLES: Record<Exclude<StatusFilter, 'all'>, string> = {
  active: "Faol testlar yo'q",
  inactive: "Faol bo'lmagan testlar yo'q",
};

function matchesFilter(key: RowStatusKey, filter: StatusFilter) {
  return filter === 'all' || STATUS_FILTER_GROUPS[filter].includes(key);
}

interface QuizRowState {
  status: { key: RowStatusKey; label: string; tone: StatusPillTone };
  note: { text: string; className: string } | null;
  attemptsLabel: string;
  remainingLabel: string | null;
  action: { label: string; variant: 'default' | 'outline'; disabled?: boolean; start?: boolean };
  timeLimit: number | null | undefined;
  remaining: number;
  max: number;
  best: number | null;
}

// Sinfga xos sozlamalar (ochilish vaqti, urinishlar, vaqt limiti) uchun
function myTargetGrade(quiz: Quiz, grade: Grade | undefined) {
  if (!grade?.number) return undefined;
  return quiz.targetGrades.find(
    (tg) => tg.number === grade.number && (!tg.letter || tg.letter === grade.letter)
  );
}

// Urinishlar xulosasi: GET /quizzes javobidagi myAttempts yoki (eski backend
// uchun zaxira) GET /quizzes/:id/my-attempts natijasidan
function attemptsSummary(
  quiz: Quiz,
  fallback: MyAttemptsResult | undefined
): QuizMyAttempts | undefined {
  if (quiz.myAttempts) return quiz.myAttempts;
  if (!fallback) return undefined;
  const scores = fallback.attempts
    .filter((a) => a.status === 'reviewed' && a.scorePercent != null)
    .map((a) => a.scorePercent!);
  return {
    attemptsUsed: fallback.attemptsUsed,
    attemptsRemaining: fallback.attemptsRemaining,
    maxAttempts: fallback.maxAttempts,
    bestScorePercent: scores.length > 0 ? Math.max(...scores) : null,
    hasInProgress: fallback.attempts.some((a) => a.status === 'in_progress'),
    lastStatus: null,
  };
}

// Test qatori uchun holat, izoh va tugma
function getRowState(
  quiz: Quiz,
  grade: Grade | undefined,
  attempts: QuizMyAttempts | undefined
): QuizRowState {
  const tg = myTargetGrade(quiz, grade);
  const from = tg?.availableFrom ?? quiz.availableFrom;
  const until = tg?.availableUntil ?? quiz.availableUntil;
  const now = Date.now();
  const max = attempts?.maxAttempts || tg?.effectiveMaxAttempts || quiz.maxAttempts;
  const remaining = attempts?.attemptsRemaining ?? max;
  const used = attempts?.attemptsUsed ?? 0;
  const inProgress = !!attempts?.hasInProgress;
  const best = attempts?.bestScorePercent ?? null;
  const timeLimit = tg?.effectiveTimeLimit ?? tg?.timeLimit ?? quiz.timeLimit;

  const base = {
    remaining,
    max,
    best,
    attemptsLabel:
      remaining === 0 ? 'Tugagan' : used > 0 ? `${max} tadan ${remaining} tasi qoldi` : `${max} ta`,
    remainingLabel:
      remaining === 0
        ? null
        : used > 0
          ? `${max} urinishdan ${remaining} tasi qoldi`
          : `${max} ta urinish`,
    timeLimit,
  };

  if (from && new Date(from).getTime() > now) {
    return {
      ...base,
      status: { key: 'upcoming', label: 'Kutilmoqda', tone: 'warning' },
      note: {
        text: `Boshlanish: ${formatTashkentDateTime(from)} (Toshkent)`,
        className: 'text-gold-foreground',
      },
      action: { label: 'Boshlash', variant: 'default', disabled: true },
    };
  }

  const closed = !!until && new Date(until).getTime() < now;
  const deadlineNote = until && !closed ? formatTimeLeft(until) : null;
  const urgent = !!until && new Date(until).getTime() - now < 24 * 3_600_000;

  if (inProgress && !closed) {
    return {
      ...base,
      status: { key: 'in_progress', label: 'Davom etmoqda', tone: 'primary' },
      note: deadlineNote
        ? { text: `Tugashiga ${deadlineNote}`, className: 'text-destructive' }
        : null,
      action: { label: 'Davom ettirish', variant: 'default' },
    };
  }

  if (used > 0 && (remaining === 0 || closed)) {
    return {
      ...base,
      status: { key: 'exhausted', label: 'Tugagan', tone: 'success' },
      note: {
        text: `Urinishlar tugadi${best != null ? ` · ${best} ball` : ''}`,
        className: 'text-muted-foreground',
      },
      action: { label: 'Natijalar', variant: 'outline' },
    };
  }

  if (closed) {
    return {
      ...base,
      status: { key: 'closed', label: 'Yopilgan', tone: 'neutral' },
      note: { text: 'Test muddati tugagan', className: 'text-muted-foreground' },
      action: { label: "Ko'rish", variant: 'outline' },
    };
  }

  if (used > 0) {
    const passed = best != null && best >= quiz.passingScore;
    return {
      ...base,
      status: { key: 'solved', label: 'Yechilgan', tone: 'success' },
      note:
        best != null
          ? passed
            ? { text: `Eng yaxshi: ${best} ball · o'tdi`, className: 'text-success' }
            : {
                text: `Eng yaxshi: ${best} ball · o'tish uchun ${quiz.passingScore}`,
                className: 'text-gold-foreground',
              }
          : { text: 'Natija tekshirilmoqda', className: 'text-muted-foreground' },
      // O'tolmagan bo'lsa — shu yerdan qayta boshlaydi; natijalar test nomi orqali ochiladi
      action:
        best != null && !passed
          ? { label: 'Qayta urinish', variant: 'default', start: true }
          : { label: 'Natijalar', variant: 'outline' },
    };
  }

  return {
    ...base,
    status: { key: 'new', label: 'Urinilmagan', tone: 'neutral' },
    note: deadlineNote
      ? {
          text: urgent ? `Tugashiga ${deadlineNote}` : `${formatTashkentDateTime(until!)} gacha`,
          className: urgent ? 'text-destructive' : 'text-muted-foreground',
        }
      : null,
    action: { label: 'Boshlash', variant: 'default', start: true },
  };
}

// Ikkinchi ustun: o'quvchida test turi, o'qituvchida testni kim bergani
function originLabel(quiz: Quiz, audience: QuizAudience) {
  if (audience === 'students') return TYPE_LABELS[quiz.targetType];
  return typeof quiz.createdBy === 'object' ? (quiz.createdBy?.name ?? '—') : '—';
}

function QuizAction({
  quiz,
  state,
  listHref,
  onStart,
}: {
  quiz: Quiz;
  state: QuizRowState;
  listHref: string;
  onStart: (quiz: Quiz, state: QuizRowState) => void;
}) {
  if (state.action.start) {
    return <Button onClick={() => onStart(quiz, state)}>{state.action.label}</Button>;
  }
  if (state.action.disabled) {
    return (
      <Button variant="secondary" disabled>
        {state.action.label}
      </Button>
    );
  }
  return (
    <Button variant={state.action.variant} render={<Link href={`${listHref}/${quiz._id}`} />}>
      {state.action.label}
    </Button>
  );
}

function questionsAndTime(quiz: Quiz, timeLimit: number | null | undefined) {
  const count = studentQuestionCount(quiz);
  return [count != null ? `${count} savol` : null, timeLimit ? `${timeLimit} daq` : null]
    .filter(Boolean)
    .join(' · ');
}

// Ishlanadigan testlar ro'yxati: o'quvchida — sinfi testlari, o'qituvchida — o'ziga berilganlari
export function QuizTakerList({
  audience,
  query,
}: {
  audience: QuizAudience;
  query: UseQueryResult<Paginated<Quiz>>;
}) {
  const { data, isLoading, isError, refetch } = query;
  const listHref = QUIZ_TAKER_PATHS[audience].list;
  const isStudent = audience === 'students';
  const grade = useAuthStore((s) => s.user?.grade);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const router = useRouter();
  const startAttempt = useStartAttempt();
  const [toStart, setToStart] = useState<{ quiz: Quiz; state: QuizRowState } | null>(null);

  // Tasdiqlangach urinish shu yerda boshlanadi va test ekraniga o'tiladi.
  // Xato bo'lsa ham test sahifasiga o'tamiz — sababini o'sha yerda ko'rsatadi.
  function confirmStart() {
    if (!toStart) return;
    const quizId = toStart.quiz._id;
    // To'liq ekranga faqat bosish paytida o'tish mumkin — test sahifasi ochilguncha shu yerda
    if (getAntiCheat(toStart.quiz).enabled) requestQuizFullscreen();
    const open = () => {
      setToStart(null);
      router.push(`${listHref}/${quizId}`);
    };
    startAttempt.mutate(quizId, { onSuccess: open, onError: open });
  }

  // GET /quizzes student uchun backend'da o'z sinfi bo'yicha filtrlanadi
  // (sinf belgilanmagan bo'lsa ro'yxat bo'sh keladi) — frontend qayta filtrlamaydi.
  const myQuizzes = data?.items ?? [];
  const hasGrade = !!grade?.number;
  // Backend myAttempts qaytarmagan testlar uchungina alohida so'rov yuboriladi
  const missing = myQuizzes.filter((q) => !q.myAttempts);
  const fallbackQueries = useMyAttemptsMany(missing.map((q) => q._id));
  const fallbackById = new Map(missing.map((q, i) => [q._id, fallbackQueries[i]?.data]));
  const attemptsById = new Map(
    myQuizzes.map((q) => [q._id, attemptsSummary(q, fallbackById.get(q._id))])
  );
  const statusById = new Map(
    myQuizzes.map((q) => [q._id, getRowState(q, grade, attemptsById.get(q._id)).status.key])
  );
  const items = myQuizzes.filter((q) => matchesFilter(statusById.get(q._id)!, statusFilter));
  const filterOptions = (Object.keys(STATUS_FILTER_LABELS) as StatusFilter[]).map((value) => ({
    value,
    label: STATUS_FILTER_LABELS[value],
    count:
      value === 'all'
        ? undefined
        : myQuizzes.filter((q) => matchesFilter(statusById.get(q._id)!, value)).length,
  }));

  const gradeLabel = grade?.number ? `${grade.number}-"${grade.letter ?? ''}"` : null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title={isStudent ? 'Testlar' : 'Menga berilgan testlar'}
        description={
          !isStudent
            ? "Boshqa o'qituvchi yoki administrator sizga ishlash uchun bergan testlar"
            : gradeLabel
              ? `Faqat ${gradeLabel} sinfiga mo'ljallangan testlar ko'rsatiladi`
              : "Bilimingizni sinab ko'ring"
        }
        actions={
          myQuizzes.length > 0 ? (
            <FilterPills value={statusFilter} onChange={setStatusFilter} options={filterOptions} />
          ) : undefined
        }
      />

      {isLoading ? (
        <SkeletonList count={5} itemClassName="h-20 rounded-[18px]" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isStudent && myQuizzes.length === 0 && !hasGrade ? (
        <EmptyState
          icon={ClipboardList}
          title="Profilingizda sinf ko'rsatilmagan"
          description="Testlar sinfingiz bo'yicha ko'rsatiladi. Sinfingizni belgilash uchun o'qituvchi yoki administratorga murojaat qiling."
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={
            myQuizzes.length === 0 || statusFilter === 'all'
              ? isStudent
                ? 'Hozircha testlar mavjud emas'
                : 'Sizga hali test berilmagan'
              : EMPTY_FILTER_TITLES[statusFilter]
          }
        />
      ) : (
        <>
          {/* Desktop: jadval */}
          <div className="hidden overflow-hidden rounded-[20px] border border-border bg-card md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted/50 text-left text-[13px] text-muted-foreground">
                  <th className="px-5 py-3.5 font-semibold">Test</th>
                  <th className="px-3 py-3.5 font-semibold">{isStudent ? 'Turi' : 'Kimdan'}</th>
                  <th className="px-3 py-3.5 font-semibold">Savol · vaqt</th>
                  <th className="px-3 py-3.5 font-semibold">Urinish</th>
                  <th className="px-3 py-3.5 font-semibold">Holat</th>
                  <th className="px-5 py-3.5" />
                </tr>
              </thead>
              <tbody>
                {items.map((quiz) => {
                  const state = getRowState(quiz, grade, attemptsById.get(quiz._id));
                  const loaded = attemptsById.get(quiz._id) !== undefined;
                  return (
                    <tr
                      key={quiz._id}
                      className="relative border-t border-muted transition-colors hover:bg-muted/40"
                    >
                      <td className="px-5 py-3.5">
                        {/* after: butun qator bosiladi */}
                        <Link
                          href={`${listHref}/${quiz._id}`}
                          className="font-bold wrap-break-word after:absolute after:inset-0"
                        >
                          {quiz.title}
                        </Link>
                        {state.note && (
                          <div
                            className={cn('mt-0.5 text-[13px] font-semibold', state.note.className)}
                          >
                            {state.note.text}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5">{originLabel(quiz, audience)}</td>
                      <td className="px-3 py-3.5 text-muted-foreground">
                        {questionsAndTime(quiz, state.timeLimit) || '—'}
                      </td>
                      <td className="px-3 py-3.5 tabular-nums">
                        {loaded ? state.attemptsLabel : '…'}
                      </td>
                      <td className="px-3 py-3.5">
                        {loaded ? (
                          <StatusPill tone={state.status.tone}>{state.status.label}</StatusPill>
                        ) : (
                          <span className="inline-block h-6 w-20 animate-pulse rounded-full bg-muted" />
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="relative z-10 inline-flex">
                          <QuizAction
                            quiz={quiz}
                            state={state}
                            listHref={listHref}
                            onStart={(q, s) => setToStart({ quiz: q, state: s })}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobil: kartochkalar */}
          <div className="flex flex-col gap-3 md:hidden">
            {items.map((quiz) => {
              const state = getRowState(quiz, grade, attemptsById.get(quiz._id));
              const loaded = attemptsById.get(quiz._id) !== undefined;
              return (
                <div
                  key={quiz._id}
                  className="relative flex flex-col gap-2 rounded-[18px] border border-border bg-card px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`${listHref}/${quiz._id}`}
                      className="min-w-0 text-[15px] font-bold wrap-break-word after:absolute after:inset-0"
                    >
                      {quiz.title}
                    </Link>
                    {loaded && (
                      <StatusPill tone={state.status.tone}>{state.status.label}</StatusPill>
                    )}
                  </div>
                  <span className="text-[13px] text-muted-foreground">
                    {[originLabel(quiz, audience), questionsAndTime(quiz, state.timeLimit)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        'min-w-0 text-[13px] font-semibold',
                        state.note?.className ?? 'text-muted-foreground'
                      )}
                    >
                      {state.note && <span className="block">{state.note.text}</span>}
                      {state.remainingLabel && (
                        <span className="block font-medium text-muted-foreground">
                          {state.remainingLabel}
                        </span>
                      )}
                    </span>
                    <div className="relative z-10 shrink-0">
                      <QuizAction
                        quiz={quiz}
                        state={state}
                        listHref={listHref}
                        onStart={(q, s) => setToStart({ quiz: q, state: s })}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {toStart && (
        <StartQuizDialog
          open
          onOpenChange={(open) => !open && !startAttempt.isPending && setToStart(null)}
          title={toStart.quiz.title}
          questionCount={studentQuestionCount(toStart.quiz)}
          timeLimit={toStart.state.timeLimit}
          attemptsLeft={toStart.state.remaining}
          maxAttempts={toStart.state.max}
          previousScore={toStart.state.best}
          pending={startAttempt.isPending}
          antiCheat={getAntiCheat(toStart.quiz)}
          onConfirm={confirmStart}
        />
      )}
    </div>
  );
}
