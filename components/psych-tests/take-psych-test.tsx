'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarClock, Clock, Loader2, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useStartPsychTest,
  useStudentPsychTest,
  useSubmitPsychTest,
  type StudentPsychQuestion,
  type StudentPsychTestInfo,
} from '@/hooks/use-psych-tests';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

type Choice = 'A' | 'B';
type Answers = Record<string, Choice>;

const LIST_HREF = '/student/psych-tests';

// Vaqti cheklangan testda sahifa yangilansa ham javoblar yo'qolmasin: taymer to'xtamaydi.
// Brauzer saqlashga ruxsat bermasa, test saqlashsiz ishlayveradi
const draftKey = (attemptId: string) => `psych-draft-${attemptId}`;
function readDraft(attemptId?: string): Answers {
  if (!attemptId) return {};
  try {
    return JSON.parse(localStorage.getItem(draftKey(attemptId)) ?? '{}');
  } catch {
    return {};
  }
}
function writeDraft(attemptId: string, answers: Answers | null) {
  try {
    if (answers) localStorage.setItem(draftKey(attemptId), JSON.stringify(answers));
    else localStorage.removeItem(draftKey(attemptId));
  } catch {}
}

export function TakePsychTest({ id }: { id: string }) {
  const { data, isLoading, isError, error, refetch } = useStudentPsychTest(id);
  const start = useStartPsychTest(id);

  if (isLoading) return <Skeleton className="mx-auto h-96 w-full max-w-6xl rounded-[20px]" />;
  // Sinf, vaqt yoki urinishlar to'g'ri kelmasa sababini backend aytadi
  if (error instanceof ApiError && (error.status === 400 || error.status === 403)) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader title="Psixologik test" backHref={LIST_HREF} />
        <EmptyState icon={CalendarClock} title={error.message} />
      </div>
    );
  }
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const { test } = data;
  if (test.timeLimit && !start.data) {
    return <StartCard test={test} pending={start.isPending} onStart={() => start.mutate()} />;
  }
  const questions = start.data?.questions ?? data.questions;
  if (questions.length === 0) return <ErrorState title="Testda hali savol yo'q" />;

  return (
    <Questions
      // Savollar o'zgarib qayta yuklansa, javoblar boshidan
      key={questions.map((q) => q._id).join()}
      id={id}
      test={test}
      questions={questions}
      attemptId={start.data?.attemptId}
      endsAt={start.data?.endsAt}
      onChanged={() => (start.data ? start.mutate() : refetch())}
    />
  );
}

function StartCard({
  test,
  pending,
  onStart,
}: {
  test: StudentPsychTestInfo;
  pending: boolean;
  onStart: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title={test.title} description={test.description} backHref={LIST_HREF} />
      <div className="flex flex-col items-center gap-4 rounded-[20px] border border-border bg-card p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Timer className="size-7" />
        </span>
        <h2 className="text-xl font-bold">
          {test.questionCount} ta savol, {test.timeLimit} daqiqa
        </h2>
        <p className="max-w-lg text-muted-foreground">
          {test.inProgress
            ? "Siz bu testni boshlagansiz, vaqt ketyapti."
            : "Vaqt boshlashingiz bilan ketadi va to'xtamaydi. Tugasa, belgilagan javoblaringiz o'zi topshiriladi."}
          {test.maxAttempts && !test.inProgress
            ? ` ${test.maxAttempts} urinishdan ${test.attemptsLeft} tasi qoldi.`
            : ''}
        </p>
        <Button size="lg" disabled={pending} onClick={onStart}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {test.inProgress ? 'Davom ettirish' : 'Boshlash'}
        </Button>
      </div>
    </div>
  );
}

function formatLeft(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function Questions({
  id,
  test,
  questions,
  attemptId,
  endsAt,
  onChanged,
}: {
  id: string;
  test: StudentPsychTestInfo;
  questions: StudentPsychQuestion[];
  // Faqat vaqti cheklangan testda
  attemptId?: string;
  endsAt?: number;
  onChanged: () => void;
}) {
  const router = useRouter();
  const submit = useSubmitPsychTest(id);
  const [answers, setAnswers] = useState<Answers>(() => readDraft(attemptId));
  // Davom ettirilganda birinchi javobsiz savoldan
  const [index, setIndex] = useState(() => {
    const next = questions.findIndex((q) => !answers[q._id]);
    return next < 0 ? questions.length - 1 : next;
  });
  const [left, setLeft] = useState<number | null>(() =>
    endsAt ? Math.max(0, endsAt - Date.now()) : null
  );

  const question = questions[index];
  const isLast = index === questions.length - 1;
  const answered = questions.filter((q) => answers[q._id]).length;
  const busy = submit.isPending || submit.isSuccess;
  const timeUp = left === 0;
  const locked = busy || timeUp;

  function choose(choice: Choice) {
    const next = { ...answers, [question._id]: choice };
    setAnswers(next);
    if (attemptId) writeDraft(attemptId, next);
    if (!isLast) setIndex(index + 1);
  }

  function finish() {
    submit.mutate(
      questions
        .filter((q) => answers[q._id])
        .map((q) => ({ question: q._id, choice: answers[q._id] })),
      {
        onSuccess: (result) => {
          if (attemptId) writeDraft(attemptId, null);
          router.replace(`${LIST_HREF}/${id}/results/${result._id}`);
        },
        onError: (error) => {
          // Test ishlanayotganda savollari o'zgargan: yangi savollar bilan boshidan
          if (error instanceof ApiError && error.code === 'PSYCH_TEST_CHANGED') onChanged();
        },
      }
    );
  }

  const onTimeUp = useEffectEvent(() => {
    if (answered > 0 && !busy) finish();
  });

  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => {
      // Fon tabda interval sekinlashadi — qolgan vaqt har safar tugash paytidan hisoblanadi
      const next = Math.max(0, endsAt - Date.now());
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        onTimeUp();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [endsAt]);

  if (timeUp) {
    const expired =
      submit.error instanceof ApiError && submit.error.code === 'PSYCH_ATTEMPT_EXPIRED';
    return (
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader title={test.title} backHref={LIST_HREF} />
        <EmptyState
          icon={Clock}
          title="Vaqt tugadi"
          description={
            answered === 0
              ? 'Birorta savolga javob berilmagani uchun natija saqlanmadi.'
              : expired
                ? "Javoblar o'z vaqtida yetib bormadi, shuning uchun natija saqlanmadi."
                : submit.isError
                  ? "Javoblarni yuborib bo'lmadi. Internetni tekshirib, darhol qayta yuboring."
                  : 'Belgilagan javoblaringiz yuborilyapti...'
          }
          action={
            submit.isError &&
            !expired && (
              <Button size="lg" disabled={busy} onClick={finish}>
                Qayta yuborish
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title={test.title} description={test.description} backHref={LIST_HREF} />
      <div className="mb-5 flex items-center gap-4">
        <Progress
          className="flex-1"
          value={(answered / questions.length) * 100}
          aria-label="Javob berilgan savollar"
        />
        <span className="font-bold tabular-nums">
          {index + 1}/{questions.length}
        </span>
        {left !== null && (
          <span
            role="timer"
            aria-label="Qolgan vaqt"
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold tabular-nums',
              left <= 60_000 ? 'bg-destructive-soft text-destructive' : 'bg-primary-soft text-primary'
            )}
          >
            <Clock className="size-4" /> {formatLeft(left)}
          </span>
        )}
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
                disabled={locked}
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
