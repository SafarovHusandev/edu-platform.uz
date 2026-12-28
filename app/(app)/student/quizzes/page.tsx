'use client';

import { QuizTakerList } from '@/components/quizzes/quiz-taker-list';
import { useQuizzes } from '@/hooks/use-quizzes';

export default function StudentQuizzesPage() {
  return <QuizTakerList audience="students" query={useQuizzes({ page: 1, limit: 50 })} />;
}
