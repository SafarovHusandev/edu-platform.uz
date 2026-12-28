'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BarChart3, Table2 } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import type { QuizTrendPoint, QuizTrends } from '@/hooks/use-stats';
import { formatNumber } from '@/lib/format';

type Metric = 'attempts' | 'avgScore';

const METRICS: Record<Metric, { title: string; empty: string; format: (v: number) => string }> = {
  attempts: {
    title: 'Topshirilgan ishlar',
    empty: 'Bu davrda test topshirilmagan',
    format: (v) => `${formatNumber(v)} ta`,
  },
  avgScore: {
    title: "O'rtacha ball",
    empty: "Bu davrda natija yo'q",
    format: (v) => `${v} ball`,
  },
};

const chartConfig = {
  attempts: { label: METRICS.attempts.title, color: 'var(--chart-1)' },
  avgScore: { label: METRICS.avgScore.title, color: 'var(--chart-1)' },
} satisfies ChartConfig;

// "2026-12-04" -> "04.12"
const shortDate = (iso: string) => iso.slice(5).split('-').reverse().join('.');

const pointLabel = (point: QuizTrendPoint) =>
  point.from === point.to
    ? shortDate(point.from)
    : `${shortDate(point.from)} – ${shortDate(point.to)}`;

// Har nuqtaga emas, bittasiga yoziladi: ustunda eng kattasi, chiziqda oxirgisi
function labeledPoint(timeline: QuizTrendPoint[], metric: Metric) {
  if (metric === 'avgScore') return timeline.findLast((p) => p.avgScore != null);
  const max = Math.max(...timeline.map((p) => p.attempts));
  return max > 0 ? timeline.find((p) => p.attempts === max) : undefined;
}

function TrendTooltip({ point, metric }: { point?: QuizTrendPoint; metric: Metric }) {
  if (!point) return null;
  const value = point[metric];
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
      <p className="text-sm font-bold">
        {value == null ? "Natija yo'q" : METRICS[metric].format(value)}
      </p>
      <p className="text-xs text-muted-foreground tabular-nums">{pointLabel(point)}</p>
    </div>
  );
}

// Davr bo'yicha bitta ko'rsatkich: ishlar soni — ustun, o'rtacha ball — chiziq
export function QuizTrendChart({ metric, trends }: { metric: Metric; trends?: QuizTrends }) {
  const [asTable, setAsTable] = useState(false);
  const { title, empty, format } = METRICS[metric];
  const timeline = trends?.timeline ?? [];
  const isEmpty = timeline.every((p) => p.attempts === 0 || p[metric] == null);
  const labeled = labeledPoint(timeline, metric);

  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="from"
        tickFormatter={shortDate}
        tickLine={false}
        axisLine={false}
        tickMargin={8}
        minTickGap={20}
      />
      <YAxis
        width={34}
        tickLine={false}
        axisLine={false}
        allowDecimals={false}
        domain={metric === 'avgScore' ? [0, 100] : undefined}
        ticks={metric === 'avgScore' ? [0, 25, 50, 75, 100] : undefined}
      />
      <ChartTooltip
        content={({ active, payload }) =>
          active ? (
            <TrendTooltip
              point={payload?.[0]?.payload as QuizTrendPoint | undefined}
              metric={metric}
            />
          ) : null
        }
      />
    </>
  );
  const label = (
    <LabelList
      // Sana bo'yicha: recharts nol ustunlarni tashlab yuborgani uchun indeks siljib ketadi
      dataKey={(point: QuizTrendPoint) => (point.from === labeled?.from ? point[metric] : null)}
      position="top"
      offset={8}
      className="fill-foreground text-xs font-bold"
    />
  );
  const margin = { top: 24, right: 14, left: 0, bottom: 0 };

  return (
    <SectionCard
      title={title}
      action={
        !isEmpty && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${title}: ${asTable ? 'diagramma' : 'jadval'} ko'rinishi`}
            title={asTable ? 'Diagramma' : 'Jadval'}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
          </Button>
        )
      }
    >
      {!trends ? (
        <div className="h-[220px] animate-pulse rounded-xl bg-muted" />
      ) : isEmpty ? (
        <p className="flex h-[120px] items-center justify-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : asTable ? (
        <div className="h-[220px] overflow-y-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full text-sm">
            <tbody>
              {timeline.map((point) => (
                <tr key={point.from} className="border-b border-muted last:border-0">
                  <th scope="row" className="py-2 text-left font-normal tabular-nums">
                    {pointLabel(point)}
                  </th>
                  <td className="py-2 pr-2 text-right font-semibold tabular-nums">
                    {point[metric] == null ? '—' : format(point[metric])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          {metric === 'attempts' ? (
            <BarChart data={timeline} margin={margin}>
              {axes}
              <Bar
                dataKey="attempts"
                fill="var(--color-attempts)"
                maxBarSize={24}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              >
                {label}
              </Bar>
            </BarChart>
          ) : (
            <AreaChart data={timeline} margin={margin}>
              {axes}
              {/* Test ishlanmagan kunlar tashlab o'tiladi, nuqta faqat natija bor kunda */}
              <Area
                dataKey="avgScore"
                type="linear"
                connectNulls
                stroke="var(--color-avgScore)"
                strokeWidth={2}
                fill="var(--color-avgScore)"
                fillOpacity={0.1}
                dot={{ r: 4, fill: 'var(--color-avgScore)', fillOpacity: 1, stroke: 'var(--card)' }}
                activeDot={{ r: 6, stroke: 'var(--card)', strokeWidth: 2 }}
                isAnimationActive={false}
              >
                {label}
              </Area>
            </AreaChart>
          )}
        </ChartContainer>
      )}
    </SectionCard>
  );
}

export interface QuizScoreRow {
  id: string;
  title: string;
  details: string;
  score: number;
}

// Testlar bo'yicha o'rtacha ball — bosilsa test natijalari ochiladi
export function QuizScoreBars({ rows }: { rows: QuizScoreRow[] }) {
  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={`/teacher/quizzes/${row.id}/results`}
            className="-mx-2 grid items-center gap-x-5 gap-y-2 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{row.title}</span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {row.details}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="h-3 flex-1 rounded-r bg-primary-soft">
                <span
                  className="block h-full rounded-r bg-primary"
                  style={{ width: `${row.score}%` }}
                />
              </span>
              <span className="w-8 text-right text-sm font-bold tabular-nums">{row.score}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
