'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { SectionCard, StatusPill } from '@/components/dashboard/dashboard-ui';
import { usePsychBase } from '@/components/psych-tests/use-psych-base';
import { Button } from '@/components/ui/button';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SkeletonTable } from '@/components/ui/skeleton';
import {
  fetchAllPsychResults,
  usePsychTestResults,
  type PsychStatsFilters,
  type PsychStudentResult,
} from '@/hooks/use-psych-tests';
import { exportRowsToExcel } from '@/lib/export-results';
import { formatDate } from '@/lib/format';
import { psychGradeLabel } from '@/lib/psych-schedule';

const studentName = (result: PsychStudentResult) =>
  result.student?.name ?? "O'chirilgan foydalanuvchi";

// Eski natijalarda savollar soni saqlanmagan
const answeredLabel = ({ answeredCount, questionCount }: PsychStudentResult) =>
  questionCount ? `${answeredCount} / ${questionCount}` : null;
const isPartial = ({ answeredCount, questionCount }: PsychStudentResult) =>
  !!questionCount && (answeredCount ?? 0) < questionCount;

// Excel sanani mintaqasiz saqlaydi: jadvaldagi kun UTC sifatida beriladi
function excelDay(value: string) {
  const date = new Date(value);
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

const byGradeThenName = (a: PsychStudentResult, b: PsychStudentResult) =>
  a.grade.number - b.grade.number ||
  (a.grade.letter ?? '').localeCompare(b.grade.letter ?? '') ||
  studentName(a).localeCompare(studentName(b));

function exportResults(results: PsychStudentResult[], testTitle: string) {
  // Tiplar testda keyin o'zgargan bo'lishi mumkin: ustunlar natijalarning o'zidan yig'iladi
  const typeNames = new Map(
    results.flatMap((result) => result.ranked.map((type) => [type.code, type.name] as const))
  );
  return exportRowsToExcel(
    [...results].sort(byGradeThenName).map((result) => ({
      name: studentName(result),
      grade: psychGradeLabel(result.grade),
      date: excelDay(result.createdAt),
      top: result.ranked[0]?.name ?? '',
      answered: answeredLabel(result) ?? '',
      ...Object.fromEntries(result.ranked.map((type) => [`type_${type.code}`, type.score])),
    })),
    [
      { key: 'name', label: "O'quvchi" },
      { key: 'grade', label: 'Sinf' },
      { key: 'date', label: 'Topshirgan sana' },
      { key: 'top', label: 'Eng mos tip' },
      { key: 'answered', label: 'Javob berilgan savollar' },
      ...[...typeNames].map(([code, name]) => ({ key: `type_${code}`, label: name })),
    ],
    'psixologik-test-natijalari',
    testTitle
  );
}

export function StudentResults({
  testId,
  testTitle,
  filters,
}: {
  testId: string;
  testTitle: string;
  filters: PsychStatsFilters;
}) {
  const { base } = usePsychBase();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const query = { ...filters, search: search || undefined };
  const { data, isLoading, isError, refetch } = usePsychTestResults(testId, { ...query, page });

  const onSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  async function handleExport() {
    setExporting(true);
    try {
      await exportResults(await fetchAllPsychResults(testId, query), testTitle);
    } catch {
      toast.error("Excel faylni yuklab bo'lmadi");
    } finally {
      setExporting(false);
    }
  }

  return (
    <SectionCard
      flush
      title="O'quvchilar natijalari"
      action={
        <Button
          size="sm"
          variant="outline"
          disabled={exporting || !data?.total}
          onClick={handleExport}
        >
          {exporting ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Download className="size-3.5" />
          )}
          Excel
        </Button>
      }
    >
      <div className="p-4">
        <DebouncedSearch
          initial={search}
          onSearch={onSearch}
          label="O'quvchini qidirish"
          placeholder="O'quvchi ismi"
          inputClassName="h-11"
          className="max-w-sm"
        />
      </div>
      {isLoading ? (
        <SkeletonTable rows={5} />
      ) : isError || !data ? (
        <ErrorState className="m-4" onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <p className="px-5 pb-6 text-muted-foreground">Bunday o&apos;quvchi topilmadi</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="bg-muted/50 text-left text-[13px] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">O&apos;quvchi</th>
                <th className="px-3 py-3 font-semibold">Sinf</th>
                <th className="px-3 py-3 font-semibold">Eng mos 3 tip</th>
                <th className="px-5 py-3 font-semibold">Sana</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((result) => (
                <tr key={result._id} className="border-t border-muted">
                  <td className="px-5 py-3">
                    <Link
                      href={`${base}/${testId}/results/${result._id}`}
                      className="text-[15px] font-semibold hover:text-primary"
                    >
                      {studentName(result)}
                    </Link>
                    {isPartial(result) && (
                      <p className="text-[13px] text-gold-foreground">
                        Vaqti tugagan: {answeredLabel(result)} savol
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{psychGradeLabel(result.grade)}</td>
                  <td className="px-3 py-3">
                    <ul className="flex flex-wrap gap-1.5">
                      {result.ranked
                        .filter((type) => type.score > 0)
                        .slice(0, 3)
                        .map((type, i) => (
                          <li key={type.code}>
                            <StatusPill tone={i === 0 ? 'primary' : 'neutral'}>
                              {type.name} · {type.score}
                            </StatusPill>
                          </li>
                        ))}
                    </ul>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap tabular-nums">
                    {formatDate(result.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (
        <PaginationBar
          className="mt-0 border-t border-muted px-5 py-3"
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          itemLabel="o'quvchi"
          onPageChange={setPage}
        />
      )}
    </SectionCard>
  );
}
