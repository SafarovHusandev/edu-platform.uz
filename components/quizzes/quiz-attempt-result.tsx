'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { AttemptResultView } from '@/components/quizzes/attempt-result-view';
import { QuizAccessError } from '@/components/quizzes/quiz-access-error';
import { useQuiz, useMyAttempts } from '@/hooks/use-quizzes';
import { useAuthStore } from '@/store/auth-store';
import { QUIZ_TAKER_PATHS } from '@/lib/quiz-rules';
import type { QuizAudience } from '@/types';

// Bitta urinish natijasi — o'quvchi va o'ziga test berilgan o'qituvchi uchun umumiy
export function QuizAttemptResult({
  id,
  attemptId,
  audience,
}: {
  id: string;
  attemptId: string;
  audience: QuizAudience;
}) {
  const listHref = QUIZ_TAKER_PATHS[audience].list;
  const { data: quiz, isLoading: quizLoading, error: quizError, refetch } = useQuiz(id);
  const { data: attemptsData, isLoading: attemptsLoading } = useMyAttempts(id);
  const isPremium = useAuthStore((s) => s.user?.tarif === 'premium');

  if (quizError && !quiz) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <QuizAccessError audience={audience} error={quizError} onRetry={() => refetch()} />
      </div>
    );
  }

  if (quizLoading || attemptsLoading || !quiz) {
    return <div className="mx-auto h-96 w-full max-w-5xl animate-pulse rounded-[22px] bg-muted" />;
  }

  const attempt = attemptsData?.attempts.find((a) => a._id === attemptId);

  if (!attempt) {
    return (
      <EmptyState
        title="Urinish topilmadi"
        action={
          <Button variant="outline" render={<Link href={`${listHref}/${id}`} />}>
            Testga qaytish
          </Button>
        }
      />
    );
  }

  return (
    <AttemptResultView
      quiz={quiz}
      attempt={attempt}
      audience={audience}
      isPremium={isPremium}
      actions={
        <>
          <Button size="lg" variant="outline" render={<Link href={`${listHref}/${id}`} />}>
            Urinishlarim
          </Button>
          <Button size="lg" render={<Link href={listHref} />}>
            Testlar
          </Button>
        </>
      }
    />
  );
}
