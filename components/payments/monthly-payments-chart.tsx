'use client';

import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { useMonthlyPayments, type MonthlyPaymentsRow } from '@/hooks/use-stats';
import { PAYMENT_PURPOSE_LABELS } from '@/lib/payment-status';
import { formatNumber, fromTiyin } from '@/lib/format';
import type { PaymentPurpose } from '@/types';

const MONTH_NAMES = [
  'Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek',
];
const MONTH_NAMES_FULL = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];

const PURPOSES: PaymentPurpose[] = ['wallet', 'course', 'premium', 'donation'];

const chartConfig = {
  wallet: { label: PAYMENT_PURPOSE_LABELS.wallet, color: 'var(--chart-1)' },
  course: { label: PAYMENT_PURPOSE_LABELS.course, color: 'var(--chart-3)' },
  premium: { label: PAYMENT_PURPOSE_LABELS.premium, color: 'var(--chart-2)' },
  donation: { label: PAYMENT_PURPOSE_LABELS.donation, color: 'var(--chart-4)' },
} satisfies ChartConfig;

const PERIODS = [
  { value: '6', label: 'Oxirgi 6 oy' },
  { value: '12', label: 'Oxirgi 12 oy' },
  { value: '24', label: 'Oxirgi 24 oy' },
];

function parseMonth(month: string) {
  const [y, m] = month.split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

function shortMonth(month: string) {
  const { year, monthIndex } = parseMonth(month);
  return `${MONTH_NAMES[monthIndex] ?? month} ${String(year).slice(2)}`;
}

function fullMonth(month: string) {
  const { year, monthIndex } = parseMonth(month);
  return `${MONTH_NAMES_FULL[monthIndex] ?? month} ${year}`;
}

// Y o'qi uchun qisqa: 1,2 mln / 350 ming
function compactSom(som: number) {
  if (som >= 1_000_000_000) return `${formatNumber(Math.round(som / 100_000_000) / 10)} mlrd`;
  if (som >= 1_000_000) return `${formatNumber(Math.round(som / 100_000) / 10)} mln`;
  if (som >= 1_000) return `${formatNumber(Math.round(som / 1_000))} ming`;
  return formatNumber(som);
}

// Diagramma so'mda chiziladi (backend tiyinda qaytaradi)
function toChartRows(rows: MonthlyPaymentsRow[]) {
  return rows.map((row) => ({
    month: row.month,
    count: row.count,
    total: fromTiyin(row.total),
    wallet: fromTiyin(row.wallet),
    course: fromTiyin(row.course),
    premium: fromTiyin(row.premium),
    donation: fromTiyin(row.donation),
  }));
}

export function MonthlyPaymentsChart() {
  const [period, setPeriod] = useState('12');
  const query = useMonthlyPayments(Number(period));

  const rows = query.data ? toChartRows(query.data) : [];
  const periodTotal = rows.reduce((sum, r) => sum + r.total, 0);
  const periodCount = rows.reduce((sum, r) => sum + r.count, 0);
  const current = rows.at(-1);
  const previous = rows.at(-2);
  const change =
    current && previous && previous.total > 0
      ? ((current.total - previous.total) / previous.total) * 100
      : null;

  return (
    <SectionCard
      className="mb-6"
      title="Oylik to'lovlar"
      action={
        <Select
          value={period}
          onValueChange={(v) => setPeriod((v as string) ?? '12')}
          items={PERIODS}
        >
          <SelectTrigger className="w-40" aria-label="Davr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <Skeleton className="h-[320px] w-full rounded-xl" />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Summary
              label="Davr bo'yicha jami"
              value={`${formatNumber(periodTotal)} so'm`}
              hint={`${formatNumber(periodCount)} ta to'lov`}
            />
            <Summary
              label="O'rtacha oylik"
              value={`${formatNumber(Math.round(rows.length ? periodTotal / rows.length : 0))} so'm`}
            />
            <Summary
              label={current ? `${fullMonth(current.month)}` : 'Joriy oy'}
              value={`${formatNumber(current?.total ?? 0)} so'm`}
              hint={
                change === null
                  ? undefined
                  : `O'tgan oyga nisbatan ${change >= 0 ? '+' : ''}${formatNumber(Math.round(change * 10) / 10)}%`
              }
              hintTone={change === null ? undefined : change >= 0 ? 'up' : 'down'}
            />
          </div>

          <ChartContainer config={chartConfig} className="aspect-auto h-[320px] w-full">
            <BarChart data={rows} margin={{ left: 4, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={shortMonth}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={64}
                tickFormatter={(v: number) => compactSom(v)}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
                      if (!row) return null;
                      return (
                        <div className="flex flex-col gap-0.5">
                          <span>{fullMonth(row.month)}</span>
                          <span className="font-normal text-muted-foreground">
                            Jami: {formatNumber(row.total)} so&apos;m · {formatNumber(row.count)} ta
                          </span>
                        </div>
                      );
                    }}
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                            style={{ background: `var(--color-${name})` }}
                          />
                          {chartConfig[name as PaymentPurpose]?.label ?? name}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {formatNumber(Number(value))} so&apos;m
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              {PURPOSES.map((purpose, i) => (
                <Bar
                  key={purpose}
                  dataKey={purpose}
                  stackId="payments"
                  fill={`var(--color-${purpose})`}
                  radius={i === PURPOSES.length - 1 ? [4, 4, 0, 0] : 0}
                />
              ))}
            </BarChart>
          </ChartContainer>
        </>
      )}
    </SectionCard>
  );
}

function Summary({
  label,
  value,
  hint,
  hintTone,
}: {
  label: string;
  value: string;
  hint?: string;
  hintTone?: 'up' | 'down';
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-bold tabular-nums">{value}</div>
      {hint && (
        <div
          className={
            hintTone === 'up'
              ? 'text-xs text-emerald-600'
              : hintTone === 'down'
                ? 'text-xs text-red-600'
                : 'text-xs text-muted-foreground'
          }
        >
          {hint}
        </div>
      )}
    </div>
  );
}
