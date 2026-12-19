'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ClipboardList, SearchX, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ExportMenu,
  PeriodPills,
  ReportNote,
  ReportTable,
  gradeText,
  lastLoginText,
  percent,
} from '@/components/director/report-ui';
import { ClassJournalTable } from '@/components/director/class-journal-table';
import { useClassJournal, useReportParams, useStudentReports } from '@/hooks/use-reports';
import { GRADE_LETTERS, GRADE_NUMBERS } from '@/lib/class-roster';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const triggerClass = (active: boolean) =>
  cn('h-11 w-full rounded-xl sm:w-40', active && 'border-primary/50 text-primary');

type View = 'tests' | 'list';

const VIEWS: { value: View; label: string }[] = [
  { value: 'tests', label: 'Test natijalari' },
  { value: 'list', label: "Ro'yxat" },
];

function StudentsReport() {
  const { filters, update, periodQuery } = useReportParams();
  const searchParams = useSearchParams();
  // Sinf tanlanganda standart ko'rinish — test natijalari jadvali (o'quvchi × test)
  const view: View =
    filters.gradeNumber && searchParams.get('view') !== 'list' ? 'tests' : 'list';
  const { data, isLoading, isError, refetch } = useStudentReports(filters);
  const journal = useClassJournal(filters, view === 'tests');
  const hasFilters = !!(filters.search || filters.gradeNumber || filters.gradeLetter);

  const scope = filters.gradeNumber
    ? `${filters.gradeNumber}${filters.gradeLetter ? `-${filters.gradeLetter}` : ''} sinf`
    : 'Barcha sinflar';

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="O'quvchilar"
        description={`${scope} · test natijalari, kurslar va faollik`}
        backHref={`/director${periodQuery}`}
        actions={
          <>
            <ExportMenu
              path="/reports/students/export"
              params={{
                days: filters.days,
                search: filters.search,
                gradeNumber: filters.gradeNumber,
                gradeLetter: filters.gradeLetter,
              }}
              fallbackName="oquvchilar"
              label={filters.gradeNumber ? "Ro'yxat" : 'Yuklab olish'}
            />
            {/* Sinf tanlanganda: har bir o'quvchining har bir testdagi natijasi (test jurnali) */}
            {filters.gradeNumber && (
              <ExportMenu
                path="/reports/classes/journal/export"
                params={{
                  days: filters.days,
                  gradeNumber: filters.gradeNumber,
                  gradeLetter: filters.gradeLetter,
                }}
                fallbackName={`test-jurnali-${filters.gradeNumber}${filters.gradeLetter ?? ''}`}
                label="Test natijalari"
              />
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-3">
          <PeriodPills value={filters.days} onChange={(days) => update({ days })} />
          {filters.gradeNumber && (
            <div
              role="radiogroup"
              aria-label="Ko'rinish"
              className="inline-flex w-fit rounded-xl bg-muted p-1"
            >
              {VIEWS.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  role="radio"
                  aria-checked={view === v.value}
                  onClick={() => update({ view: v.value === 'tests' ? null : v.value })}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors',
                    view === v.value
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:ml-auto">
          <Select
            value={filters.gradeNumber ?? 'all'}
            onValueChange={(v) =>
              update({
                gradeNumber: v === 'all' || !v ? null : v,
                ...(v === 'all' ? { gradeLetter: null, view: null } : {}),
              })
            }
            items={[
              { value: 'all', label: 'Barcha sinflar' },
              ...GRADE_NUMBERS.map((n) => ({ value: String(n), label: `${n}-sinf` })),
            ]}
          >
            <SelectTrigger aria-label="Sinf" className={triggerClass(!!filters.gradeNumber)}>
              <SelectValue placeholder="Sinf" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barcha sinflar</SelectItem>
              {GRADE_NUMBERS.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}-sinf
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filters.gradeLetter ?? 'all'}
            onValueChange={(v) => update({ gradeLetter: v === 'all' || !v ? null : v })}
            items={[
              { value: 'all', label: 'Barcha harflar' },
              ...GRADE_LETTERS.map((l) => ({ value: l, label: `"${l}" sinf` })),
            ]}
          >
            <SelectTrigger aria-label="Sinf harfi" className={triggerClass(!!filters.gradeLetter)}>
              <SelectValue placeholder="Harf" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Barcha harflar</SelectItem>
              {GRADE_LETTERS.map((l) => (
                <SelectItem key={l} value={l}>
                  &quot;{l}&quot; sinf
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {view === 'list' && (
            <DebouncedSearch
              initial={filters.search ?? ''}
              onSearch={(search) => update({ search: search || null })}
              delay={400}
              placeholder="Ism yoki telefon..."
              label="O'quvchini qidirish"
              className="w-full sm:w-72"
              inputClassName="h-11 rounded-xl"
            />
          )}
        </div>
      </div>

      {view === 'tests' ? (
        journal.isError ? (
          <ErrorState onRetry={() => journal.refetch()} />
        ) : journal.isLoading || !journal.data ? (
          <div className="h-96 animate-pulse rounded-[20px] bg-muted" />
        ) : journal.data.students.length === 0 ? (
          <EmptyState icon={Users} title="Bu sinfda o'quvchilar yo'q" />
        ) : journal.data.quizzes.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Bu davrda test topshirilmagan"
            description="Davrni uzaytirib ko'ring."
          />
        ) : (
          <div className="overflow-hidden rounded-[20px] border border-border bg-card">
            <ClassJournalTable
              journal={journal.data}
              showGrade={!filters.gradeLetter}
              studentHref={(id) => `/director/students/${id}${periodQuery}`}
            />
          </div>
        )
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="h-96 animate-pulse rounded-[20px] bg-muted" />
      ) : !data || data.items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="Hech kim topilmadi"
            description="Boshqa sinfni tanlang yoki qidiruvni o'zgartiring."
            action={
              <Button
                variant="outline"
                onClick={() => update({ search: null, gradeNumber: null, gradeLetter: null })}
              >
                Filtrlarni tozalash
              </Button>
            }
          />
        ) : (
          <EmptyState icon={Users} title="Hali o'quvchilar yo'q" />
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-[20px] border border-border bg-card">
            <ReportTable
              caption="O'quvchilar hisoboti"
              rows={data.items}
              rowKey={(r) => r._id}
              columns={[
                {
                  key: 'name',
                  label: "O'quvchi",
                  sticky: true,
                  render: (r) => (
                    <Link
                      href={`/director/students/${r._id}${periodQuery}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {r.name}
                    </Link>
                  ),
                },
                { key: 'grade', label: 'Sinf', render: (r) => gradeText(r.grade) },
                { key: 'attempts', label: 'Testlar', align: 'right', render: (r) => r.attempts },
                {
                  key: 'score',
                  label: "O'rtacha ball",
                  align: 'right',
                  render: (r) => percent(r.avgScore),
                },
                { key: 'passed', label: "O'tgan", align: 'right', render: (r) => r.passed },
                { key: 'courses', label: 'Kurslar', align: 'right', render: (r) => r.courses },
                {
                  key: 'progress',
                  label: "O'zlashtirish",
                  align: 'right',
                  render: (r) => percent(r.avgProgress),
                },
                {
                  key: 'certificates',
                  label: 'Sertifikat',
                  align: 'right',
                  render: (r) => r.certificates,
                },
                {
                  key: 'active',
                  label: 'Faol kun',
                  align: 'right',
                  render: (r) => r.activeDays,
                },
                {
                  key: 'login',
                  label: 'Oxirgi kirish',
                  render: (r) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                      {lastLoginText(r.lastLogin)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
          <PaginationBar
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="o'quvchi"
            onPageChange={(page) => update({ page })}
          />
        </>
      )}

      <ReportNote>
        {view === 'tests' ? (
          <span className="mt-4 block">
            Katakda — o&apos;quvchining shu testdagi eng yaxshi natijasi (foiz), «—» — topshirmagan.
            Umumiy ball — topshirgan testlari o&apos;rtachasi. Davr: {formatNumber(filters.days)} kun
            {journal.data && journal.data.totalQuizzes > journal.data.quizzes.length
              ? `; jadvalda oxirgi ${journal.data.quizzes.length} ta test (jami ${journal.data.totalQuizzes} ta)`
              : ''}
            .
          </span>
        ) : (
          <span className="mt-4 block">
            Testlar, o&apos;rtacha ball va faol kunlar tanlangan davr uchun (
            {formatNumber(filters.days)}&nbsp;kun). Kurslar va o&apos;zlashtirish — hozirgi holat.
          </span>
        )}
      </ReportNote>
    </div>
  );
}

export default function DirectorStudentsPage() {
  return (
    <Suspense>
      <StudentsReport />
    </Suspense>
  );
}
