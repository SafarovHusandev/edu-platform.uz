'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { FileDown, School } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DashboardGreeting,
  SectionCard,
  StatGrid,
  StatTile,
} from '@/components/dashboard/dashboard-ui';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import {
  ClassDownloadMenu,
  ReportDownloadDialog,
} from '@/components/director/report-download-dialog';
import {
  PeriodPills,
  ReportNote,
  ReportTable,
  percent,
} from '@/components/director/report-ui';
import { useReportOverview, useReportParams, type ReportClassRow } from '@/hooks/use-reports';
import { formatNumber } from '@/lib/format';

function DirectorOverview() {
  const { filters, update, periodQuery } = useReportParams();
  const { data, isLoading, isError, refetch } = useReportOverview(filters.days);
  const totals = data?.totals;
  const [downloadOpen, setDownloadOpen] = useState(false);

  const studentsLink = (row: ReportClassRow) => {
    const params = new URLSearchParams(periodQuery.replace(/^\?/, ''));
    if (row.grade) {
      params.set('gradeNumber', String(row.grade.number));
      if (row.grade.letter) params.set('gradeLetter', row.grade.letter);
    }
    const query = params.toString();
    return `/director/students${query ? `?${query}` : ''}`;
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <DashboardGreeting
        title="Umumiy hisobot"
        subtitle="O'quvchilar va o'qituvchilar natijalari, sinflar kesimida"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PeriodPills value={filters.days} onChange={(days) => update({ days })} />
            <Button variant="outline" onClick={() => setDownloadOpen(true)} disabled={!data}>
              <FileDown className="size-4" />
              Yuklab olish
            </Button>
          </div>
        }
      />

      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <>
          <StatGrid>
            <StatTile
              label="O'quvchilar"
              value={totals ? formatNumber(totals.students) : null}
              hint={totals && `${formatNumber(totals.activeStudents)} tasi faol`}
              href={`/director/students${periodQuery}`}
              loading={isLoading}
            />
            <StatTile
              label="O'qituvchilar"
              value={totals ? formatNumber(totals.teachers) : null}
              hint={totals && `${formatNumber(totals.activeTeachers)} tasi faol`}
              href={`/director/teachers${periodQuery}`}
              loading={isLoading}
            />
            <StatTile
              label="Topshirilgan testlar"
              value={totals ? formatNumber(totals.attempts) : null}
              loading={isLoading}
            />
            <StatTile
              label="O'rtacha ball"
              value={totals ? percent(totals.avgScore) : null}
              loading={isLoading}
            />
          </StatGrid>

          <SectionCard title="Sinflar bo'yicha" flush>
            {isLoading ? (
              <div className="m-5 h-48 animate-pulse rounded-xl bg-muted" />
            ) : !data || data.classes.length === 0 ? (
              <EmptyState icon={School} title="Hali o'quvchilar yo'q" />
            ) : (
              <ReportTable
                caption="Sinflar bo'yicha natijalar"
                rows={data.classes}
                rowKey={(r) => r.label}
                columns={[
                  {
                    key: 'label',
                    label: 'Sinf',
                    sticky: true,
                    render: (r) => (
                      <Link
                        href={studentsLink(r)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {r.label === '—' ? "Sinfi yo'q" : `${r.label} sinf`}
                      </Link>
                    ),
                  },
                  {
                    key: 'students',
                    label: "O'quvchilar",
                    align: 'right',
                    render: (r) => formatNumber(r.students),
                  },
                  {
                    key: 'active',
                    label: 'Faol',
                    align: 'right',
                    render: (r) => formatNumber(r.activeStudents),
                  },
                  {
                    key: 'attempts',
                    label: 'Testlar',
                    align: 'right',
                    render: (r) => formatNumber(r.attempts),
                  },
                  {
                    key: 'score',
                    label: "O'rtacha ball",
                    align: 'right',
                    render: (r) => percent(r.avgScore),
                  },
                  {
                    key: 'progress',
                    label: "Kurs o'zlashtirish",
                    align: 'right',
                    render: (r) => percent(r.avgProgress),
                  },
                  {
                    key: 'certificates',
                    label: 'Sertifikatlar',
                    align: 'right',
                    render: (r) => formatNumber(r.certificates),
                  },
                  {
                    key: 'download',
                    label: 'Yuklab olish',
                    hideLabel: true,
                    align: 'right',
                    render: (r) =>
                      r.grade ? (
                        <ClassDownloadMenu grade={r.grade} label={r.label} days={filters.days} />
                      ) : null,
                  },
                ]}
              />
            )}
          </SectionCard>

          <ReportNote>
            Testlar, o&apos;rtacha ball va faollik tanlangan davr uchun hisoblanadi. Faol —
            shu davrda saytga kamida bir marta kirgan. Kurs o&apos;zlashtirish va sertifikatlar —
            hozirgi holat. Sinf nomini bossangiz, o&apos;sha sinf o&apos;quvchilari ochiladi; qator
            oxiridagi tugma shu sinf natijalari yoki test jurnalini PDF yoki Excel&apos;da yuklab beradi.
          </ReportNote>
        </>
      )}

      {data && (
        <ReportDownloadDialog
          key={filters.days}
          open={downloadOpen}
          onOpenChange={setDownloadOpen}
          classes={data.classes}
          days={filters.days}
        />
      )}
    </div>
  );
}

export default function DirectorPage() {
  return (
    <Suspense>
      <DirectorOverview />
    </Suspense>
  );
}
