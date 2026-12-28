'use client';

import Link from 'next/link';
import { Brain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonCardGrid } from '@/components/ui/skeleton';
import { useStudentPsychTests } from '@/hooks/use-psych-tests';
import { formatDate, formatTashkentDateTime } from '@/lib/format';

export function StudentPsychTests() {
  const { data: tests, isLoading, isError, refetch } = useStudentPsychTests();

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Psixologik testlar"
        description="Qiziqishlaringizni bilib, o'zingizga mos kasblarni toping"
      />
      {isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : isError || !tests ? (
        <ErrorState onRetry={() => refetch()} />
      ) : tests.length === 0 ? (
        <EmptyState icon={Brain} title="Hozircha test yo'q" />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tests.map((test) => (
            <li
              key={test._id}
              className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5"
            >
              <div className="flex-1">
                <h2 className="text-lg font-bold">{test.title}</h2>
                {test.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{test.description}</p>
                )}
              </div>
              <p className="text-sm font-semibold">
                {test.questionCount} ta savol
                {test.lastResult && ` · ${formatDate(test.lastResult.createdAt)} da topshirilgan`}
              </p>
              {test.status === 'upcoming' && test.availableFrom ? (
                <p className="text-sm font-semibold text-gold-foreground">
                  Ochiladi: {formatTashkentDateTime(test.availableFrom)}
                </p>
              ) : test.status === 'closed' ? (
                <p className="text-sm text-muted-foreground">Test yopilgan</p>
              ) : (
                test.availableUntil && (
                  <p className="text-sm text-muted-foreground">
                    {formatTashkentDateTime(test.availableUntil)} gacha
                  </p>
                )
              )}
              <div className="flex flex-wrap gap-2">
                {test.lastResult && (
                  <Button
                    render={
                      <Link href={`/student/psych-tests/${test._id}/results/${test.lastResult._id}`} />
                    }
                  >
                    Natijam
                  </Button>
                )}
                {test.status === 'upcoming' ? (
                  <Button disabled>Boshlash</Button>
                ) : (
                  test.status !== 'closed' && (
                    <Button
                      variant={test.lastResult ? 'outline' : 'default'}
                      render={<Link href={`/student/psych-tests/${test._id}`} />}
                    >
                      {test.lastResult ? 'Qayta topshirish' : 'Boshlash'}
                    </Button>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
