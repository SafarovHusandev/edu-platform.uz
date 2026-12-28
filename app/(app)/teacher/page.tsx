'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Share2, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ErrorState } from '@/components/ui/error-state';
import {
  DashboardGreeting,
  SectionCard,
  SectionLink,
  StatGrid,
  StatTile,
  StatusPill,
  type StatusPillTone,
} from '@/components/dashboard/dashboard-ui';
import {
  QuizScoreBars,
  QuizTrendChart,
  type QuizScoreRow,
} from '@/components/dashboard/teacher-quiz-charts';
import { FilterPills } from '@/components/ui/filter-pills';
import { useAuthStore } from '@/store/auth-store';
import {
  useTeacherQuizTrends,
  useTeacherStats,
  useTopTeachers,
  type QuizTrends,
} from '@/hooks/use-stats';
import { isTeacherQuiz, teachersCountLabel } from '@/lib/quiz-rules';
import { useAllMyQuizzes, usePendingReviews, useQuizShares } from '@/hooks/use-quizzes';
import { formatNumber, formatMoney, initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Attempt, Quiz, User } from '@/types';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Xayrli tong';
  if (hour < 18) return 'Xayrli kun';
  return 'Xayrli kech';
}

function quizStatus(quiz: Quiz): { label: string; tone: StatusPillTone } {
  if (!quiz.isActive) return { label: 'Qoralama', tone: 'neutral' };
  const now = Date.now();
  const starts = [quiz.availableFrom, ...quiz.targetGrades.map((tg) => tg.availableFrom)]
    .filter((v): v is string => !!v)
    .map((v) => new Date(v).getTime());
  if (starts.length > 0 && Math.min(...starts) > now)
    return { label: 'Rejalashtirilgan', tone: 'warning' };
  return { label: 'Faol', tone: 'success' };
}

function gradesLabel(quiz: Quiz) {
  if (isTeacherQuiz(quiz)) return teachersCountLabel(quiz);
  if (quiz.targetGrades.length === 0) return '—';
  return quiz.targetGrades
    .map((tg) => (tg.letter ? `${tg.number}-${tg.letter}` : `${tg.number}-sinf`))
    .join(', ');
}

type Period = '7' | '30' | '90';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: '7', label: '7 kun' },
  { value: '30', label: '30 kun' },
  { value: '90', label: '90 kun' },
];

const TOP_QUIZZES = 5;

// Davrda eng ko'p ishlangan testlar
function topQuizRows(trends: QuizTrends, quizzes: Quiz[]): QuizScoreRow[] {
  const byId = new Map(quizzes.map((quiz) => [quiz._id, quiz]));
  return [...trends.quizzes]
    .sort((a, b) => b.attempts - a.attempts)
    .flatMap((row) => {
      const quiz = byId.get(row.quiz);
      if (!quiz || row.avgScore == null) return [];
      return [
        {
          id: quiz._id,
          title: quiz.title,
          details: `${gradesLabel(quiz)} · ${formatNumber(row.attempts)} ta ish`,
          score: Math.round(row.avgScore),
        },
      ];
    })
    .slice(0, TOP_QUIZZES);
}

// Oldingi xuddi shuncha kun bilan farq
function Change({
  current,
  previous,
  unit = '',
}: {
  current?: number | null;
  previous?: number | null;
  unit?: string;
}) {
  if (current == null || previous == null) return "Solishtirib bo'lmaydi";
  const change = Math.round(current - previous);
  if (change === 0) return "O'zgarmagan";
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        'flex items-center gap-1 font-bold',
        change > 0 ? 'text-success' : 'text-destructive'
      )}
    >
      <Icon className="size-4" />
      {change > 0 ? '+' : '−'}
      {formatNumber(Math.abs(change))}
      {unit}
    </span>
  );
}

export default function TeacherDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const stats = useTeacherStats();
  const [period, setPeriod] = useState<Period>('30');
  const trendsQuery = useTeacherQuizTrends(Number(period) as 7 | 30 | 90, { keepPrevious: true });
  const quizzes = useAllMyQuizzes();
  const { data: topTeachers } = useTopTeachers(1, 1);
  const pending = usePendingReviews({ page: 1, limit: 4 });
  const { data: incomingShares } = useQuizShares('incoming', 'pending');

  const firstName = user?.name?.split(' ')[0] ?? '';
  const isPremium = user?.tarif === 'premium';
  const myRank = topTeachers?.me?.rank;
  const pendingReviews = pending.data?.items ?? [];
  const pendingTotal = pending.data?.total ?? 0;

  const s = stats.data;
  const trends = trendsQuery.data;
  const summary = trends?.summary;
  const quizRows = trends && quizzes.data ? topQuizRows(trends, quizzes.data) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 sm:gap-6">
      <DashboardGreeting
        title={`${greeting()}, ${firstName}`}
        subtitle={
          isPremium ? 'Tarif: Premium — testlarda kengaytirilgan urinish limiti' : 'Tarif: Standart'
        }
        actions={
          <>
            <Button
              variant="outline"
              size="lg"
              className="h-11 px-4 font-semibold"
              render={<Link href="/teacher/courses/new" />}
            >
              <Plus className="size-4" /> Kurs
            </Button>
            <Button
              size="lg"
              className="h-11 px-4 font-semibold"
              render={<Link href="/teacher/quizzes/new" />}
            >
              <Plus className="size-4" /> Yangi test
            </Button>
          </>
        }
      />

      {(incomingShares?.length ?? 0) > 0 && (
        <Link
          href="/teacher/quizzes"
          className="flex items-center gap-3 rounded-[18px] border border-primary/30 bg-primary-soft p-4 transition-colors hover:border-primary/50"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Share2 className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              Sizga {incomingShares!.length} ta test ulashildi
            </span>
            <span className="block text-sm text-muted-foreground">
              Qabul qilsangiz, nusxasi testlaringizga qo&apos;shiladi
            </span>
          </span>
          <span className="text-sm font-semibold text-primary">Ko&apos;rish →</span>
        </Link>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FilterPills value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        <p className="text-[13px] text-muted-foreground">
          O&apos;quvchilar natijalari, o&apos;zgarish oldingi {period} kunga nisbatan
        </p>
      </div>

      {trendsQuery.isError ? (
        <ErrorState onRetry={() => trendsQuery.refetch()} />
      ) : (
        <div
          aria-busy={trendsQuery.isPlaceholderData}
          className={cn(
            'flex flex-col gap-5 transition-opacity',
            trendsQuery.isPlaceholderData && 'opacity-60'
          )}
        >
          <StatGrid className="lg:grid-cols-4">
            <StatTile
              label="Topshirilgan ishlar"
              value={formatNumber(summary?.attempts ?? 0)}
              hint={<Change current={summary?.attempts} previous={trends?.previous.attempts} />}
              href="/teacher/stats"
              loading={!trends}
            />
            <StatTile
              label="O'rtacha ball"
              value={summary?.avgScore != null ? Math.round(summary.avgScore) : '—'}
              hint={<Change current={summary?.avgScore} previous={trends?.previous.avgScore} />}
              href="/teacher/stats"
              loading={!trends}
            />
            <StatTile
              label="O'tish darajasi"
              value={summary?.passRate != null ? `${Math.round(summary.passRate)}%` : '—'}
              hint={
                <Change
                  current={summary?.passRate}
                  previous={trends?.previous.passRate}
                  unit=" punkt"
                />
              }
              href="/teacher/stats"
              loading={!trends}
            />
            <StatTile
              label="Tekshirish kerak"
              value={formatNumber(pendingTotal)}
              hint={pendingTotal > 0 ? 'Baholanmagan javoblar' : 'Hammasi baholangan'}
              tone={pendingTotal > 0 ? 'attention' : 'default'}
              href="/teacher/grading"
              loading={pending.isLoading}
            />
          </StatGrid>

          <div className="grid gap-5 md:grid-cols-2">
            <QuizTrendChart metric="attempts" trends={trends} />
            <QuizTrendChart metric="avgScore" trends={trends} />
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {!trendsQuery.isError && !quizzes.isError && (
            <SectionCard
              title="Eng ko'p ishlangan testlar"
              action={<SectionLink href="/teacher/stats">Statistika</SectionLink>}
            >
              <p className="mb-2 text-[13px] text-muted-foreground">
                O&apos;rtacha ball (100 dan), so&apos;nggi {trends?.days ?? period} kun
              </p>
              {!quizRows ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
                  ))}
                </div>
              ) : quizRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Bu davrda test ishlanmagan. Boshqa davrni tanlab ko&apos;ring.
                </p>
              ) : (
                <QuizScoreBars rows={quizRows} />
              )}
            </SectionCard>
          )}

          <SectionCard
            flush
            title="Oxirgi testlarim"
            action={<SectionLink href="/teacher/quizzes">Barchasi</SectionLink>}
          >
            {quizzes.isError ? (
              <div className="p-5">
                <ErrorState onRetry={() => quizzes.refetch()} />
              </div>
            ) : quizzes.isLoading ? (
              <div className="space-y-2 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : (quizzes.data?.length ?? 0) === 0 ? (
              <div className="flex flex-col items-start gap-3 p-5">
                <p className="text-muted-foreground">Hali test yaratmagansiz.</p>
                <Button render={<Link href="/teacher/quizzes/new" />}>
                  <Plus className="size-4" /> Birinchi testni yaratish
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-[13px] text-muted-foreground">
                      <th className="px-5 py-3 font-semibold">Test</th>
                      <th className="px-3 py-3 font-semibold max-sm:hidden">Kimlarga</th>
                      <th className="px-3 py-3 font-semibold max-sm:hidden">Savollar</th>
                      <th className="px-3 py-3 font-semibold">Holat</th>
                      <th className="px-5 py-3 font-semibold">O&apos;rtacha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quizzes.data!.slice(0, 5).map((quiz) => {
                      const status = quizStatus(quiz);
                      return (
                        <tr
                          key={quiz._id}
                          className="relative border-t border-muted transition-colors hover:bg-muted/40"
                        >
                          <td className="px-5 py-3.5 font-semibold">
                            <Link
                              href={`/teacher/quizzes/${quiz._id}`}
                              className="after:absolute after:inset-0"
                            >
                              {quiz.title}
                            </Link>
                            <span className="block text-[13px] font-normal text-muted-foreground sm:hidden">
                              {gradesLabel(quiz)}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 max-sm:hidden">{gradesLabel(quiz)}</td>
                          <td className="px-3 py-3.5 tabular-nums max-sm:hidden">
                            {quiz.questionsCount ?? quiz.questions?.length ?? '—'}
                          </td>
                          <td className="px-3 py-3.5">
                            <StatusPill tone={status.tone}>{status.label}</StatusPill>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums">
                            {quiz.stats?.avgScorePercent != null
                              ? Math.round(quiz.stats.avgScorePercent)
                              : '—'}
                            {quiz.stats?.pendingReviews ? (
                              <span className="ml-1.5 text-xs font-semibold text-gold-foreground">
                                +{quiz.stats.pendingReviews} kutmoqda
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {pendingReviews.length > 0 && (
            <SectionCard
              title="Tekshirish kerak"
              action={<StatusPill tone="danger">{pendingTotal}</StatusPill>}
              bodyClassName="flex flex-col gap-3"
            >
              {pendingReviews.map((attempt) => (
                <PendingReviewRow key={attempt._id} attempt={attempt} />
              ))}
              <Button
                size="lg"
                className="h-11 font-semibold"
                render={<Link href={`/teacher/grading?attempt=${pendingReviews[0]._id}`} />}
              >
                Baholashni boshlash
              </Button>
            </SectionCard>
          )}

          <SectionCard
            title="Kurslarim"
            action={<SectionLink href="/teacher/courses">Barchasi</SectionLink>}
          >
            {stats.isError ? (
              <ErrorState onRetry={() => stats.refetch()} />
            ) : !s ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
            ) : (
              <dl className="flex flex-col divide-y divide-muted text-sm">
                <CourseFact label="Jami kurslar" value={formatNumber(s.courses.total)} />
                <CourseFact label="Nashr qilingan" value={formatNumber(s.courses.published)} />
                <CourseFact label="Yozilgan o'quvchilar" value={formatNumber(s.students.total)} />
                {/* Baho yoki daromad hali bo'lmasa ko'rsatilmaydi */}
                {s.rating.count > 0 && (
                  <CourseFact
                    label={`Reyting (${formatNumber(s.rating.count)} ta baho)`}
                    value={`★ ${s.rating.avg.toFixed(1)}`}
                  />
                )}
                {s.revenue.total > 0 && (
                  <CourseFact label="Daromad" value={formatMoney(s.revenue.total)} />
                )}
              </dl>
            )}
          </SectionCard>

          <Link
            href="/leaderboard"
            className="flex flex-col gap-1.5 rounded-[20px] bg-primary p-5 text-primary-foreground transition-opacity hover:opacity-95"
          >
            <span className="text-[13px] text-primary-foreground/75">
              Eng faol o&apos;qituvchilar reytingi
            </span>
            <span className="font-heading text-2xl font-bold">
              {myRank ? `${myRank}-o'rin` : "Reytingni ko'rish"}
            </span>
            <span className="text-sm text-primary-foreground/80">
              Kurs, test, dars va kitoblar soniga qarab hisoblanadi
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function CourseFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function PendingReviewRow({ attempt }: { attempt: Attempt }) {
  const student = typeof attempt.student === 'object' ? (attempt.student as User) : null;
  const quiz = typeof attempt.quiz === 'object' ? attempt.quiz : null;
  return (
    <Link
      href={`/teacher/grading?attempt=${attempt._id}`}
      className="flex items-center gap-2.5 rounded-xl hover:bg-muted/60"
    >
      <Avatar>
        <AvatarFallback className="bg-primary-soft text-[13px] font-bold text-primary">
          {initials(student?.name)}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{student?.name ?? "O'quvchi"}</span>
        <span className="block truncate text-[13px] text-muted-foreground">
          {quiz?.title ?? 'Test'}
        </span>
      </span>
    </Link>
  );
}
