'use client';

import { use } from 'react';
import { QuizAttemptResult } from '@/components/quizzes/quiz-attempt-result';

interface PageProps {
  params: Promise<{ id: string; attemptId: string }>;
}

export default function AssignedQuizAttemptPage({ params }: PageProps) {
  const { id, attemptId } = use(params);
  return <QuizAttemptResult id={id} attemptId={attemptId} audience="teachers" />;
}
