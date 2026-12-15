'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Award, BookOpen, ShieldCheck } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SectionCard, StatusPill } from '@/components/dashboard/dashboard-ui';
import { DownloadCertificateButton } from '@/components/certificates/download-certificate-button';
import { useChildCertificates, useChildCourses } from '@/hooks/use-parents';
import { resolveAssetUrl } from '@/lib/config';
import { formatDate, formatRelativeTime } from '@/lib/format';
import type { ChildCourse } from '@/types/parent';

function ListSkeleton() {
  return <div className="m-5 h-40 animate-pulse rounded-xl bg-muted" />;
}

function CourseRow({ item }: { item: ChildCourse }) {
  const done = item.status === 'completed' || item.progress >= 100;
  const thumb = item.course?.thumbnail ? resolveAssetUrl(item.course.thumbnail) : null;
  const progress = Math.max(0, Math.min(100, Math.round(item.progress)));

  return (
    <li className="flex items-center gap-3 px-5 py-3.5">
      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="size-full object-cover" />
        ) : (
          <BookOpen className="size-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold wrap-break-word">
            {item.course?.title ?? (
              <span className="text-muted-foreground">O&apos;chirilgan kurs</span>
            )}
          </p>
          {done ? (
            <StatusPill tone="success" className="shrink-0">
              Tugatdi
            </StatusPill>
          ) : (
            <span className="shrink-0 text-sm font-bold tabular-nums text-primary">{progress}%</span>
          )}
        </div>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={done ? 'h-full rounded-full bg-success' : 'h-full rounded-full bg-primary'}
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {[
            item.totalLessons > 0
              ? `${item.completedLessonsCount}/${item.totalLessons} dars`
              : `${item.completedLessonsCount} dars`,
            item.lastLessonAt
              ? `oxirgi dars: ${formatRelativeTime(item.lastLessonAt)}`
              : 'hali dars tugatmagan',
          ].join(' · ')}
        </p>
      </div>
    </li>
  );
}

export function ChildCoursesSection({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useChildCourses(studentId, page);

  return (
    <SectionCard title="Kurslar" flush>
      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <ListSkeleton />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Hali kursga yozilmagan"
          description="Kutubxonadagi kurslarga yozilsa, o'zlashtirishi shu yerda ko'rinadi"
          className="m-5 py-10"
        />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {data.items.map((item) => (
              <CourseRow key={item._id} item={item} />
            ))}
          </ul>
          <PaginationBar
            className="mt-0 border-t border-border px-5 py-3"
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="kurs"
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
}

export function ChildCertificatesSection({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useChildCertificates(studentId, page);

  return (
    <SectionCard title="Sertifikatlar" flush>
      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <ListSkeleton />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Hali sertifikat yo'q"
          description="Kursni to'liq tugatganda sertifikat beriladi"
          className="m-5 py-10"
        />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {data.items.map((c) => (
              <li key={c._id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-foreground">
                  <Award className="size-6" />
                </span>
                <div className="min-w-0 flex-[1_1_160px]">
                  <p className="font-semibold wrap-break-word">
                    {c.course?.title ?? (
                      <span className="text-muted-foreground">O&apos;chirilgan kurs</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(c.issuedAt)} ·{' '}
                    <Link
                      href={`/certificates/verify/${encodeURIComponent(c.certificateNumber)}`}
                      target="_blank"
                      className="inline-flex items-center gap-0.5 font-mono hover:text-primary hover:underline"
                    >
                      <ShieldCheck className="size-3" />
                      {c.certificateNumber}
                    </Link>
                  </p>
                </div>
                <DownloadCertificateButton
                  certificateId={c._id}
                  fileName={`${c.certificateNumber}.pdf`}
                  label="PDF"
                />
              </li>
            ))}
          </ul>
          <PaginationBar
            className="mt-0 border-t border-border px-5 py-3"
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="sertifikat"
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
}
