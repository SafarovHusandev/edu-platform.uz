'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarClock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useStudentPsychTest, useSubmitPsychTest } from '@/hooks/use-psych-tests';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

type Choice = 'A' | 'B';

export function TakePsychTest({ id }: { id: string }) {
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = useStudentPsychTest(id);
  const submit = useSubmitPsychTest(id);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Choice>>({});

  if (isLoading) return <Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-[20px]" />;
  // Sinf yoki vaqt to'g'ri kelmasa sababini backend aytadi
  if (error instanceof ApiError && (error.status === 400 || error.status === 403)) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title="Psixologik test" backHref="/student/psych-tests" />
        <EmptyState icon={CalendarClock} title={error.message} />
      </div>
    );
  }
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const { test, questions } = data;
  const question = questions[index];
  if (!question) return <ErrorState title="Testda hali savol yo'q" />;

  const isLast = index === questions.length - 1;
  const answered = questions.filter((q) => answers[q._id]).length;
  const busy = submit.isPending || submit.isSuccess;

  function choose(choice: Choice) {
    setAnswers((prev) => ({ ...prev, [question._id]: choice }));
    if (!isLast) setIndex(index + 1);
  }

  function finish() {
    submit.mutate(
      questions.map((q) => ({ question: q._id, choice: answers[q._id] })),
      {
        onSuccess: (result) =>
          router.replace(`/student/psych-tests/${id}/results/${result._id}`),
        onError: (error) => {
          // Test ishlanayotganda savollari o'zgargan: yangi savollar bilan boshidan
          if (error instanceof ApiError && error.code === 'PSYCH_TEST_CHANGED') {
            setAnswers({});
            setIndex(0);
            refetch();
          }
        },
      }
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title={test.title}
        description={test.description}
        backHref="/student/psych-tests"
      />
      <div className="mb-5 flex items-center gap-4">
        <Progress
          className="flex-1"
          value={(answered / questions.length) * 100}
          aria-label="Javob berilgan savollar"
        />
        <span className="font-bold tabular-nums">
          {index + 1}/{questions.length}
        </span>
      </div>

      <div className="rounded-[20px] border border-border bg-card p-5 sm:p-7">
        <h2 className="mb-5 text-center text-lg font-bold">
          Qaysi biri sizga ko&apos;proq yoqadi?
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['A', 'B'] as const).map((choice) => {
            const selected = answers[question._id] === choice;
            return (
              <button
                key={`${question._id}-${choice}`}
                type="button"
                aria-pressed={selected}
                disabled={busy}
                onClick={() => choose(choice)}
                className={cn(
                  'flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 p-5 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  selected
                    ? 'border-primary bg-primary-soft'
                    : 'border-border hover:border-primary/50'
                )}
              >
                <span
                  className={cn(
                    'flex size-9 items-center justify-center rounded-full font-bold',
                    selected ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  )}
                >
                  {choice}
                </span>
                <span className="text-lg font-semibold wrap-anywhere">
                  {choice === 'A' ? question.optionA.label : question.optionB.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex justify-between gap-3">
        <Button
          size="lg"
          variant="outline"
          disabled={index === 0 || busy}
          onClick={() => setIndex(index - 1)}
        >
          <ArrowLeft className="size-4" /> Orqaga
        </Button>
        {isLast ? (
          <Button size="lg" disabled={answered < questions.length || busy} onClick={finish}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            Natijani ko&apos;rish
          </Button>
        ) : (
          <Button
            size="lg"
            variant="outline"
            disabled={!answers[question._id] || busy}
            onClick={() => setIndex(index + 1)}
          >
            Keyingi <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
