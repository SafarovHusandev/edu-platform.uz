'use client';

import { useState } from 'react';
import { BarChart3, CalendarDays, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, type BarShapeProps } from 'recharts';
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
import {
  useDailyPayments,
  useMonthlyPayments,
  type DailyPaymentsRow,
  type MonthlyPaymentsRow,
} from '@/hooks/use-stats';
import { PAYMENT_PURPOSE_LABELS } from '@/lib/payment-status';
import { formatNumber, fromTiyin } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PaymentPurpose } from '@/types';

const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
const MONTHS_FULL = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];

// Pastdan yuqoriga taxlanish tartibi — legend ham shu tartibda chiqadi
const PURPOSES: PaymentPurpose[] = ['wallet', 'premium', 'course', 'donation'];

const chartConfig = {
  wallet: { label: PAYMENT_PURPOSE_LABELS.wallet, color: 'var(--chart-1)' },
  premium: { label: PAYMENT_PURPOSE_LABELS.premium, color: 'var(--chart-2)' },
  course: { label: PAYMENT_PURPOSE_LABELS.course, color: 'var(--chart-3)' },
  donation: { label: PAYMENT_PURPOSE_LABELS.donation, color: 'var(--chart-4)' },
} satisfies ChartConfig;

type RangeKey = '7d' | '30d' | '6m' | '12m' | '24m';

const RANGES: { value: RangeKey; label: string; unit: 'day' | 'month'; count: number }[] = [
  { value: '7d', label: 'Oxirgi 7 kun', unit: 'day', count: 7 },
  { value: '30d', label: 'Oxirgi 30 kun', unit: 'day', count: 30 },
  { value: '6m', label: 'Oxirgi 6 oy', unit: 'month', count: 6 },
  { value: '12m', label: 'Oxirgi 12 oy', unit: 'month', count: 12 },
  { value: '24m', label: 'Oxirgi 24 oy', unit: 'month', count: 24 },
];

type ChartRow = {
  key: string;
  short: string;
  full: string;
  total: number;
  count: number;
} & Record<PaymentPurpose, number>;

function monthRow(row: MonthlyPaymentsRow): ChartRow {
  const [y, m] = row.month.split('-').map(Number);
  return {
    ...toSom(row),
    key: row.month,
    short: `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`,
    full: `${MONTHS_FULL[m - 1]} ${y}`,
  };
}

function dayRow(row: DailyPaymentsRow): ChartRow {
  const [y, m, d] = row.date.split('-').map(Number);
  return {
    ...toSom(row),
    key: row.date,
    short: `${d} ${MONTHS_SHORT[m - 1]}`,
    full: `${d} ${MONTHS_FULL[m - 1]} ${y}`,
  };
}

// Backend tiyinda qaytaradi — diagramma so'mda chiziladi
function toSom(row: Omit<MonthlyPaymentsRow, 'month'>) {
  return {
    total: fromTiyin(row.total),
    count: row.count,
    wallet: fromTiyin(row.wallet),
    course: fromTiyin(row.course),
    premium: fromTiyin(row.premium),
    donation: fromTiyin(row.donation),
  };
}

// Y o'qi uchun qisqa: 1,2 mln / 350 ming
function compactSom(som: number) {
  if (som >= 1_000_000_000) return `${formatNumber(Math.round(som / 100_000_000) / 10)} mlrd`;
  if (som >= 1_000_000) return `${formatNumber(Math.round(som / 100_000) / 10)} mln`;
  if (som >= 1_000) return `${formatNumber(Math.round(som / 1_000))} ming`;
  return formatNumber(som);
}

function som(value: number) {
  return `${formatNumber(Math.round(value))} so'm`;
}

// Taxlamaning eng yuqori (nolga teng bo'lmagan) qismigina yumaloq tepaga ega bo'ladi
function topPurpose(row: ChartRow) {
  for (let i = PURPOSES.length - 1; i >= 0; i -= 1) {
    if (row[PURPOSES[i]] > 0) return PURPOSES[i];
  }
  return null;
}

function StackSegment(props: BarShapeProps & { purpose: PaymentPurpose }) {
  const { x = 0, y = 0, width = 0, height = 0, fill, payload, purpose } = props;
  if (!height || height <= 0 || !width) return null;
  const rounded = topPurpose(payload as ChartRow) === purpose;
  const r = rounded ? Math.min(6, width / 2, height) : 0;
  const d = `M${x},${y + height} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + width - r},${y} Q${x + width},${y} ${x + width},${y + r} L${x + width},${y + height} Z`;
  return <path d={d} fill={fill} />;
}

export function MonthlyPaymentsChart() {
  const [rangeKey, setRangeKey] = useState<RangeKey>('6m');
  const range = RANGES.find((r) => r.value === rangeKey) ?? RANGES[2];
  const isDaily = range.unit === 'day';

  const monthly = useMonthlyPayments(range.count, { enabled: !isDaily });
  const daily = useDailyPayments(range.count, { enabled: isDaily });
  const query = isDaily ? daily : monthly;

  const rows: ChartRow[] = isDaily
    ? (daily.data ?? []).map(dayRow)
    : (monthly.data ?? []).map(monthRow);

  const periodTotal = rows.reduce((sum, r) => sum + r.total, 0);
  const periodCount = rows.reduce((sum, r) => sum + r.count, 0);
  const current = rows.at(-1);
  const previous = rows.at(-2);
  const change =
    current && previous && previous.total > 0
      ? ((current.total - previous.total) / previous.total) * 100
      : null;
  const isEmpty = rows.length > 0 && periodTotal === 0;

  return (
    <SectionCard
      className="mb-6"
      title={
        <span className="flex items-center gap-2">
          <BarChart3 className="size-5 text-primary" />
          To&apos;lovlar dinamikasi
        </span>
      }
      action={
        <Select
          value={rangeKey}
          onValueChange={(v) => setRangeKey((v as RangeKey) ?? '6m')}
          items={RANGES.map(({ value, label }) => ({ value, label }))}
        >
          <SelectTrigger className="w-44" aria-label="Davr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.isLoading || !query.data ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[92px] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-[320px] w-full rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Summary
              icon={<Wallet className="size-4" />}
              label={`${range.label} · jami`}
              value={som(periodTotal)}
              hint={`${formatNumber(periodCount)} ta muvaffaqiyatli to'lov`}
            />
            <Summary
              icon={<CalendarDays className="size-4" />}
              label={isDaily ? "O'rtacha kunlik" : "O'rtacha oylik"}
              value={som(rows.length ? periodTotal / rows.length : 0)}
              hint={
                periodCount ? `O'rtacha chek: ${som(periodTotal / periodCount)}` : undefined
              }
            />
            <Summary
              icon={
                change !== null && change < 0 ? (
                  <TrendingDown className="size-4" />
                ) : (
                  <TrendingUp className="size-4" />
                )
              }
              label={isDaily ? 'Bugun' : current?.full ?? 'Joriy oy'}
              value={som(current?.total ?? 0)}
              change={change}
              changeLabel={isDaily ? 'kechaga nisbatan' : "o'tgan oyga nisbatan"}
            />
          </div>

          <div className="relative">
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[320px] w-full [&_*:focus]:outline-none [&_.recharts-wrapper]:outline-none"
            >
              <BarChart data={rows} margin={{ left: 0, right: 0, top: 8 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis
                  dataKey="short"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={12}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={76}
                  tickMargin={6}
                  tickCount={5}
                  tickFormatter={(v: number) => compactSom(v)}
                />
                <ChartTooltip
                  cursor={{ radius: 8 }}
                  content={(props) => (
                    <ChartTooltipContent
                      active={props.active}
                      label={props.label}
                      className="min-w-56 rounded-xl px-3 py-2.5"
                      payload={props.payload?.filter((p) => Number(p.value) > 0)}
                      labelFormatter={() => {
                        const row = props.payload?.[0]?.payload as ChartRow | undefined;
                        if (!row) return null;
                        return (
                          <div className="mb-1 flex flex-col gap-0.5 border-b border-border pb-1.5">
                            <span className="text-[13px]">{row.full}</span>
                            <span className="font-normal text-muted-foreground">
                              {row.total > 0
                                ? `Jami ${som(row.total)} · ${formatNumber(row.count)} ta`
                                : "To'lov bo'lmagan"}
                            </span>
                          </div>
                        );
                      }}
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span
                              className="size-2.5 shrink-0 rounded-[3px]"
                              style={{ background: `var(--color-${name})` }}
                            />
                            {chartConfig[name as PaymentPurpose]?.label ?? name}
                          </span>
                          <span className="font-medium tabular-nums text-foreground">
                            {som(Number(value))}
                          </span>
                        </div>
                      )}
                    />
                  )}
                />
                <ChartLegend
                  itemSorter={null}
                  content={<ChartLegendContent className="pt-4" />}
                />
                {PURPOSES.map((purpose) => (
                  <Bar
                    key={purpose}
                    dataKey={purpose}
                    stackId="payments"
                    fill={`var(--color-${purpose})`}
                    maxBarSize={isDaily && range.count <= 7 ? 64 : 48}
                    shape={(props: BarShapeProps) => <StackSegment {...props} purpose={purpose} />}
                  />
                ))}
              </BarChart>
            </ChartContainer>
            {isEmpty && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-10">
                <span className="rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground shadow-sm">
                  Bu davrda to&apos;lovlar bo&apos;lmagan
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </SectionCard>
  );
}

function Summary({
  icon,
  label,
  value,
  hint,
  change,
  changeLabel,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  change?: number | null;
  changeLabel?: string;
}) {
  const hasChange = change !== undefined && change !== null;
  const up = hasChange && change >= 0;
  return (
    <div className="rounded-2xl border border-border bg-gradient-to-br from-muted/50 to-transparent px-4 py-3.5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 text-xl font-bold tracking-tight tabular-nums">{value}</div>
      {hasChange ? (
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 font-semibold tabular-nums',
              up
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 text-red-600 dark:text-red-400'
            )}
          >
            {up ? '+' : ''}
            {formatNumber(Math.round(change * 10) / 10)}%
          </span>
          <span className="text-muted-foreground">{changeLabel}</span>
        </div>
      ) : (
        hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}
