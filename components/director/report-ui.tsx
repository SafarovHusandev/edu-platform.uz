'use client';

import { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ApiError, downloadFile, type QueryParams } from '@/lib/api-client';
import { formatTashkentDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { REPORT_PERIODS, type GradeRef, type ReportPeriod } from '@/hooks/use-reports';

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  7: '7 kun',
  30: '30 kun',
  90: '3 oy',
  365: '1 yil',
};

// Test natijalari va faollik hisoblanadigan davr
export function PeriodPills({
  value,
  onChange,
}: {
  value: ReportPeriod;
  onChange: (days: ReportPeriod) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Davr" className="inline-flex w-fit rounded-xl bg-muted p-1">
      {REPORT_PERIODS.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          onClick={() => onChange(d)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors',
            value === d
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {PERIOD_LABELS[d]}
        </button>
      ))}
    </div>
  );
}

// Backend tayyorlagan PDF'ni yuklab oladi
export function PdfButton({
  path,
  params,
  fallbackName,
  label = 'PDF yuklab olish',
}: {
  path: string;
  params?: QueryParams;
  fallbackName: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      await downloadFile(path, params, fallbackName);
      toast.success('PDF yuklab olindi');
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'PDF tayyorlashda xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={loading}>
      {loading ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
      {label}
    </Button>
  );
}

export const percent = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : `${value}%`;

export const gradeText = (grade: GradeRef | null | undefined) =>
  grade?.number ? `${grade.number}-${grade.letter ?? ''}` : '—';

export const lastLoginText = (value: string | null | undefined) =>
  value ? formatTashkentDateTime(value) : 'Kirmagan';

export interface ReportColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  // Kichik ekranlarda ham ko'rinib turadigan ustun (ism) — chapga yopishadi
  sticky?: boolean;
  render: (row: T) => React.ReactNode;
}

// Hisobot jadvali: ko'p ustunli, kichik ekranda gorizontal suriladi
export function ReportTable<T>({
  columns,
  rows,
  rowKey,
  caption,
}: {
  columns: ReportColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-border text-[13px] text-muted-foreground">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  'px-4 py-3 font-medium whitespace-nowrap',
                  c.align === 'right' ? 'text-right' : 'text-left',
                  c.sticky && 'sticky left-0 bg-card'
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-muted last:border-0">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    'px-4 py-3',
                    c.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'text-left',
                    c.sticky && 'sticky left-0 bg-card'
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReportNote({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>;
}
