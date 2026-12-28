'use client';

import { QuizTakerList } from '@/components/quizzes/quiz-taker-list';
import { useAssignedQuizzes } from '@/hooks/use-quizzes';

export default function AssignedQuizzesPage() {
  return <QuizTakerList audience="teachers" query={useAssignedQuizzes()} />;
}
