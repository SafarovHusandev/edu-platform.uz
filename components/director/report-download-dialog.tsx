'use client';

import { useMemo, useState } from 'react';
import {
  ClipboardList,
  Download,
  FileDown,
  GraduationCap,
  Loader2,
  Presentation,
  School,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FORMAT_LABELS,
  FormatIcon,
  PeriodPills,
  useReportDownload,
  type ExportFormat,
} from '@/components/director/report-ui';
import type { GradeRef, ReportClassRow, ReportPeriod } from '@/hooks/use-reports';
import { cn } from '@/lib/utils';

export type ReportKind = 'class-students' | 'class-journal' | 'overview' | 'students' | 'teachers';

interface KindOption {
  id: ReportKind;
  title: string;
  description: string;
  icon: LucideIcon;
  needsClass?: boolean;
}

const KINDS: KindOption[] = [
  {
    id: 'class-students',
    title: 'Sinf natijalari',
    description: "Sinf o'quvchilari: testlar, o'rtacha ball, kurslar va faollik",
    icon: Users,
    needsClass: true,
  },
  {
    id: 'class-journal',
    title: 'Sinf test jurnali',
    description: "Har bir o'quvchining har bir testdagi natijasi va sinf o'rtachasi",
    icon: ClipboardList,
    needsClass: true,
  },
  {
    id: 'overview',
    title: 'Sinflar jamlanmasi',
    description: "Har bir sinf bo'yicha o'rtacha ko'rsatkichlar bitta jadvalda",
    icon: School,
  },
  {
    id: 'students',
    title: "Barcha o'quvchilar",
    description: 'Butun maktab, sinflar tartibida',
    icon: GraduationCap,
  },
  {
    id: 'teachers',
    title: "O'qituvchilar",
    description: "Yaratgan kontenti, o'quvchilari natijasi va faollik",
    icon: Presentation,
  },
];

// Sinf tanlovi: "5" — butun parallel, "5-A" — bitta sinf
const classValue = (grade: GradeRef) => (grade.letter ? `${grade.number}-${grade.letter}` : String(grade.number));

const parseClass = (value: string) => {
  const [gradeNumber, gradeLetter] = value.split('-');
  return { gradeNumber, gradeLetter: gradeLetter || undefined };
};

// Sinflar ro'yxatidan tanlov: bir nechta harfli parallellar uchun "5-sinf (barchasi)" ham qo'shiladi
function classOptions(classes: ReportClassRow[]) {
  const byNumber = new Map<number, GradeRef[]>();
  for (const c of classes) {
    if (!c.grade) continue;
    const list = byNumber.get(c.grade.number) ?? [];
    list.push(c.grade);
    byNumber.set(c.grade.number, list);
  }
  const options: { value: string; label: string }[] = [];
  for (const [number, grades] of [...byNumber.entries()].sort((a, b) => a[0] - b[0])) {
    const lettered = grades.filter((g) => g.letter);
    if (lettered.length !== 1 || grades.length > 1) {
      options.push({
        value: String(number),
        label: lettered.length > 1 ? `${number}-sinf (barcha parallellar)` : `${number}-sinf`,
      });
    }
    for (const g of lettered) options.push({ value: classValue(g), label: `${g.number}-${g.letter} sinf` });
  }
  return options;
}

// Holat ochilganda bir marta olinadi: sahifa davri o'zgarsa, key bilan qayta o'rnating
export function ReportDownloadDialog({
  open,
  onOpenChange,
  classes,
  days: initialDays,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ReportClassRow[];
  days: ReportPeriod;
}) {
  const options = useMemo(() => classOptions(classes), [classes]);
  const [kind, setKind] = useState<ReportKind>('class-students');
  const [classId, setClassId] = useState<string>(options[0]?.value ?? '');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [days, setDays] = useState<ReportPeriod>(initialDays);
  const { download, pending } = useReportDownload();

  const current = KINDS.find((k) => k.id === kind) ?? KINDS[0];
  const needsClass = !!current.needsClass;
  const classLabel = options.find((o) => o.value === classId)?.label;
  const canDownload = !needsClass || !!classId;

  async function handleDownload() {
    const grade = classId ? parseClass(classId) : { gradeNumber: undefined, gradeLetter: undefined };
    const suffix = grade.gradeNumber ? `-${grade.gradeNumber}${grade.gradeLetter ?? ''}` : '';
    const targets: Record<ReportKind, [string, Record<string, string | number | undefined>, string]> = {
      'class-students': ['/reports/students/export', { days, ...grade }, `oquvchilar${suffix}`],
      'class-journal': ['/reports/classes/journal/export', { days, ...grade }, `test-jurnali${suffix}`],
      overview: ['/reports/overview/export', { days }, 'maktab-hisoboti'],
      students: ['/reports/students/export', { days }, 'oquvchilar'],
      teachers: ['/reports/teachers/export', { days }, 'oqituvchilar'],
    };
    const [path, params, name] = targets[kind];
    await download(path, params, name, format);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-2xl p-5 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg">Hisobotni yuklab olish</DialogTitle>
          <DialogDescription>Qaysi hisobot kerakligini, davrni va fayl turini tanlang.</DialogDescription>
        </DialogHeader>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-medium text-muted-foreground">Hisobot</legend>
          <div role="radiogroup" aria-label="Hisobot turi" className="grid gap-2 sm:grid-cols-2">
            {KINDS.map((k) => {
              const Icon = k.icon;
              const selected = k.id === kind;
              return (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setKind(k.id)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    selected
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:border-primary/40 hover:bg-muted/50'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg',
                      selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">{k.title}</span>
                    <span className="text-[12.5px] leading-snug text-muted-foreground">
                      {k.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {needsClass && (
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted-foreground">Sinf</span>
            {options.length === 0 ? (
              <p className="rounded-xl bg-muted px-3 py-2.5 text-sm text-muted-foreground">
                Sinfi ko&apos;rsatilgan o&apos;quvchilar hali yo&apos;q.
              </p>
            ) : (
              <Select value={classId} onValueChange={(v) => setClassId(v ?? '')} items={options}>
                <SelectTrigger aria-label="Sinf" className="h-11 w-full rounded-xl">
                  <SelectValue placeholder="Sinfni tanlang" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted-foreground">Davr</span>
            <PeriodPills value={days} onChange={setDays} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted-foreground">Fayl turi</span>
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
          </div>
        </div>

        {kind === 'class-journal' && format === 'pdf' && (
          <p className="text-[12.5px] text-muted-foreground">
            Har bir test — alohida ustun. 12 tadan ko&apos;p test bo&apos;lsa, PDF bir nechta jadvalga
            bo&apos;linadi, har birida o&apos;quvchilar ismi takrorlanadi.
          </p>
        )}

        <DialogFooter className="-mx-5 -mb-5 rounded-b-2xl border-t bg-muted/40 px-5 py-4 sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted-foreground">
            {current.title}
            {needsClass && classLabel ? ` · ${classLabel}` : ''} · {FORMAT_LABELS[format]}
          </p>
          <Button onClick={handleDownload} disabled={pending || !canDownload}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
            Yuklab olish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Sinflar jadvalidagi qator uchun: shu sinf natijalari yoki test jurnali, PDF yoki Excel
export function ClassDownloadMenu({ grade, label, days }: { grade: GradeRef; label: string; days: ReportPeriod }) {
  const { download, pending } = useReportDownload();
  const params = { days, gradeNumber: grade.number, gradeLetter: grade.letter ?? undefined };
  const suffix = `-${grade.number}${grade.letter ?? ''}`;
  const items: { path: string; name: string; title: string }[] = [
    { path: '/reports/students/export', name: `oquvchilar${suffix}`, title: 'Sinf natijalari' },
    { path: '/reports/classes/journal/export', name: `test-jurnali${suffix}`, title: 'Test jurnali' },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" disabled={pending} />}
        aria-label={`${label} sinf hisobotini yuklab olish`}
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map((item, i) => (
          <DropdownMenuGroup key={item.path}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel>
              {item.title} — {label} sinf
            </DropdownMenuLabel>
            {(['pdf', 'xlsx'] as const).map((format) => (
              <DropdownMenuItem
                key={format}
                onClick={() => download(item.path, params, item.name, format)}
                className="gap-2 px-2 py-2"
              >
                <FormatIcon format={format} />
                {FORMAT_LABELS[format]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
