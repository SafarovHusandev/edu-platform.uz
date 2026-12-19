'use client';

import { useMemo, useState } from 'react';
import { ClipboardList, FileDown, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  FORMAT_LABELS,
  FormatIcon,
  useReportDownload,
  type ExportFormat,
} from '@/components/director/report-ui';
import { useClassJournal, type ClassJournal, type ReportFilters } from '@/hooks/use-reports';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

type JournalFilters = Pick<ReportFilters, 'days' | 'gradeNumber' | 'gradeLetter'>;

// "Test natijalari" — katta modal: qaysi testlar kerakligini belgilab, PDF yoki Excel yuklab olish
export function JournalDownloadButton({ filters }: { filters: JournalFilters }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FileDown className="size-4" />
        Test natijalari
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-5 rounded-2xl p-5 sm:max-w-3xl">
          {/* Har ochilganda tanlov qaytadan boshlanadi */}
          {open && <JournalPicker filters={filters} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface QuizStat {
  _id: string;
  title: string;
  no: number;
  students: number;
  avg: number | null;
}

const quizStats = (journal: ClassJournal): QuizStat[] =>
  journal.quizzes.map((q, i) => ({
    _id: q._id,
    title: q.title,
    no: i + 1,
    students: journal.students.filter((s) => s.scores[q._id] !== undefined).length,
    avg: journal.average?.scores[q._id] ?? null,
  }));

function JournalPicker({ filters }: { filters: JournalFilters }) {
  const { data: journal, isLoading, isError, refetch } = useClassJournal(filters);
  const { download, pending } = useReportDownload();
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [search, setSearch] = useState('');
  // null — hammasi tanlangan (jurnal yuklanishidan oldin ham)
  const [picked, setPicked] = useState<Set<string> | null>(null);

  const stats = useMemo(() => (journal ? quizStats(journal) : []), [journal]);
  const isPicked = (id: string) => picked === null || picked.has(id);
  const pickedCount = picked === null ? stats.length : stats.filter((q) => picked.has(q._id)).length;

  const query = search.trim().toLowerCase();
  const visible = query ? stats.filter((q) => q.title.toLowerCase().includes(query)) : stats;
  const allVisiblePicked = visible.length > 0 && visible.every((q) => isPicked(q._id));

  const scope = `${filters.gradeNumber}${filters.gradeLetter ? `-${filters.gradeLetter}` : ''} sinf`;

  function toggle(id: string, on: boolean) {
    setPicked((prev) => {
      const next = new Set(prev ?? stats.map((q) => q._id));
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  // Qidiruvdagi testlarni birdaniga belgilash / olib tashlash
  function toggleVisible() {
    setPicked((prev) => {
      const next = new Set(prev ?? stats.map((q) => q._id));
      for (const q of visible) {
        if (allVisiblePicked) next.delete(q._id);
        else next.add(q._id);
      }
      return next;
    });
  }

  async function handleDownload() {
    const all = pickedCount === stats.length;
    await download(
      '/reports/classes/journal/export',
      {
        days: filters.days,
        gradeNumber: filters.gradeNumber,
        gradeLetter: filters.gradeLetter,
        // Hammasi tanlangan bo'lsa — ro'yxat yuborilmaydi (backend o'zi barchasini oladi)
        quizIds: all ? undefined : stats.filter((q) => isPicked(q._id)).map((q) => q._id).join(','),
      },
      `test-natijalari-${filters.gradeNumber}${filters.gradeLetter ?? ''}`,
      format
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg">Test natijalarini yuklab olish</DialogTitle>
        <DialogDescription>
          {scope} · {formatNumber(filters.days)} kun. Faylga kiradigan testlarni belgilang — har biri
          alohida ustun bo&apos;ladi, umumiy ball ham shu testlar bo&apos;yicha hisoblanadi.
        </DialogDescription>
      </DialogHeader>

      {isError ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-muted/50 py-10 text-sm">
          <p className="text-muted-foreground">Testlar ro&apos;yxatini yuklab bo&apos;lmadi.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Qayta urinish
          </Button>
        </div>
      ) : isLoading || !journal ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : stats.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-muted/50 py-10 text-center text-sm text-muted-foreground">
          <ClipboardList className="size-8 opacity-60" />
          Bu davrda test topshirilmagan. Davrni uzaytirib ko&apos;ring.
        </div>
      ) : (
        <div className="flex min-h-0 flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Testni qidirish..."
                aria-label="Testni qidirish"
                className="h-10 rounded-xl pl-9"
              />
            </div>
            <div className="flex items-center gap-3 sm:ml-auto">
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {pickedCount} / {stats.length} tanlandi
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleVisible}
                disabled={visible.length === 0}
              >
                {allVisiblePicked
                  ? query
                    ? 'Topilganlarni olib tashlash'
                    : 'Hammasini olib tashlash'
                  : query
                    ? 'Topilganlarni tanlash'
                    : 'Hammasini tanlash'}
              </Button>
            </div>
          </div>

          <div className="-mx-1 min-h-0 overflow-y-auto px-1 sm:max-h-[50dvh]">
            {visible.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Test topilmadi</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {visible.map((q) => {
                  const checked = isPicked(q._id);
                  return (
                    <li key={q._id}>
                      <label
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                          checked
                            ? 'border-primary/60 bg-primary/5'
                            : 'border-border hover:bg-muted/50'
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(on) => toggle(q._id, on)}
                          className="mt-0.5"
                        />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-sm font-semibold" title={q.title}>
                            <span className="mr-1.5 text-muted-foreground tabular-nums">
                              {q.no}.
                            </span>
                            {q.title}
                          </span>
                          <span className="text-[12.5px] text-muted-foreground">
                            {q.students} o&apos;quvchi topshirgan
                            {q.avg !== null && ` · o'rtacha ${Math.round(q.avg)}%`}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {journal.totalQuizzes > journal.quizzes.length && (
            <p className="text-[12.5px] text-muted-foreground">
              Ro&apos;yxatda oxirgi {journal.quizzes.length} ta test (davrda jami{' '}
              {journal.totalQuizzes} ta).
            </p>
          )}
        </div>
      )}

      <DialogFooter className="-mx-5 -mb-5 rounded-b-2xl border-t bg-muted/40 px-5 py-4 sm:items-center sm:justify-between">
        <div role="radiogroup" aria-label="Fayl turi" className="inline-flex w-fit rounded-xl bg-muted p-1">
          {(['pdf', 'xlsx'] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={format === f}
              onClick={() => setFormat(f)}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors',
                format === f
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <FormatIcon format={f} className="size-4" />
              {FORMAT_LABELS[f]}
            </button>
          ))}
        </div>
        <Button onClick={handleDownload} disabled={pending || pickedCount === 0}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
          {pickedCount > 0 ? `${pickedCount} ta testni yuklab olish` : 'Testni tanlang'}
        </Button>
      </DialogFooter>
    </>
  );
}
