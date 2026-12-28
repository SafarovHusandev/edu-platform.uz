'use client';

import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';

export interface TypeBarRow {
  code: string;
  name: string;
  value: number;
}

const chartConfig: ChartConfig = { value: { color: 'var(--primary)' } };
const ROW_HEIGHT = 48;

// Tiplar bo'yicha bitta ko'rsatkich. Tiplar soni ixtiyoriy — balandlik shunga qarab o'sadi
export function TypeBarChart({ rows, unit }: { rows: TypeBarRow[]; unit: string }) {
  const nameOf = new Map(rows.map((row) => [row.code, row.name]));
  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto w-full"
      style={{ height: rows.length * ROW_HEIGHT }}
    >
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <YAxis
          type="category"
          dataKey="code"
          width={140}
          interval={0}
          tickLine={false}
          axisLine={false}
          tickFormatter={(code: string) => nameOf.get(code) ?? code}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)' }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as TypeBarRow | undefined;
            if (!active || !row) return null;
            return (
              <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
                <p className="font-semibold">{row.name}</p>
                <p className="text-muted-foreground tabular-nums">
                  {row.value} {unit}
                </p>
              </div>
            );
          }}
        />
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          maxBarSize={20}
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        >
          <LabelList dataKey="value" position="right" className="fill-foreground text-xs font-bold" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
