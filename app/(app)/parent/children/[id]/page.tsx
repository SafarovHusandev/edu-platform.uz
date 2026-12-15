'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ClipboardList, Flame, Unlink, UserX } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SectionCard, StatGrid, StatTile, StatusPill } from '@/components/dashboard/dashboard-ui';
import { DiamondIcon } from '@/components/icons/diamond-icon';
import {
  ActivityBars,
  AttemptStatusPill,
  gradeText,
  scoreTone,
} from '@/components/parents/child-ui';
import { ChildCertificatesSection, ChildCoursesSection } from '@/components/parents/child-courses';
import { ChildDiamondsSection, ChildRewardsSection } from '@/components/parents/child-rewards';
import { useChildAttempts, useChildSummary, useUnlinkChild } from '@/hooks/use-parents';
import { ApiError } from '@/lib/api-client';
import { resolveAssetUrl } from '@/lib/config';
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelativeTime,
  initials,
} from '@/lib/format';
import type { ChildAttempt } from '@/types/parent';

const listCrumb = { label: 'Farzandlarim', href: '/parent' };

function AttemptRow({ attempt }: { attempt: ChildAttempt }) {
  const graded = attempt.status === 'reviewed' || attempt.status === 'expired';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
      <div className="min-w-0 flex-[1_1_240px]">
        <p className="font-semibold wrap-break-word">{attempt.quiz?.title ?? "O'chirilgan test"}</p>
        <p className="text-sm text-muted-foreground">
          {[
            attempt.quiz?.teacher?.name,
            attempt.submittedAt ? formatDateTime(attempt.submittedAt) : null,
            attempt.attemptNumber > 1 ? `${attempt.attemptNumber}-urinish` : null,
            formatDuration(attempt.durationSeconds),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {(attempt.violationsCount > 0 || attempt.autoSubmitReason === 'violations') && (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-gold-foreground">
            <AlertTriangle className="size-3.5" />
            {attempt.autoSubmitReason === 'violations'
              ? 'Test oynasidan ko\'p chiqqani uchun avtomatik yakunlangan'
              : `Test vaqtida ${attempt.violationsCount} marta boshqa oynaga o'tgan`}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {graded && (
          <span className="text-right text-sm tabular-nums">
            <StatusPill tone={scoreTone(attempt.scorePercent, attempt.quiz?.passingScore)} className="text-sm">
              {attempt.scorePercent}%
            </StatusPill>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {attempt.earnedPoints}/{attempt.totalPoints} ball
            </span>
          </span>
        )}
        <AttemptStatusPill attempt={attempt} />
      </div>
    </li>
  );
}

function AllAttempts({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useChildAttempts(studentId, page);

  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (isLoading || !data) {
    return <div className="m-5 h-40 animate-pulse rounded-xl bg-muted" />;
  }
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Hali test topshirilmagan"
        className="m-5 py-10"
      />
    );
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {data.items.map((attempt) => (
          <AttemptRow key={attempt._id} attempt={attempt} />
        ))}
      </ul>
      <PaginationBar
        className="mt-0 border-t border-border px-5 py-3"
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        itemLabel="natija"
        onPageChange={setPage}
      />
    </>
  );
}

export default function ParentChildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = useChildSummary(id);
  const unlink = useUnlinkChild();

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <div className="h-28 animate-pulse rounded-[20px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[20px] bg-muted" />
        <div className="h-72 animate-pulse rounded-[20px] bg-muted" />
      </div>
    );
  }

  if (isError || !data) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader title="Farzand" breadcrumbs={[listCrumb, { label: 'Hisobot' }]} />
        {notFound ? (
          <EmptyState
            icon={UserX}
            title="Farzand topilmadi"
            description="U sizning hisobingizga ulanmagan bo'lishi mumkin"
          />
        ) : (
          <ErrorState onRetry={() => refetch()} />
        )}
      </div>
    );
  }

  const { child, stats, quizStats, activity } = data;
  const grade = gradeText(child.grade);
  const weekAttempts = activity.slice(-7).reduce((sum, d) => sum + d.attempts, 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title={child.name}
        breadcrumbs={[listCrumb, { label: child.name }]}
        className="mb-0"
      />

      <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-border bg-card p-5">
        <Avatar className="size-16">
          <AvatarImage src={resolveAssetUrl(child.avatar)} alt={child.name} />
          <AvatarFallback className="bg-primary font-heading text-xl font-bold text-primary-foreground">
            {initials(child.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold wrap-break-word">{child.name}</p>
          <p className="text-muted-foreground">
            {[
              grade,
              child.lastLogin
                ? `oxirgi faollik: ${formatRelativeTime(child.lastLogin)}`
                : 'hali tizimga kirmagan',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(child.streakCount ?? 0) > 0 && (
            <StatusPill tone="warning" className="text-sm">
              <Flame className="size-4" /> {child.streakCount} kunlik seriya
            </StatusPill>
          )}
          <AlertDialog>
            <AlertDialogTrigger
              render={<Button variant="ghost" size="sm" className="text-muted-foreground" />}
            >
              <Unlink className="size-4" /> Uzish
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{child.name}ni hisobingizdan uzasizmi?</AlertDialogTitle>
                <AlertDialogDescription>
                  Uning natijalarini boshqa ko&apos;ra olmaysiz. Qayta ulash uchun farzandingizdan
                  yangi kod olishingiz kerak bo&apos;ladi.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => unlink.mutate(child._id, { onSuccess: () => router.push('/parent') })}
                >
                  Uzish
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>

      <StatGrid>
        <StatTile
          tone="primary"
          label="O'rtacha ball"
          value={quizStats.averageScore != null ? `${quizStats.averageScore}%` : '—'}
        />
        <StatTile
          label="O'tilgan testlar"
          value={
            quizStats.gradedCount > 0 ? `${quizStats.passedCount}/${quizStats.gradedCount}` : '—'
          }
        />
        <StatTile
          label="Tekshirilmoqda"
          value={formatNumber(quizStats.pendingReviewCount)}
        />
        <StatTile label="Reytingdagi o'rin" value={stats.rank ?? '—'} />
        <StatTile
          label="Olmoslar"
          value={formatNumber(child.diamonds ?? 0)}
          icon={<DiamondIcon className="size-6" />}
        />
        <StatTile label="Tugatilgan darslar" value={formatNumber(stats.completedLessons)} />
        <StatTile label="Sertifikatlar" value={formatNumber(stats.certificatesCount)} />
        <StatTile
          tone={stats.activeQuizzesCount > 0 ? 'attention' : 'default'}
          label="Hozir ochiq testlar"
          value={formatNumber(stats.activeQuizzesCount)}
        />
      </StatGrid>

      <SectionCard
        title="Oxirgi 14 kun"
        action={
          <span className="text-sm text-muted-foreground">
            Shu hafta: <span className="font-semibold text-foreground">{weekAttempts} ta test</span>
          </span>
        }
      >
        <ActivityBars days={activity} />
      </SectionCard>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <ChildCoursesSection studentId={child._id} />
        <ChildCertificatesSection studentId={child._id} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <ChildRewardsSection studentId={child._id} />
        <ChildDiamondsSection studentId={child._id} />
      </div>

      <SectionCard title="Test natijalari" flush>
        <AllAttempts studentId={child._id} />
      </SectionCard>
    </div>
  );
}
