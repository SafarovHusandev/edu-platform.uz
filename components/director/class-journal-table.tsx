'use client';

import Link from 'next/link';
import type { ClassJournal } from '@/hooks/use-reports';
import { gradeText } from '@/components/director/report-ui';
import { cn } from '@/lib/utils';

// Sinf test jurnali jadvali: qatorlar — o'quvchilar (umumiy ball bo'yicha kamayish tartibida),
// ustunlar — testlar, katakda eng yaxshi natija. Oxirgi qator — har bir test bo'yicha sinf o'rtachasi.

const round = (value: number | null | undefined) =>
  value === null || value === undefined ? null : Math.round(value);

// Natija rangi: 80+ — yaxshi, 60 dan past — sust
const scoreTone = (value: number | null) =>
  value === null ? '' : value >= 80 ? 'text-success' : value < 60 ? 'text-destructive' : '';

const headCell = 'border-b border-border px-3 py-3 text-[13px] font-medium text-muted-foreground';
const cell = 'border-b border-muted px-3 py-2.5';

export function ClassJournalTable({
  journal,
  showGrade,
  studentHref,
}: {
  journal: ClassJournal;
  // Butun parallel tanlanganda sinf harfi ham ko'rsatiladi
  showGrade: boolean;
  studentHref: (id: string) => string;
}) {
  const students = [...journal.students].sort(
    (a, b) => (b.avg ?? -1) - (a.avg ?? -1) || a.name.localeCompare(b.name)
  );
  const average = journal.average;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Sinf test jurnali</caption>
        <thead>
          <tr>
            <th scope="col" className={cn(headCell, 'sticky left-0 z-10 w-10 bg-card text-right')}>
              #
            </th>
            <th
              scope="col"
              className={cn(headCell, 'sticky left-10 z-10 min-w-48 border-r bg-card text-left')}
            >
              O&apos;quvchi
            </th>
            {showGrade && (
              <th scope="col" className={cn(headCell, 'text-left')}>
                Sinf
              </th>
            )}
            {journal.quizzes.map((q) => (
              <th
                key={q._id}
                scope="col"
                title={q.title}
                className={cn(headCell, 'min-w-24 max-w-36 text-right align-bottom')}
              >
                <span className="line-clamp-2 break-words">{q.title}</span>
              </th>
            ))}
            <th scope="col" className={cn(headCell, 'border-l text-right whitespace-nowrap')}>
              Testlar
            </th>
            <th
              scope="col"
              className={cn(headCell, 'text-right whitespace-nowrap text-foreground')}
            >
              Umumiy ball
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <tr key={s._id} className="hover:bg-muted/40">
              <td
                className={cn(
                  cell,
                  'sticky left-0 bg-card text-right tabular-nums text-muted-foreground'
                )}
              >
                {i + 1}
              </td>
              <th
                scope="row"
                className={cn(cell, 'sticky left-10 border-r bg-card text-left font-semibold')}
              >
                <Link href={studentHref(s._id)} className="text-primary hover:underline">
                  {s.name}
                </Link>
              </th>
              {showGrade && <td className={cell}>{gradeText(s.grade)}</td>}
              {journal.quizzes.map((q) => {
                const score = round(s.scores[q._id]);
                return (
                  <td key={q._id} className={cn(cell, 'text-right tabular-nums', scoreTone(score))}>
                    {score ?? <span className="text-muted-foreground/50">—</span>}
                  </td>
                );
              })}
              <td className={cn(cell, 'border-l text-right tabular-nums text-muted-foreground')}>
                {s.taken}
              </td>
              <td
                className={cn(cell, 'text-right font-bold tabular-nums', scoreTone(round(s.avg)))}
              >
                {s.avg === null ? '—' : `${round(s.avg)}%`}
              </td>
            </tr>
          ))}
        </tbody>
        {average && (
          <tfoot>
            <tr className="bg-muted/60 font-bold">
              <td className="sticky left-0 bg-muted px-3 py-3" />
              <th
                scope="row"
                className="sticky left-10 border-r border-border bg-muted px-3 py-3 text-left"
              >
                Test bo&apos;yicha o&apos;rtacha
              </th>
              {showGrade && <td className="px-3 py-3" />}
              {journal.quizzes.map((q) => {
                const value = round(average.scores[q._id]);
                return (
                  <td key={q._id} className="px-3 py-3 text-right tabular-nums">
                    {value === null ? '—' : `${value}%`}
                  </td>
                );
              })}
              <td className="border-l border-border px-3 py-3" />
              <td className="px-3 py-3 text-right tabular-nums">
                {average.avg === null ? '—' : `${round(average.avg)}%`}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
