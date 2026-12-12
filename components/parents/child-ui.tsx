'use client';

import { StatusPill, type StatusPillTone } from '@/components/dashboard/dashboard-ui';
import { cn } from '@/lib/utils';
import type { ChildActivityDay, ChildAttempt } from '@/types/parent';

export function gradeText(grade?: { number: number | null; letter: string | null } | null) {
  return grade?.number ? `${grade.number}-"${grade.letter ?? ''}" sinf` : null;
}

// Ball rangi: o'tish balidan yuqori — yashil, yaqin — sariq, past — qizil
export function scoreTone(percent: number | null, passingScore = 60): StatusPillTone {
  if (percent == null) return 'neutral';
  if (percent >= passingScore) return 'success';
  if (percent >= passingScore - 20) return 'warning';
  return 'danger';
}

export function AttemptStatusPill({ attempt }: { attempt: ChildAttempt }) {
  if (attempt.status === 'submitted') return <StatusPill tone="primary">Tekshirilmoqda</StatusPill>;
  if (attempt.status === 'expired') return <StatusPill tone="neutral">Vaqt tugagan</StatusPill>;
  return attempt.passed ? (
    <StatusPill tone="success">O&apos;tdi</StatusPill>
  ) : (
    <StatusPill tone="danger">O&apos;tmadi</StatusPill>
  );
}

const WEEKDAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];

function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { weekday: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], day: d };
}

// 14 kunlik faollik: har kuni yakunlangan testlar soni (bitta seriya — legend yo'q).
// Ustun ustiga olib borilganda shu kunning soni va o'rtacha balli ko'rinadi.
export function ActivityBars({ days }: { days: ChildActivityDay[] }) {
  const max = Math.max(1, ...days.map((d) => d.attempts));
  const total = days.reduce((sum, d) => sum + d.attempts, 0);

  return (
    <figure className="flex flex-col gap-2">
      <div
        className="flex h-36 items-end gap-0.5"
        role="img"
        aria-label={`Oxirgi ${days.length} kunda ${total} ta test yakunlangan`}
      >
        {days.map((d) => {
          const { weekday, day } = dayLabel(d.date);
          const height = d.attempts ? Math.max(8, (d.attempts / max) * 100) : 0;
          return (
            <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md group-hover:block">
                <span className="block font-semibold">
                  {day}-kun, {weekday}
                </span>
                {d.attempts} ta test
                {d.averageScore != null ? ` · o'rtacha ${d.averageScore}%` : ''}
              </span>
              {/* Hover nishoni ustundan kattaroq — butun ustun balandligi */}
              <div className="absolute inset-0 rounded-md group-hover:bg-muted/60" />
              <div
                className={cn(
                  'relative mx-auto w-full max-w-7 rounded-t-[4px] bg-primary',
                  !d.attempts && 'h-px bg-border'
                )}
                style={d.attempts ? { height: `${height}%` } : undefined}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5 text-center text-[11px] text-muted-foreground tabular-nums">
        {days.map((d) => {
          const { weekday, day } = dayLabel(d.date);
          return (
            <span key={d.date} className="flex-1 leading-tight">
              <span className="block">{day}</span>
              <span className="hidden sm:block">{weekday}</span>
            </span>
          );
        })}
      </div>
    </figure>
  );
}
