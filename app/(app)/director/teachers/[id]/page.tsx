'use client';

import { Suspense, use } from 'react';
import { ClipboardList, GraduationCap } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SectionCard, StatGrid, StatTile, StatusPill } from '@/components/dashboard/dashboard-ui';
import {
  PdfButton,
  PeriodPills,
  ReportNote,
  ReportTable,
  lastLoginText,
  percent,
} from '@/components/director/report-ui';
import { useReportParams, useTeacherReport } from '@/hooks/use-reports';
import { formatNumber } from '@/lib/format';

function TeacherReportView({ id }: { id: string }) {
  const { filters, update, periodQuery } = useReportParams();
  const { data, isLoading, isError, refetch } = useTeacherReport(id, filters.days);
  const t = data?.teacher;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        className="mb-0"
        title={t?.name ?? "O'qituvchi hisoboti"}
        description={t ? `${t.phone} · oxirgi kirish: ${lastLoginText(t.lastLogin)}` : undefined}
        backHref={`/director/teachers${periodQuery}`}
        actions={
          <PdfButton
            path={`/reports/teachers/${id}/export`}
            params={{ days: filters.days }}
            fallbackName="oqituvchi-hisoboti.pdf"
          />
        }
      />
      <PeriodPills value={filters.days} onChange={(days) => update({ days })} />

      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <>
          <StatGrid>
            <StatTile
              label="Yaratgan kontenti"
              value={t ? formatNumber(t.courses + t.quizzes) : null}
              hint={t && `${t.courses} kurs · ${t.lessons} dars · ${t.quizzes} test`}
              loading={isLoading}
            />
            <StatTile
              label="Super-ustoz"
              value={t ? formatNumber(t.liveQuizzes + t.boardLessons + t.zakovatSets) : null}
              hint={t && `${formatNumber(t.toolUses)} marta ishlatilgan`}
              loading={isLoading}
            />
            <StatTile
              label="O'quvchilari o'rtacha bali"
              value={t ? percent(t.avgQuizScore) : null}
              hint={t && `${formatNumber(t.quizAttempts)} urinish · o'tish ${percent(t.passRate)}`}
              loading={isLoading}
            />
            <StatTile
              label="Faol kunlar"
              value={t ? formatNumber(t.activeDays) : null}
              hint={t && `Kurslarida ${formatNumber(t.courseStudents)} o'quvchi`}
              loading={isLoading}
            />
          </StatGrid>

          <SectionCard title="Kurslari" flush>
            {isLoading ? (
              <div className="m-5 h-24 animate-pulse rounded-xl bg-muted" />
            ) : !data || data.courses.length === 0 ? (
              <EmptyState icon={GraduationCap} title="Kurs yaratmagan" />
            ) : (
              <ReportTable
                caption="Kurslari"
                rows={data.courses}
                rowKey={(r) => r._id}
                columns={[
                  {
                    key: 'title',
                    label: 'Kurs',
                    sticky: true,
                    render: (r) => <span className="font-semibold">{r.title}</span>,
                  },
                  {
                    key: 'status',
                    label: 'Holat',
                    render: (r) =>
                      r.isPublished ? (
                        <StatusPill tone="success">Nashr qilingan</StatusPill>
                      ) : (
                        <StatusPill tone="neutral">Qoralama</StatusPill>
                      ),
                  },
                  { key: 'lessons', label: 'Darslar', align: 'right', render: (r) => r.lessons },
                  { key: 'students', label: "O'quvchilar", align: 'right', render: (r) => r.students },
                  { key: 'completed', label: 'Tugatgan', align: 'right', render: (r) => r.completed },
                  {
                    key: 'progress',
                    label: "O'rtacha o'zlashtirish",
                    align: 'right',
                    render: (r) => percent(r.avgProgress),
                  },
                ]}
              />
            )}
          </SectionCard>

          <SectionCard title="Testlari" flush>
            {isLoading ? (
              <div className="m-5 h-24 animate-pulse rounded-xl bg-muted" />
            ) : !data || data.quizzes.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Test yaratmagan" />
            ) : (
              <ReportTable
                caption="Testlari"
                rows={data.quizzes}
                rowKey={(r) => r._id}
                columns={[
                  {
                    key: 'title',
                    label: 'Test',
                    sticky: true,
                    render: (r) => <span className="font-semibold">{r.title}</span>,
                  },
                  {
                    key: 'grades',
                    label: 'Sinflar',
                    render: (r) => (r.targetGrades.length ? r.targetGrades.join(', ') : '—'),
                  },
                  { key: 'students', label: "O'quvchilar", align: 'right', render: (r) => r.students },
                  { key: 'attempts', label: 'Urinishlar', align: 'right', render: (r) => r.attempts },
                  {
                    key: 'score',
                    label: "O'rtacha ball",
                    align: 'right',
                    render: (r) => percent(r.avgScore),
                  },
                  {
                    key: 'pass',
                    label: "O'tganlar",
                    align: 'right',
                    render: (r) => percent(r.passRate),
                  },
                ]}
              />
            )}
          </SectionCard>

          <ReportNote>
            Test urinishlari, ball va faol kunlar tanlangan davr uchun. Kurslar, o&apos;quvchilar
            soni va o&apos;zlashtirish — hozirgi holat.
          </ReportNote>
        </>
      )}
    </div>
  );
}

export default function DirectorTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <TeacherReportView id={id} />
    </Suspense>
  );
}
