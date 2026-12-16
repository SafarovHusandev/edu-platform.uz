'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { SearchX, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import {
  PdfButton,
  PeriodPills,
  ReportNote,
  ReportTable,
  lastLoginText,
  percent,
} from '@/components/director/report-ui';
import { useReportParams, useTeacherReports } from '@/hooks/use-reports';

function TeachersReport() {
  const { filters, update, periodQuery } = useReportParams();
  const { data, isLoading, isError, refetch } = useTeacherReports(filters);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="O'qituvchilar"
        description="Yaratgan kontenti, o'quvchilari natijasi va faollik"
        backHref={`/director${periodQuery}`}
        actions={
          <PdfButton
            path="/reports/teachers/export"
            params={{ days: filters.days, search: filters.search }}
            fallbackName="oqituvchilar.pdf"
          />
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <PeriodPills value={filters.days} onChange={(days) => update({ days })} />
        <DebouncedSearch
          initial={filters.search ?? ''}
          onSearch={(search) => update({ search: search || null })}
          delay={400}
          placeholder="Ism yoki telefon..."
          label="O'qituvchini qidirish"
          className="w-full sm:ml-auto sm:w-80"
          inputClassName="h-11 rounded-xl"
        />
      </div>

      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="h-96 animate-pulse rounded-[20px] bg-muted" />
      ) : !data || data.items.length === 0 ? (
        filters.search ? (
          <EmptyState
            icon={SearchX}
            title="Hech kim topilmadi"
            action={
              <Button variant="outline" onClick={() => update({ search: null })}>
                Qidiruvni tozalash
              </Button>
            }
          />
        ) : (
          <EmptyState icon={Users} title="Hali o'qituvchilar yo'q" />
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-[20px] border border-border bg-card">
            <ReportTable
              caption="O'qituvchilar hisoboti"
              rows={data.items}
              rowKey={(r) => r._id}
              columns={[
                {
                  key: 'name',
                  label: "O'qituvchi",
                  sticky: true,
                  render: (r) => (
                    <Link
                      href={`/director/teachers/${r._id}${periodQuery}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {r.name}
                    </Link>
                  ),
                },
                { key: 'courses', label: 'Kurslar', align: 'right', render: (r) => r.courses },
                { key: 'lessons', label: 'Darslar', align: 'right', render: (r) => r.lessons },
                { key: 'quizzes', label: 'Testlar', align: 'right', render: (r) => r.quizzes },
                {
                  key: 'board',
                  label: 'Super-ustoz',
                  align: 'right',
                  render: (r) => r.liveQuizzes + r.boardLessons + r.zakovatSets,
                },
                {
                  key: 'courseStudents',
                  label: "Kurs o'quvchilari",
                  align: 'right',
                  render: (r) => r.courseStudents,
                },
                {
                  key: 'attempts',
                  label: 'Test urinishlari',
                  align: 'right',
                  render: (r) => r.quizAttempts,
                },
                {
                  key: 'score',
                  label: "O'rtacha ball",
                  align: 'right',
                  render: (r) => percent(r.avgQuizScore),
                },
                { key: 'active', label: 'Faol kun', align: 'right', render: (r) => r.activeDays },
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
            itemLabel="o'qituvchi"
            onPageChange={(page) => update({ page })}
          />
        </>
      )}

      <ReportNote>
        <span className="mt-4 block">
          Super-ustoz — yaratgan jonli viktorina, interaktiv dars va zakovat to&apos;plamlari.
          Test urinishlari va o&apos;rtacha ball — o&apos;qituvchi testlarini o&apos;quvchilar
          tanlangan davrda topshirgani bo&apos;yicha. Kontent soni — hozirgi holat.
        </span>
      </ReportNote>
    </div>
  );
}

export default function DirectorTeachersPage() {
  return (
    <Suspense>
      <TeachersReport />
    </Suspense>
  );
}
