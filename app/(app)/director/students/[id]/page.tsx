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
  gradeText,
  lastLoginText,
  percent,
} from '@/components/director/report-ui';
import { useReportParams, useStudentReport } from '@/hooks/use-reports';
import { formatDate, formatNumber, formatTashkentDateTime } from '@/lib/format';

function StudentReportView({ id }: { id: string }) {
  const { filters, update, periodQuery } = useReportParams();
  const { data, isLoading, isError, refetch } = useStudentReport(id, filters.days);
  const s = data?.student;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        className="mb-0"
        title={s?.name ?? "O'quvchi hisoboti"}
        description={
          s
            ? `${gradeText(s.grade)} sinf · ${s.phone} · oxirgi kirish: ${lastLoginText(s.lastLogin)}`
            : undefined
        }
        backHref={`/director/students${periodQuery}`}
        actions={
          <PdfButton
            path={`/reports/students/${id}/export`}
            params={{ days: filters.days }}
            fallbackName="oquvchi-hisoboti.pdf"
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
              label="Topshirilgan testlar"
              value={s ? formatNumber(s.attempts) : null}
              hint={s && `${s.passed} tasidan o'tgan`}
              loading={isLoading}
            />
            <StatTile label="O'rtacha ball" value={s ? percent(s.avgScore) : null} loading={isLoading} />
            <StatTile
              label="Kurs o'zlashtirish"
              value={s ? percent(s.avgProgress) : null}
              hint={s && `${s.courses} kurs · ${s.completedCourses} tugatilgan`}
              loading={isLoading}
            />
            <StatTile
              label="Faol kunlar"
              value={s ? formatNumber(s.activeDays) : null}
              hint={s && `${formatNumber(s.diamonds)} olmos · ${s.certificates} sertifikat`}
              loading={isLoading}
            />
          </StatGrid>

          <SectionCard title="Kurslar" flush>
            {isLoading ? (
              <div className="m-5 h-24 animate-pulse rounded-xl bg-muted" />
            ) : !data || data.courses.length === 0 ? (
              <EmptyState icon={GraduationCap} title="Kurslarga yozilmagan" />
            ) : (
              <ReportTable
                caption="Kurslar"
                rows={data.courses}
                rowKey={(r) => r._id}
                columns={[
                  {
                    key: 'title',
                    label: 'Kurs',
                    sticky: true,
                    render: (r) => <span className="font-semibold">{r.course?.title ?? '—'}</span>,
                  },
                  { key: 'teacher', label: "O'qituvchi", render: (r) => r.course?.teacher ?? '—' },
                  {
                    key: 'progress',
                    label: "O'zlashtirish",
                    align: 'right',
                    render: (r) => percent(r.progress),
                  },
                  {
                    key: 'status',
                    label: 'Holat',
                    render: (r) =>
                      r.status === 'completed' ? (
                        <StatusPill tone="success">Tugatilgan</StatusPill>
                      ) : (
                        <StatusPill tone="neutral">O&apos;qimoqda</StatusPill>
                      ),
                  },
                  { key: 'date', label: 'Yozilgan', render: (r) => formatDate(r.enrolledAt) },
                ]}
              />
            )}
          </SectionCard>

          <SectionCard title="Test natijalari" flush>
            {isLoading ? (
              <div className="m-5 h-24 animate-pulse rounded-xl bg-muted" />
            ) : !data || data.attempts.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Bu davrda test topshirmagan" />
            ) : (
              <ReportTable
                caption="Test natijalari"
                rows={data.attempts}
                rowKey={(r) => r._id}
                columns={[
                  {
                    key: 'title',
                    label: 'Test',
                    sticky: true,
                    render: (r) => <span className="font-semibold">{r.quiz?.title ?? '—'}</span>,
                  },
                  { key: 'teacher', label: "O'qituvchi", render: (r) => r.quiz?.teacher ?? '—' },
                  {
                    key: 'score',
                    label: 'Ball',
                    align: 'right',
                    render: (r) => percent(r.scorePercent),
                  },
                  {
                    key: 'passed',
                    label: 'Natija',
                    render: (r) =>
                      r.passed ? (
                        <StatusPill tone="success">O&apos;tgan</StatusPill>
                      ) : (
                        <StatusPill tone="danger">O&apos;tmagan</StatusPill>
                      ),
                  },
                  {
                    key: 'attempt',
                    label: 'Urinish',
                    align: 'right',
                    render: (r) => r.attemptNumber,
                  },
                  {
                    key: 'date',
                    label: 'Sana',
                    render: (r) => (
                      <span className="whitespace-nowrap">{formatTashkentDateTime(r.submittedAt)}</span>
                    ),
                  },
                ]}
              />
            )}
          </SectionCard>

          <ReportNote>
            Testlar va faol kunlar tanlangan davr uchun (oxirgi 50 ta test ko&apos;rsatiladi). Kurslar —
            hozirgi holat.
          </ReportNote>
        </>
      )}
    </div>
  );
}

export default function DirectorStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <StudentReportView id={id} />
    </Suspense>
  );
}
