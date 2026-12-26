'use client';

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { formatNumber } from '@/lib/format';
import type { QuizTrendPoint, QuizTrends } from '@/hooks/use-stats';

const MONTHS_SHORT = [
  'Yan',
  'Fev',
  'Mar',
  'Apr',
  'May',
  'Iyn',
  'Iyl',
  'Avg',
  'Sen',
  'Okt',
  'Noy',
  'Dek',
];

const chartConfig = {
  avgScore: { label: "O'rtacha ball", color: 'var(--chart-1)' },
} satisfies ChartConfig;

function dayLabel(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

function rangeLabel(point: QuizTrendPoint) {
  return point.from === point.to
    ? dayLabel(point.from)
    : `${dayLabel(point.from)} – ${dayLabel(point.to)}`;
}

// O'rtacha ball dinamikasi: 7/30 kunda har kun, 90 kunda har hafta bitta nuqta.
// Urinish bo'lmagan kunlar nuqtasiz qoladi, chiziq qo'shni nuqtalarni ulaydi.
export function QuizTrendChart({ trends }: { trends: QuizTrends }) {
  if (trends.summary.attempts === 0) {
    return (
      <p className="py-10 text-center text-muted-foreground">
        Bu davrda hech kim test ishlamagan. Uzunroq davrni tanlab ko&apos;ring.
      </p>
    );
  }

  const unit = trends.bucket === 'week' ? 'Hafta' : 'Kun';

  return (
    <>
      <ChartContainer
        config={chartConfig}
        aria-hidden
        className="aspect-auto h-[240px] w-full [&_*:focus]:outline-none"
      >
        <LineChart data={trends.timeline} margin={{ left: 0, right: 12, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="from"
            tickFormatter={dayLabel}
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            minTickGap={24}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(value: number) => `${value}%`}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <ChartTooltip
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as QuizTrendPoint | undefined;
              if (!active || !point || point.attempts === 0) return null;
              return (
                <div className="rounded-xl border border-border bg-card px-3 py-2.5 text-[13px] shadow-md">
                  <div className="mb-1 text-muted-foreground">{rangeLabel(point)}</div>
                  <div className="font-semibold">O&apos;rtacha ball: {point.avgScore}%</div>
                  <div>O&apos;tish darajasi: {point.passRate}%</div>
                  <div>{formatNumber(point.attempts)} ta urinish</div>
                </div>
              );
            }}
          />
          <Line
            dataKey="avgScore"
            type="linear"
            stroke="var(--color-avgScore)"
            strokeWidth={2}
            connectNulls
            isAnimationActive={false}
            dot={{
              r: 4,
              fill: 'var(--color-avgScore)',
              stroke: 'var(--card)',
              strokeWidth: 2,
            }}
            activeDot={{ r: 6, stroke: 'var(--card)', strokeWidth: 2 }}
          />
        </LineChart>
      </ChartContainer>

      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-semibold text-primary">
          Jadval ko&apos;rinishida
        </summary>
        <div className="mt-2 max-h-72 overflow-auto pr-4">
          <table className="w-full">
            <thead>
              <tr className="text-left text-[13px] text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{unit}</th>
                <th className="py-2 pr-3 text-right font-medium">O&apos;rtacha ball</th>
                <th className="py-2 pr-3 text-right font-medium">O&apos;tish</th>
                <th className="py-2 text-right font-medium">Urinishlar</th>
              </tr>
            </thead>
            <tbody>
              {trends.timeline
                .filter((point) => point.attempts > 0)
                .map((point) => (
                  <tr key={point.from} className="border-t border-muted tabular-nums">
                    <td className="py-2 pr-3 whitespace-nowrap">{rangeLabel(point)}</td>
                    <td className="py-2 pr-3 text-right">{point.avgScore}%</td>
                    <td className="py-2 pr-3 text-right">{point.passRate}%</td>
                    <td className="py-2 text-right">{formatNumber(point.attempts)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
