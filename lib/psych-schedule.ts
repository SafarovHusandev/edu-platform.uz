import type { PsychSchedule, PsychTargetGrade } from '@/hooks/use-psych-tests';
import { formatTashkentDateTime } from '@/lib/format';

export function psychGradeLabel({ number, letter }: PsychTargetGrade) {
  return letter ? `${number}-${letter}` : `${number}-sinf`;
}

export function psychGradesLabel(grades: PsychTargetGrade[] | undefined) {
  return grades?.length ? grades.map(psychGradeLabel).join(', ') : 'Barcha sinflar';
}

// Berilgan cheklovlar; bo'sh massiv — cheklov yo'q
export function psychLimitLabels({ maxAttempts, timeLimit }: PsychSchedule) {
  return [maxAttempts && `${maxAttempts} ta urinish`, timeLimit && `${timeLimit} daqiqa`].filter(
    (label): label is string => Boolean(label)
  );
}

// null — vaqt cheklovi yo'q
export function psychWindowLabel({ availableFrom, availableUntil }: PsychSchedule) {
  const from = availableFrom && `${formatTashkentDateTime(availableFrom)} dan`;
  const until = availableUntil && `${formatTashkentDateTime(availableUntil)} gacha`;
  return [from, until].filter(Boolean).join(' ') || null;
}
