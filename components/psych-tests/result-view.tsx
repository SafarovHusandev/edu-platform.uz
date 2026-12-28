'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText, ImageDown, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { usePsychBase } from '@/components/psych-tests/use-psych-base';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { usePsychResult, useStudentPsychTests, type PsychResult } from '@/hooks/use-psych-tests';
import { formatDate } from '@/lib/format';
import { downloadPsychResult, topTypes } from '@/lib/psych-result-export';
import { psychGradeLabel } from '@/lib/psych-schedule';
import { cn } from '@/lib/utils';

type RankedType = PsychResult['ranked'][number];

function Professions({ type, className }: { type: RankedType; className: string }) {
  if (!type.professions?.length) return null;
  return (
    <div>
      <p className="text-sm opacity-80">Tavsiya etilgan kasblar</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {type.professions.map((profession, i) => (
          <li
            key={i}
            className={cn('rounded-full px-3 py-1 text-sm font-semibold wrap-anywhere', className)}
          >
            {profession}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Har bir ball — shu tip foydasiga tanlangan bitta javob. Chiziqlar eng yuqori ballga nisbatan
function ScoreBars({ ranked }: { ranked: RankedType[] }) {
  const max = Math.max(1, ...ranked.map((type) => type.score));
  return (
    <ul className="flex flex-col gap-4">
      {ranked.map((type) => (
        <li key={type.code}>
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="min-w-0 font-medium wrap-anywhere">{type.name}</span>
            <span className="shrink-0 font-bold tabular-nums">{type.score} ball</span>
          </div>
          {type.score > 0 && (
            <div
              aria-hidden
              className="mt-1.5 h-2.5 rounded-r bg-primary"
              style={{ width: `${(type.score / max) * 100}%` }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

// forManager — psixolog yoki admin o'quvchining natijasini ko'ryapti
export function PsychResultView({
  testId,
  resultId,
  forManager = false,
}: {
  testId: string;
  resultId: string;
  forManager?: boolean;
}) {
  const { base } = usePsychBase();
  const { data: result, isLoading, isError, refetch } = usePsychResult(testId, resultId);
  // Test yopilgan yoki urinish qolmagan bo'lsa "Qayta topshirish" chiqmaydi
  const { data: studentTests } = useStudentPsychTests({ enabled: !forManager });
  const current = studentTests?.find((test) => test._id === testId);
  const canRetake =
    !!current && (current.status ?? 'open') === 'open' && current.attemptsLeft !== 0;
  const [downloading, setDownloading] = useState(false);

  if (isLoading) return <Skeleton className="mx-auto h-96 w-full max-w-6xl rounded-[20px]" />;
  if (isError || !result) return <ErrorState onRetry={() => refetch()} />;

  const studentName =
    result.student && typeof result.student === 'object' ? result.student.name : '';

  const [best, ...others] = topTypes(result);
  const total = result.ranked.reduce((sum, type) => sum + type.score, 0);
  const tied = result.ranked.filter((type) => type !== best && type.score === best?.score);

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        className="mb-0"
        title={forManager ? studentName || "O'chirilgan foydalanuvchi" : 'Test natijasi'}
        description={[
          forManager && result.grade?.number && psychGradeLabel({ ...result.grade, number: result.grade.number }),
          result.testTitle,
          formatDate(result.createdAt),
        ]
          .filter(Boolean)
          .join(' · ')}
        backHref={forManager ? `${base}/${testId}/stats` : '/student/psych-tests'}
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

      {!!result.questionCount && !!result.answers && result.answers.length < result.questionCount && (
        <p className="rounded-xl bg-gold-soft px-4 py-3 text-gold-foreground">
          Ishlash vaqti tugagan: {result.questionCount} ta savoldan {result.answers.length} tasiga javob
          berilgan. Natija shu javoblar bo&apos;yicha.
        </p>
      )}

      {best && (
        <section className="flex flex-col gap-6 rounded-[20px] bg-primary p-6 text-primary-foreground sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <div className="flex min-w-0 flex-col gap-5">
            <div>
              <p className="font-semibold opacity-80">{forManager ? 'Eng mos tip' : 'Sizga eng mos tip'}</p>
              <h2 className="mt-1.5 font-heading text-2xl font-bold wrap-anywhere sm:text-3xl">
                {best.name}
              </h2>
              {best.description && <p className="mt-2 text-lg">{best.description}</p>}
              {tied.length > 0 && (
                <p className="mt-2">Shuncha ball olgan: {tied.map((type) => type.name).join(', ')}</p>
              )}
            </div>
            <Professions type={best} className="bg-primary-foreground/15" />
          </div>
          <div className="shrink-0 lg:text-right">
            <p className="font-heading text-5xl font-bold">{best.score}</p>
            <p className="mt-1.5 opacity-80">ball, jami {total} balldan</p>
          </div>
        </section>
      )}

      <div className={cn('grid gap-5', others.length > 0 && 'lg:grid-cols-2')}>
        {others.length > 0 && (
          <SectionCard title={forManager ? 'Keyingi mos tiplar' : 'Yana sizga mos'}>
            <ol start={2} className="flex flex-col gap-6">
              {others.map((type, i) => (
                <li key={type.code} className="flex gap-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold text-primary">
                    {i + 2}
                  </span>
                  <div className="flex min-w-0 flex-col gap-3">
                    <div>
                      <h3 className="text-lg font-bold wrap-anywhere">{type.name}</h3>
                      {type.description && <p className="mt-0.5">{type.description}</p>}
                    </div>
                    <Professions type={type} className="bg-muted" />
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>
        )}
        <SectionCard title="Barcha tiplar bo'yicha ball">
          <ScoreBars ranked={result.ranked} />
        </SectionCard>
      </div>

      {canRetake && (
        <Button
          variant="outline"
          className="self-start"
          render={<Link href={`/student/psych-tests/${testId}`} />}
        >
          <RotateCw className="size-4" /> Qayta topshirish
        </Button>
      )}
    </div>
  );
}
