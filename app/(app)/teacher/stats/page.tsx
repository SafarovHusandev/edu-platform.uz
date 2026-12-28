'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import { ErrorState } from '@/components/ui/error-state';
import { FilterPills } from '@/components/ui/filter-pills';
import { PageHeader } from '@/components/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  SectionCard,
  SectionLink,
  StatGrid,
  StatTile,
  StatusPill,
} from '@/components/dashboard/dashboard-ui';
import { isTeacherQuiz } from '@/lib/quiz-rules';
import { useAllMyQuizzes } from '@/hooks/use-quizzes';
import {
  useTeacherQuizTrends,
  useTeacherStats,
  type QuizTrendDays,
  type QuizTrends,
} from '@/hooks/use-stats';
import { formatNumber, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Quiz } from '@/types';

// O'tish darajasi shundan past bo'lgan test "natijasi past" hisoblanadi
const LOW_PASS_RATE = 50;
const GOOD_PASS_RATE = 70;
const PAGE_SIZE = 10;

type Period = '7' | '30' | '90' | 'all';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: '7', label: '7 kun' },
  { value: '30', label: '30 kun' },
  { value: '90', label: '90 kun' },
  { value: 'all', label: 'Butun davr' },
];

type QuizFilter = 'all' | 'low' | 'pending';
type QuizSort = 'priority' | 'newest' | 'worst' | 'best' | 'popular';

const SORT_OPTIONS: { value: QuizSort; label: string }[] = [
  { value: 'priority', label: 'Avval tekshiriladiganlar' },
  { value: 'newest', label: 'Avval yangilari' },
  { value: 'worst', label: 'Avval natijasi pastlari' },
  { value: 'best', label: 'Avval natijasi yuqorilari' },
  { value: 'popular', label: "Avval ko'p ishlanganlari" },
];

const EMPTY_TEXT: Record<QuizFilter, string> = {
  all: 'Test topilmadi',
  low: "Natijasi past test yo'q",
  pending: "Tekshirilishi kerak bo'lgan javob yo'q",
};

const attemptsOf = (quiz: Quiz) => quiz.stats?.attemptsCount ?? 0;
const passRateOf = (quiz: Quiz) => quiz.stats?.passRate ?? 0;
const pendingOf = (quiz: Quiz) => quiz.stats?.pendingReviews ?? 0;

function matchesFilter(quiz: Quiz, filter: QuizFilter) {
  if (filter === 'low') return passRateOf(quiz) < LOW_PASS_RATE;
  if (filter === 'pending') return pendingOf(quiz) > 0;
  return true;
}

// Backend ro'yxatni yangilaridan boshlab qaytaradi, shuning uchun 'newest' tartibni o'zgartirmaydi
function sortQuizzes(quizzes: Quiz[], sort: QuizSort) {
  if (sort === 'newest') return quizzes;
  return [...quizzes].sort((a, b) => {
    if (sort === 'popular') return attemptsOf(b) - attemptsOf(a);
    if (sort === 'priority') {
      return Number(pendingOf(b) > 0) - Number(pendingOf(a) > 0) || passRateOf(a) - passRateOf(b);
    }
    const diff = passRateOf(a) - passRateOf(b);
    return sort === 'worst' ? diff : -diff;
  });
}

function gradeNames(quiz: Quiz) {
  return quiz.targetGrades.map((tg) =>
    tg.letter ? `${tg.number}-${tg.letter}` : `${tg.number}-sinf`
  );
}

function gradesLabel(quiz: Quiz) {
  const grades = gradeNames(quiz);
  if (grades.length <= 3) return grades.join(', ');
  return `${grades.slice(0, 3).join(', ')} +${grades.length - 3}`;
}

// Test statistikasini tanlangan davrnikiga almashtiradi. Tekshirilmagan ishlar navbati
// davrga bog'liq emas — eski ish ham baholanishi kerak.
function withPeriodStats(quizzes: Quiz[], trends: QuizTrends): Quiz[] {
  const byQuiz = new Map(trends.quizzes.map((row) => [row.quiz, row]));
  return quizzes.flatMap((quiz) => {
    const row = byQuiz.get(quiz._id);
    if (!row || row.attempts === 0) return [];
    return [
      {
        ...quiz,
        stats: {
          attemptsCount: row.attempts,
          avgScorePercent: row.avgScore,
          passRate: row.passRate,
          pendingReviews: pendingOf(quiz),
        },
      },
    ];
  });
}

const percentText = (value: number | null | undefined) => (value == null ? '—' : `${value}%`);

function rangeLabel(trends?: QuizTrends) {
  const points = trends?.timeline;
  if (!points?.length) return '';
  const date = (iso: string) => iso.split('-').reverse().join('.');
  return date(points[0].from) + ' – ' + date(points[points.length - 1].to);
}

function comparison(
  current: number | null | undefined,
  previous: number | null | undefined,
  fallback: string
) {
  if (current == null || previous == null) return fallback;
  const change = current - previous;
  if (!change) return 'Oldingi davr bilan bir xil';
  return (change > 0 ? '+' : '−') + Math.abs(change) + ' foiz punkt';
}

export default function TeacherStatsPage() {
  const [period, setPeriod] = useState<Period>('30');
  const days = period === 'all' ? null : (Number(period) as QuizTrendDays);
  const statsQuery = useTeacherStats();
  const quizzesQuery = useAllMyQuizzes();
  const trendsQuery = useTeacherQuizTrends(days);
  const stats = statsQuery.data;
  const trends = days ? trendsQuery.data : undefined;
  const isLoading = statsQuery.isLoading;

  const quizzes = useMemo(() => {
    if (!quizzesQuery.data) return undefined;
    // Statistika faqat o'quvchilar bo'yicha (davr tanlansa backend shunday qaytaradi)
    if (!days)
      return quizzesQuery.data.filter((quiz) => attemptsOf(quiz) > 0 && !isTeacherQuiz(quiz));
    if (!trends) return undefined;
    return withPeriodStats(quizzesQuery.data, trends);
  }, [days, quizzesQuery.data, trends]);

  const pendingTotal = (quizzesQuery.data ?? []).reduce((sum, quiz) => sum + pendingOf(quiz), 0);
  const drafts = (stats?.courses.total ?? 0) - (stats?.courses.published ?? 0);

  // Kartalardagi natija: tanlangan davr yoki butun davr
  const resultsQuery = days ? trendsQuery : statsQuery;
  const resultsLoading = resultsQuery.isLoading;
  const allAttempts = stats?.quizzes.totalAttempts ?? 0;
  const result = days
    ? trends?.summary
    : {
        attempts: allAttempts,
        avgScore: allAttempts > 0 ? Math.round(stats?.quizzes.avgScore ?? 0) : null,
        passRate: allAttempts > 0 ? Math.round(stats?.quizzes.passRate ?? 0) : null,
      };

  const activeCount = quizzes?.length;
  const refreshing = quizzesQuery.isFetching || statsQuery.isFetching || trendsQuery.isFetching;
  function refresh() {
    void statsQuery.refetch();
    void quizzesQuery.refetch();
    if (days) void trendsQuery.refetch();
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Test statistikasi"
        description="O‘quvchilar natijalarini solishtiring va tekshirish kerak bo‘lgan ishlarni toping."
        actions={
          <Button variant="outline" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} /> Yangilash
          </Button>
        }
        className="mb-0"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterPills
          className="flex-wrap"
          value={period}
          onChange={setPeriod}
          options={PERIOD_OPTIONS}
        />
        {trends && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {rangeLabel(trends)} · Toshkent vaqti
          </span>
        )}
      </div>

      {resultsQuery.isError ? (
        <ErrorState onRetry={() => resultsQuery.refetch()} />
      ) : (
        <>
          <StatGrid className="sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              tone="primary"
              label="O‘tish darajasi"
              value={percentText(result?.passRate)}
              hint={comparison(
                result?.passRate,
                trends?.previous.passRate,
                'O‘tish baliga yetgan urinishlar'
              )}
              loading={resultsLoading}
            />
            <StatTile
              label="O‘rtacha ball"
              value={percentText(result?.avgScore)}
              hint={comparison(
                result?.avgScore,
                trends?.previous.avgScore,
                'Har bir urinish hisobga olinadi'
              )}
              loading={resultsLoading}
            />
            <StatTile
              label="Topshirilgan ishlar"
              value={formatNumber(result?.attempts ?? 0)}
              hint={
                trends
                  ? 'Oldingi davrda ' + formatNumber(trends.previous.attempts) + ' ta'
                  : 'Qayta urinishlar bilan'
              }
              loading={resultsLoading}
            />
            <StatTile
              label="Ishlangan testlar"
              value={activeCount == null ? '—' : formatNumber(activeCount)}
              hint="Kamida bir marta topshirilgan"
              loading={resultsLoading || quizzesQuery.isLoading}
            />
          </StatGrid>
          <div className="space-y-2 text-sm text-muted-foreground empty:hidden">
            {pendingTotal > 0 && (
              <Link
                href="/teacher/grading"
                className="flex items-center justify-between gap-3 rounded-xl bg-gold-soft p-4 text-gold-foreground hover:underline"
              >
                <span>
                  <strong>Tekshirish kerak · {pendingTotal} ta ish (butun davr)</strong>
                  <span className="mt-1 block">
                    Baholanmagan javoblar ham hisobga kiradi. Tekshiruvdan so‘ng natijalar
                    o‘zgarishi mumkin.
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" />
              </Link>
            )}
          </div>
        </>
      )}

      {/* Davr natijasi olinmasa ro'yxat ham yashiriladi — boshqa davr raqamlari chiqib qolmasin */}
      {!resultsQuery.isError && (
        <SectionCard
          flush
          title="Testlar bo'yicha natijalar"
          action={<SectionLink href="/teacher/quizzes">Testlarim</SectionLink>}
        >
          {quizzesQuery.isError ? (
            <div className="p-5">
              <ErrorState onRetry={() => quizzesQuery.refetch()} />
            </div>
          ) : !quizzes ? (
            <div className="space-y-3 p-5" role="status" aria-label="Natijalar yuklanmoqda">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : quizzesQuery.data?.length === 0 ? (
            <div className="flex flex-col items-start gap-3 p-5">
              <p className="text-muted-foreground">
                Hali test yaratmagansiz. O&apos;quvchilar test ishlagach, natijalar shu yerda
                chiqadi.
              </p>
              <Button render={<Link href="/teacher/quizzes/new" />}>
                <Plus className="size-4" /> Birinchi testni yaratish
              </Button>
            </div>
          ) : quizzes.length === 0 ? (
            <p role="status" className="p-5 text-muted-foreground">
              {days
                ? 'Bu davrda test topshirilmagan. Boshqa davrni tanlang.'
                : 'Hali hech kim test topshirmagan.'}
            </p>
          ) : (
            <QuizResults quizzes={quizzes} inPeriod={days !== null} isLoading={resultsLoading} />
          )}
        </SectionCard>
      )}

      {statsQuery.isError && days && <ErrorState onRetry={() => statsQuery.refetch()} />}
      {!statsQuery.isError && (
        <SectionCard
          title="Kurslar · butun davr"
          action={<SectionLink href="/teacher/courses">Kurslarim</SectionLink>}
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
            <CourseFact
              label="Nashr qilingan"
              value={formatNumber(stats?.courses.published ?? 0)}
              loading={isLoading}
            />
            {/* Qoralama, baho yoki daromad bo'lmasa ko'rsatilmaydi */}
            {drafts > 0 && <CourseFact label="Qoralama" value={formatNumber(drafts)} />}
            <CourseFact
              label="Kursga yozilgan o'quvchilar"
              value={formatNumber(stats?.students.total ?? 0)}
              loading={isLoading}
            />
            {stats && stats.rating.count > 0 && (
              <CourseFact
                label={`O'rtacha reyting (${formatNumber(stats.rating.count)} ta baho)`}
                value={`★ ${stats.rating.avg.toFixed(1)}`}
              />
            )}
            {stats && stats.revenue.total > 0 && (
              <CourseFact label="Jami daromad" value={formatMoney(stats.revenue.total)} />
            )}
          </dl>
        </SectionCard>
      )}
    </div>
  );
}

function CourseFact({
  label,
  value,
  loading,
}: {
  label: string;
  value: string;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-bold tabular-nums">
        {loading ? <span className="block h-8 w-16 animate-pulse rounded-lg bg-muted" /> : value}
      </dd>
    </div>
  );
}

function QuizResults({
  quizzes,
  inPeriod,
  isLoading,
}: {
  quizzes: Quiz[];
  // Statistika tanlangan davr bo'yicha (butun davr emas)
  inPeriod: boolean;
  isLoading: boolean;
}) {
  const [filter, setFilter] = useState<QuizFilter>('all');
  const [sort, setSort] = useState<QuizSort>('priority');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const onSearch = useCallback((value: string) => {
    setSearch(value);
    setVisible(PAGE_SIZE);
  }, []);

  const searched = useMemo(() => {
    const normalize = (text: string) => text.toLowerCase().replace(/[\s'’‘ʻʼ-]/g, '');
    const term = normalize(search);
    return quizzes.filter(
      (q) => !term || [q.title, ...gradeNames(q)].some((v) => normalize(v).includes(term))
    );
  }, [quizzes, search]);

  const filterOptions = useMemo(() => {
    const count = (value: QuizFilter) =>
      isLoading ? undefined : searched.filter((q) => matchesFilter(q, value)).length;
    return [
      { value: 'all' as const, label: 'Barchasi', count: searched.length },
      { value: 'low' as const, label: 'Natijasi past', count: count('low') },
      {
        value: 'pending' as const,
        label: 'Tekshirish kerak',
        count: count('pending'),
      },
    ];
  }, [searched, isLoading]);

  const rows = useMemo(
    () =>
      sortQuizzes(
        searched.filter((q) => matchesFilter(q, filter)),
        sort
      ),
    [searched, filter, sort]
  );

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-border p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <DebouncedSearch
            initial={search}
            onSearch={onSearch}
            placeholder="Test nomi yoki sinf, masalan 6-B"
            label="Test nomi yoki sinf bo‘yicha qidirish"
            className="flex-1"
            inputClassName="h-11 rounded-xl"
          />
          <Select
            value={sort}
            onValueChange={(v) => {
              setSort(v ?? 'priority');
              setVisible(PAGE_SIZE);
            }}
            items={SORT_OPTIONS}
          >
            <SelectTrigger
              aria-label="Saralash"
              className="w-full rounded-xl data-[size=default]:h-11 sm:w-60"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <FilterPills
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setVisible(PAGE_SIZE);
          }}
          options={filterOptions}
          className="flex-wrap"
        />
        {filter === 'pending' && inPeriod && (
          <p className="text-[13px] text-muted-foreground">
            Tekshirish navbati butun davrni qamrab oladi. Ballar faqat tanlangan davr uchun.
          </p>
        )}
        {filter === 'low' && (
          <p className="text-[13px] text-muted-foreground">
            O&apos;tish darajasi {LOW_PASS_RATE}% dan past testlar. Mavzuni takrorlash yoki
            savollarni qayta ko&apos;rib chiqish foydali bo&apos;lishi mumkin.
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 p-5" role="status">
          <span className="text-muted-foreground">
            {search ? 'Tanlangan filtr va qidiruvga mos test yo‘q' : EMPTY_TEXT[filter]}
          </span>
          <Button
            variant="outline"
            onClick={() => {
              onSearch('');
              setFilter('all');
            }}
          >
            Barcha testlarni ko‘rsatish
          </Button>
        </div>
      ) : (
        <ul>
          {rows.slice(0, visible).map((quiz) => (
            <QuizRow key={quiz._id} quiz={quiz} inPeriod={inPeriod} />
          ))}
        </ul>
      )}

      {!isLoading && rows.length > visible && (
        <div className="border-t border-border p-4 text-center">
          <Button variant="outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Yana ko&apos;rsatish ({rows.length - visible})
          </Button>
        </div>
      )}
    </>
  );
}

function QuizRow({ quiz, inPeriod }: { quiz: Quiz; inPeriod: boolean }) {
  const attempts = attemptsOf(quiz);
  const passRate = passRateOf(quiz);
  const pending = pendingOf(quiz);
  const details = [
    gradesLabel(quiz),
    `${formatNumber(attempts)} ta urinish`,
    `o'rtacha ball ${Math.round(quiz.stats?.avgScorePercent ?? 0)}%`,
  ].filter(Boolean);

  return (
    <li className="border-t border-muted first:border-t-0">
      <Link
        href={`/teacher/quizzes/${quiz._id}/results`}
        className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 font-semibold break-words">{quiz.title}</span>
              {passRate < LOW_PASS_RATE && <StatusPill tone="danger">Natijasi past</StatusPill>}
              {!quiz.isActive && <StatusPill tone="neutral">Qoralama</StatusPill>}
              {pending > 0 && (
                <StatusPill tone="warning">
                  {pending} ta tekshirilmagan{inPeriod && ' · jami'}
                </StatusPill>
              )}
            </span>
            {details.length > 0 && (
              <span className="mt-0.5 block text-[13px] text-muted-foreground">
                {details.join(' · ')}
              </span>
            )}
          </span>

          <span className="block shrink-0 sm:w-48 lg:w-56">
            <span className="mb-1.5 flex justify-between text-[13px]">
              <span className="text-muted-foreground">O&apos;tish darajasi</span>
              <span className="font-semibold tabular-nums">{passRate}%</span>
            </span>
            <span className="block h-2 overflow-hidden rounded-full bg-muted">
              <span
                className={cn(
                  'block h-full rounded-full',
                  passRate < LOW_PASS_RATE
                    ? 'bg-destructive'
                    : passRate < GOOD_PASS_RATE
                      ? 'bg-gold'
                      : 'bg-success'
                )}
                style={{ width: `${passRate}%` }}
              />
            </span>
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}
