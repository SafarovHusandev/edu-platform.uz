'use client';

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  MemoryStick,
  Radio,
  Timer,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { HealthLevel, ServerHealth } from '@/hooks/use-monitoring';

export const LEVEL_META: Record<HealthLevel, { label: string; icon: LucideIcon; className: string; bar: string }> = {
  ok: { label: 'Yaxshi', icon: CheckCircle2, className: 'bg-success-soft text-success', bar: 'bg-success' },
  warn: { label: 'Diqqat', icon: AlertTriangle, className: 'bg-gold-soft text-gold-foreground', bar: 'bg-gold' },
  critical: {
    label: 'Jiddiy',
    icon: XCircle,
    className: 'bg-destructive-soft text-destructive',
    bar: 'bg-destructive',
  },
};

export function LevelBadge({ level, className }: { level: HealthLevel; className?: string }) {
  const meta = LEVEL_META[level];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap',
        meta.className,
        className
      )}
    >
      <meta.icon className="size-3.5" />
      {meta.label}
    </span>
  );
}

function formatUptime(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d) return `${d} kun ${h} soat`;
  if (h) return `${h} soat ${m} daq`;
  return `${m} daqiqa`;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  level,
  percent,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  level?: HealthLevel;
  // 0–100: ko'rsatkich chizig'i (holat rangida)
  percent?: number;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[18px] border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-muted-foreground">
          <Icon className="size-4 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        {level && <LevelBadge level={level} />}
      </div>
      <span className="font-heading text-2xl leading-tight font-bold tabular-nums">{value}</span>
      {percent !== undefined && (
        <span
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          role="meter"
          aria-label={label}
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span
            className={cn('block h-full rounded-full', LEVEL_META[level ?? 'ok'].bar)}
            style={{ width: `${Math.min(100, Math.max(2, percent))}%` }}
          />
        </span>
      )}
      {hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}
    </div>
  );
}

const trafficConfig = {
  requests: { label: "So'rovlar", color: 'var(--chart-1)' },
} satisfies ChartConfig;

function clock(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ServerHealthSection({
  data,
  isLoading,
  isError,
  onRetry,
}: {
  data?: ServerHealth;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isError && !data) return <ErrorState onRetry={onRetry} />;
  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-[18px]" />
        ))}
      </div>
    );
  }

  const { checks, process: proc, system, database, disk, sockets, traffic } = data;
  const hasLoadAvg = system.loadAvg.some((n) => n > 0);
  const timeline = traffic.timeline.map((t) => ({ ...t, label: clock(t.at) }));

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard
          icon={Cpu}
          label="CPU (Node jarayoni)"
          value={`${proc.cpuPercent}%`}
          level={checks.cpu}
          percent={proc.cpuPercent}
          hint={
            hasLoadAvg
              ? `Tizim yuklamasi: ${system.loadAvg.join(' / ')} · ${system.cpus} yadro`
              : `${system.cpus} yadro`
          }
        />
        <MetricCard
          icon={Gauge}
          label="Event loop kechikishi"
          value={`${proc.eventLoop.p99Ms} ms`}
          level={checks.eventLoop}
          hint={`O'rtacha ${proc.eventLoop.meanMs} ms · 100 ms dan oshsa sekinlashadi`}
        />
        <MetricCard
          icon={MemoryStick}
          label="Server xotirasi"
          value={`${system.memory.usedPercent}%`}
          level={checks.memory}
          percent={system.memory.usedPercent}
          hint={`Ilova: ${formatNumber(proc.memory.rssMb)} MB · jami ${formatNumber(system.memory.totalMb)} MB`}
        />
        <MetricCard
          icon={Database}
          label="MongoDB"
          value={database.pingMs !== null ? `${database.pingMs} ms` : database.state}
          level={checks.database}
          hint={
            database.dataSizeMb !== null
              ? `Ma'lumotlar: ${formatNumber(database.dataSizeMb)} MB · ${database.collections ?? 0} kolleksiya`
              : "Ulanish yo'q"
          }
        />
        <MetricCard
          icon={Activity}
          label="So'rovlar / daqiqa"
          value={formatNumber(traffic.requestsPerMinute)}
          hint={`Oxirgi 5 daqiqa o'rtachasi · jami ${formatNumber(traffic.totalRequests)}`}
        />
        <MetricCard
          icon={Timer}
          label="Javob vaqti (p95)"
          value={`${traffic.latencyMs.p95} ms`}
          level={checks.latency}
          hint={`Mediana ${traffic.latencyMs.p50} ms`}
        />
        <MetricCard
          icon={Zap}
          label="Server xatolari (5xx)"
          value={`${traffic.errorRate}%`}
          level={checks.errors}
          hint={`Oxirgi 5 daqiqa · jami ${formatNumber(traffic.totalErrors)} ta`}
        />
        {disk ? (
          <MetricCard
            icon={HardDrive}
            label="Disk"
            value={`${disk.usedPercent}%`}
            level={checks.disk}
            percent={disk.usedPercent}
            hint={`Bo'sh: ${disk.freeGb} GB / ${disk.totalGb} GB`}
          />
        ) : (
          <MetricCard icon={HardDrive} label="Disk" value="—" hint="O'lchab bo'lmadi" />
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SectionCard
          title="API trafigi · oxirgi 60 daqiqa"
          action={
            <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <Radio className="size-4 text-success" />
              {formatNumber(sockets.connections)} jonli ulanish
            </span>
          }
        >
          {traffic.totalRequests === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Server ishga tushgandan beri so&apos;rov kelmagan
            </p>
          ) : (
            <ChartContainer config={trafficConfig} className="aspect-auto h-[220px] w-full">
              <BarChart data={timeline} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barCategoryGap={2}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={14} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={44} />
                <ChartTooltip
                  cursor={{ fill: 'var(--muted)' }}
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as (typeof timeline)[number] | undefined;
                        return row ? `${row.label} · ${row.errors} ta xato` : '';
                      }}
                    />
                  }
                />
                <Bar dataKey="requests" fill="var(--color-requests)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
          <p className="mt-3 text-[13px] text-muted-foreground">
            Jonli o&apos;yinlar: viktorina {sockets.liveQuiz}, Tez yoz {sockets.typingRace} ulanish ·
            server {formatUptime(proc.uptimeSec)} dan beri ishlayapti · Node {proc.nodeVersion}
          </p>
        </SectionCard>

        <SectionCard title="Eng ko'p chaqirilgan endpointlar" flush>
          {traffic.topRoutes.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">Hali ma&apos;lumot yo&apos;q</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[13px] text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Endpoint</th>
                  <th className="px-3 py-2.5 text-right font-medium">Soni</th>
                  <th className="px-5 py-2.5 text-right font-medium">O&apos;rtacha</th>
                </tr>
              </thead>
              <tbody>
                {traffic.topRoutes.map((r) => (
                  <tr key={r.route} className="border-t border-border">
                    <td className="max-w-0 px-5 py-2.5">
                      <span className="block truncate font-mono text-[13px]" title={r.route}>
                        {r.route.replace('/api/v1', '')}
                      </span>
                      {r.errors > 0 && (
                        <span className="text-xs font-semibold text-destructive">{r.errors} ta xato</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(r.count)}</td>
                    <td
                      className={cn(
                        'px-5 py-2.5 text-right tabular-nums',
                        r.avgMs >= 1000 && 'font-semibold text-destructive'
                      )}
                    >
                      {r.avgMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
