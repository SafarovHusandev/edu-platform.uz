'use client';

import { useState } from 'react';
import { BarChart3, Trophy, Users, type LucideIcon } from 'lucide-react';
import { SectionCard } from '@/components/dashboard/dashboard-ui';
import { StudentResults } from '@/components/psych-tests/student-results';
import { TypeBarChart } from '@/components/psych-tests/type-bar-chart';
import { usePsychBase } from '@/components/psych-tests/use-psych-base';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SkeletonTable } from '@/components/ui/skeleton';
import { usePsychStats } from '@/hooks/use-psych-tests';
import { formatNumber } from '@/lib/format';

const GRADE_ITEMS = [
  { value: 'all', label: 'Barcha sinflar' },
  ...Array.from({ length: 11 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}-sinf` })),
];
const LETTER_ITEMS = [
  { value: 'all', label: 'Barcha harflar' },
  ...['A', 'B', 'V', 'C', 'D', 'E', 'F'].map((l) => ({ value: l, label: `"${l}" sinf` })),
];

function FilterSelect({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? 'all')} items={items}>
      <SelectTrigger aria-label={label} className="h-11 w-40 sm:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Summary({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-[18px] border border-border bg-card px-5 py-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-xl font-bold wrap-anywhere tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

export function PsychTestStats({ id }: { id: string }) {
  const { base } = usePsychBase();
  const [grade, setGrade] = useState('all');
  const [letter, setLetter] = useState('all');
  const filters = {
    grade: grade === 'all' ? undefined : Number(grade),
    gradeLetter: letter === 'all' ? undefined : letter,
  };
  const { data, isLoading, isError, refetch } = usePsychStats(id, filters);

  if (isLoading) return <SkeletonTable rows={8} />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const maxTop = Math.max(...data.types.map((t) => t.topCount));
  const leaders = data.types.filter((t) => t.topCount === maxTop);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        className="mb-0"
        title="Statistika"
        description={data.test.title}
        backHref={`${base}/${id}`}
        actions={
          <>
            <FilterSelect label="Sinf" value={grade} onChange={setGrade} items={GRADE_ITEMS} />
            <FilterSelect
              label="Sinf harfi"
              value={letter}
              onChange={setLetter}
              items={LETTER_ITEMS}
            />
          </>
        }
      />

      {data.participants === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Hali natija yo'q"
          description="Tanlangan sinfda bu testni hech kim topshirmagan."
        />
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-2">
            <Summary
              icon={Users}
              label="Topshirgan o'quvchilar"
              value={`${formatNumber(data.participants)} ta`}
              hint="Har birining oxirgi natijasi olinadi"
            />
            <Summary
              icon={Trophy}
              label="Eng ko'p uchragan yetakchi tip"
              value={
                leaders.length > 2
                  ? `${leaders.length} ta tip teng`
                  : leaders.map((t) => t.name).join(', ')
              }
              hint={`${leaders.length > 1 ? 'Har biri ' : ''}${formatNumber(maxTop)} ta o'quvchida`}
            />
          </div>
          <div className="grid gap-3.5 lg:grid-cols-2">
            <SectionCard title="Yetakchi tip bo'yicha o'quvchilar">
              <TypeBarChart
                unit="ta"
                rows={data.types.map((t) => ({ code: t.code, name: t.name, value: t.topCount }))}
              />
            </SectionCard>
            <SectionCard title="O'rtacha ball">
              <TypeBarChart
                unit="ball"
                rows={data.types.map((t) => ({ code: t.code, name: t.name, value: t.avgScore }))}
              />
            </SectionCard>
          </div>
          {data.canViewResults && (
            // key: filtr o'zgarsa birinchi sahifadan
            <StudentResults
              key={`${grade}-${letter}`}
              testId={id}
              testTitle={data.test.title}
              filters={filters}
            />
          )}
        </>
      )}
    </div>
  );
}
