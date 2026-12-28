'use client';

import { Suspense, use, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  TimerOff,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonTable } from '@/components/ui/skeleton';
import {
  useDeleteAttempt,
  useQuizWithAnswers,
  useQuizResults,
  useReviewOpenEnded,
} from '@/hooks/use-quizzes';
import { useAuthStore } from '@/store/auth-store';
import { formatDateTime, formatDuration, formatTashkentDateTime, initials } from '@/lib/format';
import { getAttemptQuestions } from '@/lib/quiz-rules';
import { cn } from '@/lib/utils';
import {
  exportRowsToExcel,
  exportRowsToPdf,
  type ExportColumn,
  type ExportRow,
} from '@/lib/export-results';
import type { Attempt, Question, User } from '@/types';

const EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'name', label: "O'quvchi" },
  { key: 'grade', label: 'Sinf' },
  { key: 'attempts', label: 'Urinishlar soni' },
  { key: 'score', label: 'Ball (%)' },
  { key: 'status', label: 'Holat' },
  { key: 'startedAt', label: 'Boshlagan vaqti' },
  { key: 'submittedAt', label: 'Yakunlangan vaqti' },
  { key: 'duration', label: 'Davomiyligi' },
  { key: 'violations', label: 'Oynadan chiqishlar' },
];

// Harf bazada turlicha yozilgan bo'lishi mumkin ("v", "V ") — bitta ko'rinishga keltiramiz
function gradeLetter(student: User | null | undefined): string {
  return student?.grade?.letter?.trim().toUpperCase() ?? '';
}

type SortKey = 'name' | 'grade' | 'score' | 'status' | 'startedAt' | 'submittedAt' | 'duration';
type StatusFilter = 'all' | 'passed' | 'failed' | 'pending' | 'expired';

const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'Barcha holatlar',
  passed: "O'tdi",
  failed: "O'tmadi",
  pending: 'Tekshirilmoqda',
  expired: 'Vaqt tugadi',
};

function attemptStudent(attempt: Attempt): User | null {
  return attempt.student && typeof attempt.student === 'object' ? attempt.student : null;
}

// O'chirilgan o'quvchining urinishida student null keladi — har bir bunday
// urinish alohida qator bo'ladi (aks holda key yo'qoladi va turli o'quvchilar
// bitta qatorga qo'shilib ketadi).
function attemptStudentId(attempt: Attempt): string {
  if (typeof attempt.student === 'string' && attempt.student) return attempt.student;
  return attemptStudent(attempt)?._id ?? `deleted:${attempt._id}`;
}

function statusRank(attempt: Attempt) {
  if (attempt.status === 'expired') return -1;
  if (attempt.status === 'submitted') return 0;
  return attempt.passed ? 2 : 1;
}

// Ball hali yo'q (tekshirilmoqda) yoki umuman yo'q (vaqt tugagan) holatlar
function hasNoScore(attempt: Attempt) {
  return attempt.status === 'submitted' || attempt.status === 'expired';
}

function statusLabel(attempt: Attempt) {
  if (attempt.status === 'expired') return 'Vaqt tugadi';
  if (attempt.status === 'submitted') return 'Tekshirilmoqda';
  return attempt.passed ? "O'tdi" : "O'tmadi";
}

// Test vaqtida test oynasidan chiqishlar (anti-cheat): "3 marta (1 daq 20 son)"
// 'Vaqt tugadi' urinishlarida davomiylik ma'nosiz: eski yozuvlarda submittedAt o'quvchi
// kunlar o'tib qaytgan payt bo'lib qolgan (2871 daqiqa kabi) — ko'rsatmaymiz
function attemptDuration(attempt: Attempt) {
  return attempt.status === 'expired' ? null : (attempt.durationSeconds ?? null);
}

function violationsLabel(attempt: Attempt) {
  const list = attempt.violations ?? [];
  if (list.length === 0) return attempt.autoSubmitReason === 'violations' ? 'Avto-yakunlandi' : '0';
  const totalSec = Math.round(list.reduce((sum, v) => sum + (v.durationMs ?? 0), 0) / 1000);
  const time = totalSec > 0 ? ` (${formatDuration(totalSec)})` : '';
  const auto = attempt.autoSubmitReason === 'violations' ? ', avto-yakunlandi' : '';
  return `${list.length} marta${time}${auto}`;
}

function toTime(value?: string | null) {
  return value ? new Date(value).getTime() : 0;
}

interface PageProps {
  params: Promise<{ id: string }>;
}

interface ReviewedAnswerPayload {
  questionId: string;
  pointsEarned: number;
  isCorrect: boolean;
  feedback?: string;
}

interface ReviewDialogProps {
  attempt: Attempt;
  questions: Question[];
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (reviewedAnswers: ReviewedAnswerPayload[]) => void;
}

// `key={attempt._id}` bilan chaqiriladi — shu sababli har safar boshqa
// attempt tanlanganda component qayta mount bo'lib, boshlang'ich qiymatlar
// to'g'ri hisoblanadi (useEffect orqali sinxronlash shart emas).
function ReviewDialog({
  attempt,
  questions,
  isPending,
  onOpenChange,
  onSubmit,
}: ReviewDialogProps) {
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const q of questions) {
      const answer = attempt.answers.find((a) => a.question === q._id);
      initial[q._id] = answer?.pointsEarned ?? 0;
    }
    return initial;
  });
  const [isCorrectMap, setIsCorrectMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const q of questions) {
      const answer = attempt.answers.find((a) => a.question === q._id);
      initial[q._id] = answer?.isCorrect ?? false;
    }
    return initial;
  });
  const [feedback, setFeedback] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const q of questions) {
      const answer = attempt.answers.find((a) => a.question === q._id);
      initial[q._id] = answer?.feedback ?? '';
    }
    return initial;
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ochiq savollarni baholash</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {questions.map((question) => {
            const answer = attempt.answers.find((a) => a.question === question._id);
            return (
              <div key={question._id} className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-sm font-medium">{question.text}</p>
                <p className="rounded-md bg-muted/50 p-2 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Javob: </span>
                  {(answer?.givenAnswer as string) || 'Javob berilmagan'}
                </p>
                {question.sampleAnswer && (
                  <p className="rounded-md bg-success/10 p-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Namuna javob: </span>
                    {question.sampleAnswer}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <Label htmlFor={`score-${question._id}`} className="text-xs">
                    Ball (max {question.points})
                  </Label>
                  <Input
                    id={`score-${question._id}`}
                    type="number"
                    min={0}
                    max={question.points}
                    className="w-24"
                    value={scores[question._id] ?? 0}
                    onChange={(e) => {
                      const clamped = Math.min(
                        question.points,
                        Math.max(0, Number(e.target.value) || 0)
                      );
                      setScores((prev) => ({ ...prev, [question._id]: clamped }));
                    }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`correct-${question._id}`}
                    checked={isCorrectMap[question._id] ?? false}
                    onCheckedChange={(checked) =>
                      setIsCorrectMap((prev) => ({ ...prev, [question._id]: checked === true }))
                    }
                  />
                  <Label
                    htmlFor={`correct-${question._id}`}
                    className="flex cursor-pointer items-center gap-1.5 font-normal"
                  >
                    <CheckCircle2 className="size-4 shrink-0 text-success" /> To&apos;g&apos;ri deb
                    belgilash
                  </Label>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Studentga izoh (ixtiyoriy)</Label>
                  <Textarea
                    rows={2}
                    value={feedback[question._id] ?? ''}
                    onChange={(e) =>
                      setFeedback((prev) => ({ ...prev, [question._id]: e.target.value }))
                    }
                    placeholder="Masalan: Asosiy g'oya bor, lekin ..."
                  />
                </div>
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button
            onClick={() =>
              onSubmit(
                questions.map((q) => ({
                  questionId: q._id,
                  pointsEarned: scores[q._id] ?? 0,
                  isCorrect: isCorrectMap[q._id] ?? false,
                  feedback: feedback[q._id]?.trim() || undefined,
                }))
              )
            }
            disabled={isPending}
          >
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Baholashni yakunlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteAttemptDialogProps {
  attempt: Attempt | null;
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

// Faqat superadmin: texnik xato bo'lgan urinishni o'chirish
function DeleteAttemptDialog({
  attempt,
  isPending,
  onOpenChange,
  onConfirm,
}: DeleteAttemptDialogProps) {
  return (
    <AlertDialog open={!!attempt} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Urinishni o&apos;chirasizmi?</AlertDialogTitle>
          <AlertDialogDescription>
            Bu urinish o&apos;chiriladi, student qayta urinishi mumkin bo&apos;ladi. Agar bu urinish
            uchun diamond berilgan bo&apos;lsa, u avtomatik qaytarib olinadi. Bu amalni bekor qilib
            bo&apos;lmaydi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            O&apos;chirish
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface SortableHeadProps {
  sortKeyValue: SortKey;
  activeKey: SortKey;
  dir: 'asc' | 'desc';
  onToggle: (key: SortKey) => void;
  className?: string;
  children: ReactNode;
}

function SortableHead({
  sortKeyValue,
  activeKey,
  dir,
  onToggle,
  className,
  children,
}: SortableHeadProps) {
  const active = activeKey === sortKeyValue;
  return (
    <TableHead
      className={cn('cursor-pointer select-none', className)}
      onClick={() => onToggle(sortKeyValue)}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {active ? (
          dir === 'asc' ? (
            <ArrowUp className="size-3.5" />
          ) : (
            <ArrowDown className="size-3.5" />
          )
        ) : (
          <ArrowUpDown className="size-3.5 text-muted-foreground/50" />
        )}
      </span>
    </TableHead>
  );
}

function ResultsContent({ quizId }: { quizId: string }) {
  const searchParams = useSearchParams();
  const deepLinkAttemptId = searchParams.get('attemptId');

  const { data: quiz } = useQuizWithAnswers(quizId);
  const forTeachers = quiz?.audience === 'teachers';
  const takerLabel = forTeachers ? "O'qituvchi" : "O'quvchi";
  const { data: attempts, isLoading, isError, refetch } = useQuizResults(quizId);
  const reviewOpenEnded = useReviewOpenEnded(quizId);
  const deleteAttempt = useDeleteAttempt(quizId);
  const isSuperadmin = useAuthStore((s) => s.user?.role === 'superadmin');
  const [deletingAttempt, setDeletingAttempt] = useState<Attempt | null>(null);

  const [manualAttemptId, setManualAttemptId] = useState<string | null>(null);
  const [dismissedDeepLink, setDismissedDeepLink] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [selectedColumns, setSelectedColumns] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(EXPORT_COLUMNS.map((column) => [column.key, true]))
  );
  const [isExporting, setIsExporting] = useState(false);

  const activeAttemptId = manualAttemptId ?? (dismissedDeepLink ? null : deepLinkAttemptId);
  const reviewingAttempt = attempts?.find((a) => a._id === activeAttemptId) ?? null;

  function closeReview() {
    setManualAttemptId(null);
    setDismissedDeepLink(true);
  }

  const openEndedQuestions = (quiz?.questions ?? []).filter((q) => q.type === 'open_ended');

  // Bitta o'quvchi bir necha marta urinishi mumkin — jadvalda har bir o'quvchi bitta
  // qatorda ko'rinishi uchun urinishlarni student bo'yicha guruhlaymiz (eng so'nggisi
  // qator uchun namoyish etiladi, qolganlari attempt detail sahifasidagi
  // "Urinishlar" tugmalari orqali ko'riladi).
  const studentGroups = useMemo(() => {
    if (!attempts) return [];
    const map = new Map<string, { student: User | null; attempts: Attempt[] }>();
    for (const attempt of attempts) {
      const studentId = attemptStudentId(attempt);
      const entry = map.get(studentId);
      if (entry) {
        entry.attempts.push(attempt);
        if (!entry.student) entry.student = attemptStudent(attempt);
      } else {
        map.set(studentId, { student: attemptStudent(attempt), attempts: [attempt] });
      }
    }
    return Array.from(map.entries())
      .map(([studentId, { student, attempts: list }]) => {
        const sorted = [...list].sort((a, b) => {
          const at = a.startedAt ? new Date(a.startedAt).getTime() : 0;
          const bt = b.startedAt ? new Date(b.startedAt).getTime() : 0;
          return bt - at;
        });
        return {
          studentId,
          student,
          attempts: sorted,
          latest: sorted[0],
          pending: sorted.find((a) => a.status === 'submitted') ?? null,
        };
      })
      .sort((a, b) => (a.student?.name ?? '').localeCompare(b.student?.name ?? '', 'uz'));
  }, [attempts]);

  // Sinf filtri: butun parallel ("4" -> 4-sinf) va undagi har bir sinf ("4-A", "4-B", ...)
  const gradeOptions = useMemo(() => {
    const lettersByGrade = new Map<number, Set<string>>();
    for (const { student } of studentGroups) {
      const number = student?.grade?.number;
      if (number == null) continue;
      const letters = lettersByGrade.get(number) ?? new Set<string>();
      const letter = gradeLetter(student);
      if (letter) letters.add(letter);
      lettersByGrade.set(number, letters);
    }
    return Array.from(lettersByGrade.entries())
      .sort(([a], [b]) => a - b)
      .flatMap(([number, letters]) => [
        { value: String(number), label: `${number}-sinf`, nested: false },
        ...Array.from(letters)
          .sort((a, b) => a.localeCompare(b, 'uz'))
          .map((letter) => ({
            value: `${number}-${letter}`,
            label: `${number}-${letter}`,
            nested: true,
          })),
      ]);
  }, [studentGroups]);

  const gradeSelectItems = useMemo<Record<string, string>>(
    () => ({
      all: 'Barcha sinflar',
      ...Object.fromEntries(gradeOptions.map(({ value, label }) => [value, label])),
    }),
    [gradeOptions]
  );

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    return studentGroups.filter((group) => {
      if (query && !(group.student?.name ?? '').toLowerCase().includes(query)) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending' && group.latest.status !== 'submitted') return false;
        if (statusFilter === 'expired' && group.latest.status !== 'expired') return false;
        if (statusFilter === 'passed' && (hasNoScore(group.latest) || !group.latest.passed))
          return false;
        if (statusFilter === 'failed' && (hasNoScore(group.latest) || group.latest.passed))
          return false;
      }
      if (gradeFilter !== 'all') {
        const number = String(group.student?.grade?.number ?? '');
        if (gradeFilter !== number && gradeFilter !== `${number}-${gradeLetter(group.student)}`)
          return false;
      }
      return true;
    });
  }, [studentGroups, search, statusFilter, gradeFilter]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all' || gradeFilter !== 'all';

  function clearFilters() {
    setSearch('');
    setStatusFilter('all');
    setGradeFilter('all');
  }

  const sortedGroups = useMemo(() => {
    const sorted = [...filteredGroups];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = (a.student?.name ?? '').localeCompare(b.student?.name ?? '', 'uz');
          break;
        case 'grade':
          cmp = (a.student?.grade?.number ?? -1) - (b.student?.grade?.number ?? -1);
          if (cmp === 0) cmp = gradeLetter(a.student).localeCompare(gradeLetter(b.student), 'uz');
          break;
        case 'score':
          cmp = (a.latest.scorePercent ?? -1) - (b.latest.scorePercent ?? -1);
          break;
        case 'status':
          cmp = statusRank(a.latest) - statusRank(b.latest);
          break;
        case 'startedAt':
          cmp = toTime(a.latest.startedAt) - toTime(b.latest.startedAt);
          break;
        case 'submittedAt':
          cmp = toTime(a.latest.submittedAt) - toTime(b.latest.submittedAt);
          break;
        case 'duration':
          cmp = (attemptDuration(a.latest) ?? -1) - (attemptDuration(b.latest) ?? -1);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredGroups, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  // Eksport ekrandagi ro'yxat bilan bir xil: joriy qidiruv, filtrlar va tartiblash bo'yicha
  const exportRows: ExportRow[] = sortedGroups.map((group) => ({
    name: group.student?.name ?? '—',
    grade: group.student?.grade?.number
      ? `${group.student.grade.number}-${group.student.grade.letter ?? ''}`
      : '—',
    attempts: group.attempts.length,
    score: hasNoScore(group.latest) ? '—' : `${group.latest.scorePercent ?? 0}%`,
    status: statusLabel(group.latest),
    submittedAt: group.latest.submittedAt ? formatDateTime(group.latest.submittedAt) : '—',
    startedAt: group.latest.startedAt ? formatTashkentDateTime(group.latest.startedAt) : '—',
    duration: formatDuration(attemptDuration(group.latest)) ?? '—',
    violations: violationsLabel(group.latest),
  }));

  // O'qituvchilar testida sinf ustuni yo'q
  const exportColumns = EXPORT_COLUMNS.filter(
    (column) => !(forTeachers && column.key === 'grade')
  ).map((column) => (column.key === 'name' ? { ...column, label: takerLabel } : column));
  const activeExportColumns = exportColumns.filter((column) => selectedColumns[column.key]);

  // Faylda qaysi filtr qo'llanganini ko'rsatish uchun: O'tdi, 6-sinf, "Ali"
  const exportFileFilter = [
    statusFilter !== 'all' ? STATUS_FILTER_LABELS[statusFilter] : null,
    gradeFilter !== 'all' ? (gradeSelectItems[gradeFilter] ?? gradeFilter) : null,
  ]
    .filter(Boolean)
    .join(', ');
  const exportFilterLabel = [exportFileFilter, search.trim() ? `"${search.trim()}"` : '']
    .filter(Boolean)
    .join(', ');

  // Yuqoridagi ko'rsatkichlar: har bir o'quvchining oxirgi baholangan urinishi bo'yicha
  const summary = (() => {
    const reviewed = studentGroups
      .map((g) => g.attempts.find((a) => a.status === 'reviewed'))
      .filter((a): a is Attempt => !!a);
    return {
      pending: (attempts ?? []).filter((a) => a.status === 'submitted').length,
      expired: (attempts ?? []).filter((a) => a.status === 'expired').length,
      avgScore: reviewed.length
        ? Math.round(reviewed.reduce((sum, a) => sum + (a.scorePercent ?? 0), 0) / reviewed.length)
        : null,
      passRate: reviewed.length
        ? Math.round((reviewed.filter((a) => a.passed).length / reviewed.length) * 100)
        : null,
    };
  })();

  async function handleExport() {
    if (activeExportColumns.length === 0 || exportRows.length === 0) return;
    setIsExporting(true);
    try {
      // Fayl nomiga faqat holat va sinf (qidiruv matni fayl nomini buzmasin)
      const filename = `${quiz?.title ?? 'test'} - natijalar${exportFileFilter ? ` (${exportFileFilter})` : ''}`;
      if (exportFormat === 'excel') {
        await exportRowsToExcel(exportRows, activeExportColumns, filename);
      } else {
        await exportRowsToPdf(exportRows, activeExportColumns, filename, quiz?.title, {
          subtitle: exportFilterLabel ? `Filtr: ${exportFilterLabel}` : undefined,
        });
      }
      toast.success('Fayl yuklab olindi');
      setExportOpen(false);
    } catch {
      toast.error('Yuklab olishda xatolik yuz berdi');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Yo'l" className="text-sm text-muted-foreground">
            <Link href="/teacher/quizzes" className="hover:text-foreground">
              Testlarim
            </Link>{' '}
            /{' '}
            <Link href={`/teacher/quizzes/${quizId}`} className="hover:text-foreground">
              {quiz?.title ?? 'Test'}
            </Link>{' '}
            / Natijalar
          </nav>
          <h1 className="mt-1 font-heading text-2xl font-semibold wrap-break-word sm:text-[26px]">
            {quiz?.title ?? 'Natijalar'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {summary.pending > 0 && (
            <Button render={<Link href={`/teacher/grading?quiz=${quizId}`} />}>
              Baholash · {summary.pending}
            </Button>
          )}
          {!!attempts?.length && (
            <Button variant="outline" onClick={() => setExportOpen(true)}>
              <Download className="size-4" /> Yuklab olish
            </Button>
          )}
        </div>
      </div>

      {!!attempts?.length && (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-[13px] text-muted-foreground">Urinishlar</div>
            <div className="mt-1 font-heading text-2xl font-bold">{attempts.length}</div>
            <div className="text-xs text-muted-foreground">
              {studentGroups.length} {takerLabel.toLowerCase()}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-[13px] text-muted-foreground">O&apos;rtacha ball</div>
            <div className="mt-1 font-heading text-2xl font-bold">
              {summary.avgScore != null ? summary.avgScore : '—'}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-[13px] text-muted-foreground">O&apos;tganlar</div>
            <div className="mt-1 font-heading text-2xl font-bold text-success">
              {summary.passRate != null ? `${summary.passRate}%` : '—'}
            </div>
          </div>
          <div className="rounded-2xl bg-gold-soft p-4">
            <div className="text-[13px] text-gold-foreground/80">Tekshirish kerak</div>
            <div className="mt-1 font-heading text-2xl font-bold text-gold-foreground">
              {summary.pending}
            </div>
          </div>
          <div className="rounded-2xl bg-destructive-soft p-4">
            <div className="text-[13px] text-destructive/80">Vaqt tugagan</div>
            <div className="mt-1 font-heading text-2xl font-bold text-destructive">
              {summary.expired}
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <SkeletonTable rows={6} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !attempts || attempts.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="Hali hech kim testdan o'tmagan" />
      ) : (
        <>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`${takerLabel} ismi bo'yicha qidirish...`}
                className="h-10 rounded-md pl-10"
              />
            </div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter((v as StatusFilter) ?? 'all')}
                items={STATUS_FILTER_LABELS}
              >
                <SelectTrigger className="h-10 w-full rounded-md sm:w-40">
                  <SelectValue placeholder="Holati" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha holatlar</SelectItem>
                  <SelectItem value="passed">O&apos;tdi</SelectItem>
                  <SelectItem value="failed">O&apos;tmadi</SelectItem>
                  <SelectItem value="pending">Tekshirilmoqda</SelectItem>
                  <SelectItem value="expired">Vaqt tugadi</SelectItem>
                </SelectContent>
              </Select>
              {!forTeachers && (
                <Select
                  value={gradeFilter}
                  onValueChange={(v) => setGradeFilter(v ?? 'all')}
                  items={gradeSelectItems}
                >
                  <SelectTrigger className="h-10 w-full rounded-md sm:w-32">
                    <SelectValue placeholder="Sinf" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha sinflar</SelectItem>
                    {gradeOptions.map(({ value, label, nested }) => (
                      <SelectItem key={value} value={value} className={cn(nested && 'pl-6')}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Filtrlarni tozalash"
                  onClick={clearFilters}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </div>

          {hasActiveFilters && (
            <p className="mb-3 text-sm text-muted-foreground">
              {sortedGroups.length} ta natija topildi
            </p>
          )}

          {sortedGroups.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Hech narsa topilmadi"
              description="Boshqa kalit so'z yoki filtr bilan qayta urinib ko'ring"
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Filtrlarni tozalash
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-[20px] border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <SortableHead
                      sortKeyValue="name"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                      className="pl-4"
                    >
                      {takerLabel}
                    </SortableHead>
                    {!forTeachers && (
                      <SortableHead
                        sortKeyValue="grade"
                        activeKey={sortKey}
                        dir={sortDir}
                        onToggle={toggleSort}
                      >
                        Sinf
                      </SortableHead>
                    )}
                    <SortableHead
                      sortKeyValue="score"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                    >
                      Ball
                    </SortableHead>
                    <SortableHead
                      sortKeyValue="status"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                    >
                      Holat
                    </SortableHead>
                    <SortableHead
                      sortKeyValue="startedAt"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                    >
                      Boshlagan vaqti
                    </SortableHead>
                    <SortableHead
                      sortKeyValue="submittedAt"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                    >
                      Yakunlangan vaqti
                    </SortableHead>
                    <SortableHead
                      sortKeyValue="duration"
                      activeKey={sortKey}
                      dir={sortDir}
                      onToggle={toggleSort}
                    >
                      Davomiyligi
                    </SortableHead>
                    <TableHead className="pr-4 text-center">Amal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedGroups.map((group) => {
                    const { latest } = group;
                    const isOverTime =
                      attemptDuration(latest) != null &&
                      quiz?.timeLimit != null &&
                      attemptDuration(latest)! > quiz.timeLimit * 60;
                    const isDeepLinked = group.attempts.some((a) => a._id === deepLinkAttemptId);
                    return (
                      <TableRow
                        key={group.studentId}
                        className={cn(
                          isDeepLinked && 'bg-primary/5',
                          isOverTime && 'bg-destructive/5'
                        )}
                      >
                        <TableCell className="py-3 pl-4">
                          <div className="flex items-center gap-3">
                            <Avatar size="lg">
                              <AvatarFallback>{initials(group.student?.name)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {group.student?.name ?? '—'}
                              </p>
                              {group.attempts.length > 1 && (
                                <p className="text-xs text-muted-foreground">
                                  {group.attempts.length} marta urindi
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        {!forTeachers && (
                          <TableCell className="py-3 text-muted-foreground">
                            {group.student?.grade?.number
                              ? `${group.student.grade.number}-${group.student.grade.letter ?? ''}`
                              : '—'}
                          </TableCell>
                        )}
                        <TableCell className="py-3">
                          {hasNoScore(latest) ? '—' : `${latest.scorePercent ?? 0}%`}
                        </TableCell>
                        <TableCell className="py-3">
                          {latest.status === 'expired' ? (
                            <Badge className="rounded-full bg-destructive/10 text-destructive ring-1 ring-destructive/20">
                              <TimerOff /> Vaqt tugadi
                            </Badge>
                          ) : latest.status === 'submitted' ? (
                            <Badge variant="secondary">Tekshirilmoqda</Badge>
                          ) : (
                            <Badge
                              className={cn(
                                'rounded-full',
                                latest.passed
                                  ? 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-400'
                                  : 'bg-muted text-muted-foreground'
                              )}
                            >
                              {latest.passed ? (
                                <>
                                  <CheckCircle2 /> O&apos;tdi
                                </>
                              ) : (
                                <>
                                  <XCircle /> O&apos;tmadi
                                </>
                              )}
                            </Badge>
                          )}
                          {(latest.violations?.length ?? 0) > 0 && (
                            <p
                              className="mt-1 flex items-center gap-1 text-xs font-medium text-destructive"
                              title="Test vaqtida boshqa tab/oyna/ilovaga o'tgan"
                            >
                              <ShieldAlert className="size-3.5 shrink-0" />
                              {violationsLabel(latest)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="py-3 text-muted-foreground">
                          {latest.startedAt ? formatTashkentDateTime(latest.startedAt) : '—'}
                        </TableCell>
                        <TableCell className="py-3 text-muted-foreground">
                          {latest.submittedAt ? formatDateTime(latest.submittedAt) : '—'}
                        </TableCell>
                        <TableCell className="py-3 text-muted-foreground">
                          <span
                            className={cn(
                              'flex items-center gap-1',
                              isOverTime && 'font-medium text-destructive'
                            )}
                            title={
                              isOverTime
                                ? 'Belgilangan vaqtdan (timeLimit) oshib ketgan'
                                : undefined
                            }
                          >
                            {isOverTime && <AlertTriangle className="size-3.5 shrink-0" />}
                            {formatDuration(attemptDuration(latest)) ?? '—'}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 pr-4 text-center">
                          <div className="flex justify-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              render={
                                <Link href={`/teacher/quizzes/${quizId}/results/${latest._id}`} />
                              }
                            >
                              <Eye className="size-4" /> Ko&apos;rish
                            </Button>
                            {openEndedQuestions.length > 0 && group.pending && (
                              <Button
                                size="sm"
                                render={
                                  <Link
                                    href={`/teacher/grading?quiz=${quizId}&attempt=${group.pending._id}`}
                                  />
                                }
                              >
                                Baholash
                              </Button>
                            )}
                            {isSuperadmin && (
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => setDeletingAttempt(latest)}
                                title={`${latest.attemptNumber ?? ''}-urinishni o'chirish`}
                              >
                                <Trash2 className="size-4" /> O&apos;chirish
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="sm:max-w-lg sm:p-7">
          <DialogHeader>
            <DialogTitle>Natijalarni yuklab olish</DialogTitle>
            <DialogDescription>
              Qaysi ustunlarni va qaysi formatda yuklab olishni tanlang.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md bg-muted/60 px-3.5 py-2.5 text-sm">
            <span className="font-medium text-foreground">
              {exportRows.length} ta {takerLabel.toLowerCase()} yuklanadi
            </span>
            <span className="text-muted-foreground">
              {exportFilterLabel ? ` · Filtr: ${exportFilterLabel}` : ' · Filtrsiz (barchasi)'}
            </span>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Ustunlar</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {exportColumns.map((column) => (
                  <div key={column.key} className="flex items-center gap-2">
                    <Checkbox
                      id={`export-col-${column.key}`}
                      checked={selectedColumns[column.key] ?? false}
                      onCheckedChange={(checked) =>
                        setSelectedColumns((prev) => ({ ...prev, [column.key]: checked === true }))
                      }
                    />
                    <Label
                      htmlFor={`export-col-${column.key}`}
                      className="text-sm font-normal text-muted-foreground"
                    >
                      {column.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Format</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExportFormat('excel')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-md border p-3 text-sm font-medium transition-colors',
                    exportFormat === 'excel'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/30'
                      : 'border-border text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <FileSpreadsheet className="size-5" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('pdf')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-md border p-3 text-sm font-medium transition-colors',
                    exportFormat === 'pdf'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/30'
                      : 'border-border text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <FileText className="size-5" /> PDF
                </button>
              </div>
            </div>
          </div>

          <Button
            className="w-full p-2 h-auto"
            onClick={handleExport}
            disabled={activeExportColumns.length === 0 || exportRows.length === 0 || isExporting}
          >
            {isExporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Yuklab olish
          </Button>
        </DialogContent>
      </Dialog>

      <DeleteAttemptDialog
        attempt={deletingAttempt}
        isPending={deleteAttempt.isPending}
        onOpenChange={(open) => !open && setDeletingAttempt(null)}
        onConfirm={() =>
          deletingAttempt &&
          deleteAttempt.mutate(deletingAttempt._id, { onSuccess: () => setDeletingAttempt(null) })
        }
      />

      {reviewingAttempt && (
        <ReviewDialog
          key={reviewingAttempt._id}
          attempt={reviewingAttempt}
          questions={getAttemptQuestions(openEndedQuestions, reviewingAttempt)}
          isPending={reviewOpenEnded.isPending}
          onOpenChange={(open) => !open && closeReview()}
          onSubmit={(reviewedAnswers) =>
            reviewOpenEnded.mutate(
              { attemptId: reviewingAttempt._id, reviewedAnswers },
              {
                onSuccess: closeReview,
              }
            )
          }
        />
      )}
    </div>
  );
}

export default function TeacherQuizResultsPage({ params }: PageProps) {
  const { id } = use(params);
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
      <ResultsContent quizId={id} />
    </Suspense>
  );
}
