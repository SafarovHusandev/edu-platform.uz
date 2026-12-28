'use client';

import { useState } from 'react';
import { BarChart3, Table2, TrendingDown, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { SectionCard, StatGrid, StatTile } from '@/components/dashboard/dashboard-ui';
import { ROLE_LABELS } from '@/lib/roles';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ActivityDay, PlatformOverview } from '@/hooks/use-monitoring';
import type { Role } from '@/types';

const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];

const shortDate = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};

const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

// "2026-12-10" → "Payshanba". UTC orqali hisoblanadi, brauzer vaqt zonasi kunni surib yubormasin.
const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

// Ko'k — loyihaning chart-1 tokeni; to'q sariq ikkala rejimda ham rang ko'rlik va
// kontrast bo'yicha tekshirilgan (dataviz validator: light #2b44d6/#d06300, dark #668af9/#e08000)
const activityConfig = {
  logins: { label: 'Kirishlar', color: 'var(--chart-1)' },
  activeUsers: {
    label: 'Faol foydalanuvchilar',
    theme: { light: 'oklch(0.62 0.17 55)', dark: 'oklch(0.69 0.16 62)' },
  },
} satisfies ChartConfig;

const LOGIN_METHOD_LABELS: Record<string, string> = {
  password: 'Telefon va parol',
  telegram_otp: 'Telegram kodi',
  telegram_qr: 'Telegram QR',
  telegram_webapp: 'Telegram Mini App',
};

const roleLabel = (role: string) => (role === 'guest' ? 'Mehmon' : (ROLE_LABELS[role as Role] ?? role));

// Ko'p ochiladigan sahifalar uchun tushunarli nom (qolganlari yo'li bilan ko'rsatiladi)
const PAGE_LABELS: Record<string, string> = {
  '/': 'Bosh sahifa',
  '/login': 'Kirish',
  '/register': "Ro'yxatdan o'tish",
  '/student': "O'quvchi bosh sahifasi",
  '/student/courses': "O'quvchi: kurslarim",
  '/teacher/assigned-quizzes': "O'qituvchi: berilgan testlar",
  '/student/quizzes': "O'quvchi: testlar",
  '/student/quizzes/:id': "Test topshirish",
  '/student/lessons/:id': 'Dars',
  '/student/daily-spin': 'Kunlik baraban',
  '/teacher': "O'qituvchi bosh sahifasi",
  '/teacher/quizzes': "O'qituvchi: testlarim",
  '/admin': 'Admin bosh sahifasi',
  '/courses': 'Kurslar katalogi',
  '/courses/:id': 'Kurs sahifasi',
  '/books': 'Kitoblar',
  '/library': 'Kutubxona',
  '/leaderboard': 'Reyting',
  '/premium': 'Premium',
  '/super-teacher': 'Super-ustoz',
  '/live': "Jonli viktorina (o'yinchi)",
  '/typing': "Tez yoz (o'yinchi)",
  '/parent': 'Ota-ona bosh sahifasi',
  '/profile': 'Profil',
  '/notifications': 'Bildirishnomalar',
};

function Change({ today, yesterday }: { today: number; yesterday?: number }) {
  if (yesterday === undefined) return null;
  const diff = today - yesterday;
  if (diff === 0) return <>kecha ham {formatNumber(yesterday)}</>;
  const Icon = diff > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className={cn('size-3.5', diff > 0 ? 'text-success' : 'text-destructive')} />
      kecha {formatNumber(yesterday)}
    </span>
  );
}

function HBarList({
  items,
}: {
  items: { key: string; label: React.ReactNode; sub?: React.ReactNode; value: number; title?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1.5" title={item.title}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-semibold">{item.label}</span>
              {item.sub && <span className="ml-2 text-[13px] text-muted-foreground">{item.sub}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatNumber(item.value)}</span>
          </div>
          <span className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ActivityTable({ series }: { series: ActivityDay[] }) {
  return (
    <div className="max-h-[300px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="text-left text-[13px] text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Sana</th>
            <th className="px-3 py-2 text-right font-medium">Kirishlar</th>
            <th className="px-3 py-2 text-right font-medium">Faol</th>
            <th className="px-3 py-2 text-right font-medium">Sahifalar</th>
            <th className="px-3 py-2 text-right font-medium">Yangi</th>
            <th className="py-2 pl-3 text-right font-medium">Testlar</th>
          </tr>
        </thead>
        <tbody>
          {[...series].reverse().map((d) => (
            <tr key={d.date} className="border-t border-border tabular-nums">
              <td className="py-2 pr-3">{shortDate(d.date)}{' '}<span className="text-muted-foreground">{weekday(d.date)}</span></td>
              <td className="px-3 py-2 text-right">{formatNumber(d.logins)}</td>
              <td className="px-3 py-2 text-right">{formatNumber(d.activeUsers)}</td>
              <td className="px-3 py-2 text-right">{formatNumber(d.pageViews)}</td>
              <td className="px-3 py-2 text-right">{formatNumber(d.registrations)}</td>
              <td className="py-2 pl-3 text-right">{formatNumber(d.quizAttempts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PlatformActivitySection({
  data,
  isLoading,
  isError,
  onRetry,
  days,
  onDaysChange,
}: {
  data?: PlatformOverview;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');

  if (isError && !data) return <ErrorState onRetry={onRetry} />;
  if (isLoading || !data) {
    return (
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-[18px]" />
          ))}
        </div>
        <Skeleton className="h-[360px] rounded-[20px]" />
      </div>
    );
  }

  const { today, yesterday } = data;
  const series = data.series.map((d) => ({ ...d, label: shortDate(d.date) }));
  const totalLogins = data.loginMethods.reduce((s, m) => s + m.count, 0);

  return (
    <div className="flex flex-col gap-5">
      <StatGrid>
        <StatTile
          label="Bugun kirishlar"
          value={formatNumber(today.logins)}
          hint={<Change today={today.logins} yesterday={yesterday?.logins} />}
        />
        <StatTile
          label="Bugun faol foydalanuvchilar"
          value={formatNumber(today.activeUsers)}
          hint={<Change today={today.activeUsers} yesterday={yesterday?.activeUsers} />}
        />
        <StatTile
          label="Bugun sahifa ko'rishlari"
          value={formatNumber(today.pageViews)}
          hint={<Change today={today.pageViews} yesterday={yesterday?.pageViews} />}
        />
        <StatTile
          label="Yangi ro'yxatdan o'tganlar"
          value={formatNumber(today.registrations)}
          hint={<Change today={today.registrations} yesterday={yesterday?.registrations} />}
        />
        <StatTile
          label="Bugun topshirilgan testlar"
          value={formatNumber(today.quizAttempts)}
          hint={<Change today={today.quizAttempts} yesterday={yesterday?.quizAttempts} />}
        />
      </StatGrid>

      <SectionCard
        title="Kirishlar va faol foydalanuvchilar"
        action={
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Davr" className="inline-flex rounded-xl bg-muted p-1">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={days === d}
                  onClick={() => onDaysChange(d)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors',
                    days === d ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {d} kun
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label="Ko'rinish" className="inline-flex rounded-xl bg-muted p-1">
              {(
                [
                  ['chart', BarChart3, 'Grafik'],
                  ['table', Table2, 'Jadval'],
                ] as const
              ).map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={view === key}
                  aria-label={label}
                  title={label}
                  onClick={() => setView(key)}
                  className={cn(
                    'rounded-lg p-1.5 transition-colors',
                    view === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
          </div>
        }
      >
        {view === 'table' ? (
          <ActivityTable series={data.series} />
        ) : (
          <ChartContainer config={activityConfig} className="aspect-auto h-[300px] w-full">
            <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval={days > 14 ? 3 : days > 7 ? 1 : 0}
              />
              <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={44} />
              <ChartTooltip cursor={{ stroke: 'var(--border)' }} content={
                  <ChartTooltipContent
                    labelFormatter={(value, payload) => {
                      const date = payload?.[0]?.payload?.date as string | undefined;
                      return date ? `${value}, ${weekday(date)}` : value;
                    }}
                  />
                } />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                dataKey="logins"
                type="monotone"
                stroke="var(--color-logins)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)' }}
              />
              <Line
                dataKey="activeUsers"
                type="monotone"
                stroke="var(--color-activeUsers)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)' }}
              />
            </LineChart>
          </ChartContainer>
        )}
        <p className="mt-3 text-[13px] text-muted-foreground">
          Kirish — login qilish soni. Faol foydalanuvchi — kun davomida saytni ochgan, login qilgan
          foydalanuvchi (sessiyasi saqlangan bo&apos;lsa, qayta login qilmasdan ham faol sanaladi).
        </p>
      </SectionCard>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SectionCard title={`Eng ko'p ochilgan sahifalar · ${data.topPages.days} kun`}>
          {data.topPages.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Hali ma&apos;lumot yo&apos;q — sahifalar ochilishi bilan shu yerda ko&apos;rinadi
            </p>
          ) : (
            <HBarList
              items={data.topPages.items.map((p) => ({
                key: p.path,
                label: PAGE_LABELS[p.path] ?? p.path,
                sub: PAGE_LABELS[p.path] ? p.path : undefined,
                value: p.views,
                title: p.roles.map((r) => `${roleLabel(r.role)}: ${formatNumber(r.views)}`).join(' · '),
              }))}
            />
          )}
        </SectionCard>

        <div className="flex flex-col gap-5">
          <SectionCard title={`Kirish usullari · ${days} kun`}>
            {totalLogins === 0 ? (
              <p className="text-sm text-muted-foreground">Bu davrda kirish bo&apos;lmagan</p>
            ) : (
              <HBarList
                items={data.loginMethods.map((m) => ({
                  key: m.method,
                  label: LOGIN_METHOD_LABELS[m.method] ?? m.method,
                  sub: `${Math.round((m.count / totalLogins) * 100)}%`,
                  value: m.count,
                }))}
              />
            )}
          </SectionCard>
          <SectionCard title="Bugun faol · rollar bo'yicha">
            {data.activeByRoleToday.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bugun hali faol foydalanuvchi yo&apos;q</p>
            ) : (
              <HBarList
                items={data.activeByRoleToday.map((r) => ({
                  key: r.role,
                  label: roleLabel(r.role),
                  value: r.count,
                }))}
              />
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
