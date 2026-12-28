'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText, ImageDown, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { TypeBarChart } from '@/components/psych-tests/type-bar-chart';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { usePsychResult } from '@/hooks/use-psych-tests';
import { formatDate } from '@/lib/format';
import { downloadPsychResult, topTypes } from '@/lib/psych-result-export';

export function PsychResultView({ testId, resultId }: { testId: string; resultId: string }) {
  const { data: result, isLoading, isError, refetch } = usePsychResult(testId, resultId);
  const [downloading, setDownloading] = useState(false);

  if (isLoading) return <Skeleton className="mx-auto h-96 w-full max-w-4xl rounded-[20px]" />;
  if (isError || !result) return <ErrorState onRetry={() => refetch()} />;

  const studentName =
    result.student && typeof result.student === 'object' ? result.student.name : '';

  async function download(format: 'pdf' | 'png') {
    if (!result) return;
    setDownloading(true);
    try {
      await downloadPsychResult(result, studentName, format);
    } catch {
      toast.error("Natijani yuklab bo'lmadi");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <PageHeader
        className="mb-0"
        title="Test natijasi"
        description={`${result.testTitle} · ${formatDate(result.createdAt)}`}
        backHref="/student/psych-tests"
        actions={
          <>
            <Button variant="outline" disabled={downloading} onClick={() => download('pdf')}>
              <FileText className="size-4" /> PDF
            </Button>
            <Button variant="outline" disabled={downloading} onClick={() => download('png')}>
              <ImageDown className="size-4" /> Rasm
            </Button>
          </>
        }
      />

      <SectionCard title="Sizga eng mos tiplar">
        <ol className="flex flex-col gap-3">
          {topTypes(result).map((type, i) => (
            <li key={type.code} className="flex gap-3.5 rounded-2xl bg-muted/50 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                {i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold">
                  {type.name}{' '}
                  <span className="font-semibold text-muted-foreground">· {type.score} ball</span>
                </h3>
                {type.description && <p className="mt-1">{type.description}</p>}
                {!!type.professions?.length && (
                  <p className="mt-2 text-sm">
                    <span className="text-muted-foreground">Tavsiya etilgan kasblar: </span>
                    <span className="font-semibold">{type.professions.join(', ')}</span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </SectionCard>

      <SectionCard title="Barcha tiplar bo'yicha ball">
        <TypeBarChart
          unit="ball"
          rows={result.ranked.map((t) => ({ code: t.code, name: t.name, value: t.score }))}
        />
      </SectionCard>

      <Button
        variant="outline"
        className="self-start"
        render={<Link href={`/student/psych-tests/${testId}`} />}
      >
        <RotateCw className="size-4" /> Qayta topshirish
      </Button>
    </div>
  );
}
