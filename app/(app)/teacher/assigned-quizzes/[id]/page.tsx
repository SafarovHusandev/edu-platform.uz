'use client';

import { use } from 'react';
import { TakeQuiz } from '@/components/quizzes/take-quiz';

export default function AssignedQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TakeQuiz id={id} audience="teachers" />;
}
