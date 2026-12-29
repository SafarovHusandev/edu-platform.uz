'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Crown, Loader2, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  aiErrorInfo,
  isAbortError,
  useGenerateBoardLesson,
  type AiErrorInfo,
} from '@/hooks/use-board-lessons';
import { TOOL_USAGE_KEY, isPremiumRequired, useToolUsage } from '@/hooks/use-tool-usage';
import { formatDate } from '@/lib/format';
import { notifyPremiumRequired } from '@/lib/notify-premium';
import { LESSON_LIMITS, LESSON_SUBJECTS } from '@/lib/board-lesson';
import { cn } from '@/lib/utils';
import type { BoardLessonDraft } from '@/types/board-lesson';

const SLIDE_COUNTS = [
  { n: 4, hint: 'qisqa' },
  { n: 6, hint: "o'rtacha" },
  { n: 8, hint: 'batafsil' },
];
const EXERCISE_COUNTS = [
  { n: 5, hint: 'tezkor' },
  { n: 8, hint: "o'rtacha" },
  { n: 10, hint: "ko'p" },
];
// Mavzu bo'sh bo'lsa — bosilganda maydonga yoziladigan namunalar
const TOPIC_EXAMPLES = ['Oddiy kasrlar', 'Fotosintez', 'Amir Temur davlati', 'Present Simple', 'Suvning aylanishi'];
// Qo'shimcha istak uchun tayyor iboralar (bosilganda qo'shiladi / olib tashlanadi)
const NOTE_IDEAS = [
  "Hayotiy misollar ko'proq bo'lsin",
  'Oddiy tilda tushuntirilsin',
  "Mashqlar qiyinroq bo'lsin",
  "Qiziqarli faktlar qo'shilsin",
];
const GRADES = Array.from({ length: 11 }, (_, i) => i + 1);
const NOTES_MAX = 300;
const TOPIC_MIN = 3;
const GRADE_STORAGE_KEY = 'st-ai-grade';

// Kutish paytida almashib turadigan yozuvlar (AI 2 daqiqagacha ishlashi mumkin)
const STEPS = [
  'Mavzu tahlil qilinmoqda...',
  'Slaydlar yozilmoqda...',
  'Misollar tanlanmoqda...',
  'Mashqlar tuzilmoqda...',
  'Oxirgi tekshiruv...',
];

const chip =
  'flex h-10 min-w-10 items-center justify-center rounded-xl border-2 px-3 text-sm font-semibold transition-colors disabled:opacity-50';

// O'qituvchining oxirgi tanlagan sinfi
function readStoredGrade() {
  try {
    const value = Number(window.localStorage.getItem(GRADE_STORAGE_KEY));
    return Number.isInteger(value) && value >= 1 && value <= 11 ? value : null;
  } catch {
    return null;
  }
}

function storeGrade(grade: number) {
  try {
    window.localStorage.setItem(GRADE_STORAGE_KEY, String(grade));
  } catch {
    // localStorage yopiq bo'lsa — shunchaki eslab qolinmaydi
  }
}

// Nusxalangan dars nomidagi "(nusxa)" AI mavzusiga aralashmasin
function withoutCopySuffix(title: string) {
  return title.replace(/(\s*\(nusxa\))+\s*$/i, '');
}

export interface AiRequestedCounts {
  slideCount: number;
  exerciseCount: number;
}

function Optional() {
  return <span className="font-normal text-muted-foreground">· ixtiyoriy</span>;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-destructive">{message}</p>;
}

export function AiGenerateDialog({
  open,
  onOpenChange,
  initialTopic,
  initialGrade,
  initialSubject,
  onGenerated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTopic?: string;
  initialGrade?: number | null;
  initialSubject?: string;
  onGenerated: (draft: BoardLessonDraft, requested: AiRequestedCounts) => void;
}) {
  const generate = useGenerateBoardLesson();
  const queryClient = useQueryClient();
  // Standart tarifda oylik bepul AI darslar (premium/admin — null)
  const { data: usage } = useToolUsage();
  const freeLeft = usage && !usage.unlimited ? (usage.tools.ai_lesson?.remaining ?? null) : null;
  const limitReached = freeLeft === 0;
  const abortRef = useRef<AbortController | null>(null);
  const [topic, setTopic] = useState(() => withoutCopySuffix(initialTopic ?? ''));
  const [grade, setGrade] = useState<number | null>(
    () => initialGrade ?? (typeof window === 'undefined' ? null : readStoredGrade())
  );
  const [subject, setSubject] = useState(initialSubject ?? '');
  const [slideCount, setSlideCount] = useState(6);
  const [exerciseCount, setExerciseCount] = useState(5);
  const [notes, setNotes] = useState('');
  const [withImages, setWithImages] = useState(true);
  const [error, setError] = useState<AiErrorInfo | null>(null);
  const [step, setStep] = useState(0);

  const pending = generate.isPending;
  const fields = error?.fields ?? {};

  useEffect(() => {
    if (!pending) return;
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 15000);
    return () => window.clearInterval(id);
  }, [pending]);

  // Oyna yopilsa / komponent o'chsa — davom etayotgan so'rov to'xtatiladi
  useEffect(() => () => abortRef.current?.abort(), []);

  const topicTooShort = topic.trim().length < TOPIC_MIN;
  const canSubmit = !topicTooShort && !!grade && !pending && !limitReached;
  // "Yaratish" nega o'chiqligini ko'rsatish uchun
  const missing = [topicTooShort && 'mavzuni yozing', !grade && 'sinfni tanlang'].filter(Boolean).join(' va ');

  function toggleNote(idea: string) {
    const parts = notes
      .split(/\s*;\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const next = parts.includes(idea) ? parts.filter((p) => p !== idea) : [...parts, idea];
    setNotes(next.join('; ').slice(0, NOTES_MAX));
    clearField('notes');
  }

  function clearField(field: string) {
    if (error?.fields[field]) setError({ ...error, fields: { ...error.fields, [field]: '' } });
  }

  function submit() {
    if (!canSubmit || !grade) return;
    setError(null);
    setStep(0);
    storeGrade(grade);
    const controller = new AbortController();
    abortRef.current = controller;
    const requested = { slideCount, exerciseCount };
    generate.mutate(
      {
        body: {
          topic: topic.trim(),
          grade,
          subject: subject.trim() || undefined,
          slideCount,
          exerciseCount,
          notes: notes.trim() || undefined,
          withImages,
        },
        signal: controller.signal,
      },
      {
        onSuccess: (draft) => onGenerated(draft, requested),
        onError: (e) => {
          if (isAbortError(e)) return;
          if (isPremiumRequired(e)) {
            notifyPremiumRequired(e.message);
            return;
          }
          const info = aiErrorInfo(e);
          setError(info);
          toast.error(info.message);
        },
        onSettled: () => {
          if (abortRef.current === controller) abortRef.current = null;
          queryClient.invalidateQueries({ queryKey: TOOL_USAGE_KEY });
        },
      }
    );
  }

  function cancel() {
    abortRef.current?.abort();
    abortRef.current = null;
    generate.reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && pending) cancel();
        onOpenChange(v);
      }}
    >
      <DialogContent className={cn('sm:max-w-xl', !pending && 'md:max-w-[min(56rem,calc(100%-2rem))] md:gap-5 md:p-6')}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" /> AI bilan dars tuzish
          </DialogTitle>
          <DialogDescription>
            Mavzu va sinfni yozing — AI slaydlar va mashqlarni tayyorlaydi. Natijani tekshirib, o&apos;zingiz
            saqlaysiz.
          </DialogDescription>
        </DialogHeader>

        {pending ? (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <span className="relative flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Wand2 className="size-8 animate-pulse" />
              <Loader2 className="absolute -right-2 -top-2 size-6 animate-spin" />
            </span>
            <p key={step} className="live-pop-in font-heading text-lg font-semibold">
              {STEPS[step]}
            </p>
            <p className="text-sm text-muted-foreground">
              AI dars tayyorlamoqda... Bu 2 daqiqagacha vaqt olishi mumkin
            </p>
            <Button variant="outline" onClick={cancel} className="mt-2">
              Bekor qilish
            </Button>
          </div>
        ) : (
          <div
            className="-mx-1 grid max-h-[calc(100svh-17rem)] gap-4 overflow-y-auto p-1 md:max-h-[calc(100svh-14rem)] md:grid-cols-2 md:gap-8"
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit();
            }}
          >
            {/* Nima haqida */}
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-topic">
                  Mavzu <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="ai-topic"
                  value={topic}
                  maxLength={LESSON_LIMITS.titleMax}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    clearField('topic');
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && submit()}
                  placeholder="Masalan: Oddiy kasrlarni qo'shish"
                  className="h-11 text-base"
                  aria-invalid={!!fields.topic || undefined}
                  autoFocus
                />
                {!topic.trim() && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    Namuna:
                    {TOPIC_EXAMPLES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => {
                          setTopic(example);
                          clearField('topic');
                        }}
                        className="rounded-full bg-muted px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                )}
                <FieldError
                  message={
                    fields.topic ||
                    (topic.trim() && topicTooShort ? `Kamida ${TOPIC_MIN} ta belgi yozing` : undefined)
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label id="ai-grade-label">
                  Sinf <span className="text-destructive">*</span>
                </Label>
                <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11 md:grid-cols-6" role="radiogroup" aria-labelledby="ai-grade-label">
                  {GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={grade === g}
                      onClick={() => {
                        setGrade(g);
                        clearField('grade');
                      }}
                      className={cn(chip, grade === g ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <FieldError message={fields.grade} />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-subject">
                  Fan <Optional />
                </Label>
                <Input
                  id="ai-subject"
                  value={subject}
                  maxLength={LESSON_LIMITS.subjectMax}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    clearField('subject');
                  }}
                  placeholder="Fan nomini yozing yoki pastdan tanlang"
                  className="h-11 text-base"
                  aria-invalid={!!fields.subject || undefined}
                />
                <div className="flex flex-wrap gap-1.5">
                  {LESSON_SUBJECTS.map((name) => {
                    const on = subject.trim().toLowerCase() === name.toLowerCase();
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          setSubject(on ? '' : name);
                          clearField('subject');
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                          on ? 'border-primary bg-primary-soft text-primary' : 'border-input hover:border-primary/40'
                        )}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
                <FieldError message={fields.subject} />
              </div>
            </div>

            {/* Qanday bo'lsin */}
            <div className="flex min-w-0 flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Slaydlar soni</Label>
                  <div className="flex gap-1.5">
                    {SLIDE_COUNTS.map(({ n, hint }) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={slideCount === n}
                        onClick={() => {
                          setSlideCount(n);
                          clearField('slideCount');
                        }}
                        className={cn(
                          chip,
                          'h-auto flex-1 flex-col gap-0 py-1.5',
                          slideCount === n ? 'border-primary bg-primary-soft text-primary' : 'border-input'
                        )}
                      >
                        <span className="text-base">{n}</span>
                        <span className="text-[11px] font-medium opacity-70">{hint}</span>
                      </button>
                    ))}
                  </div>
                  <FieldError message={fields.slideCount} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Mashqlar soni</Label>
                  <div className="flex gap-1.5">
                    {EXERCISE_COUNTS.map(({ n, hint }) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={exerciseCount === n}
                        onClick={() => {
                          setExerciseCount(n);
                          clearField('exerciseCount');
                        }}
                        className={cn(
                          chip,
                          'h-auto flex-1 flex-col gap-0 py-1.5',
                          exerciseCount === n ? 'border-primary bg-primary-soft text-primary' : 'border-input'
                        )}
                      >
                        <span className="text-base">{n}</span>
                        <span className="text-[11px] font-medium opacity-70">{hint}</span>
                      </button>
                    ))}
                  </div>
                  <FieldError message={fields.exerciseCount} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-input px-3.5 py-3">
                <Label htmlFor="ai-images" className="flex flex-col items-start gap-0.5">
                  Rasmlar qo&apos;shilsin
                  <span className="text-xs font-normal text-muted-foreground">
                    Mos surat topilgan slaydlarga qo&apos;yiladi, keyin almashtirishingiz mumkin
                  </span>
                </Label>
                <Switch id="ai-images" checked={withImages} onCheckedChange={setWithImages} />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ai-notes">
                    Qo&apos;shimcha istak <Optional />
                  </Label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {notes.length}/{NOTES_MAX}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {NOTE_IDEAS.map((idea) => {
                    const on = notes.split(/\s*;\s*/).includes(idea);
                    return (
                      <button
                        key={idea}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleNote(idea)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                          on ? 'border-primary bg-primary-soft text-primary' : 'border-input hover:border-primary/40'
                        )}
                      >
                        {on ? '✓ ' : '+ '}
                        {idea}
                      </button>
                    );
                  })}
                </div>
                <Textarea
                  id="ai-notes"
                  value={notes}
                  maxLength={NOTES_MAX}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    clearField('notes');
                  }}
                  rows={3}
                  placeholder="O'zingiz yozing yoki yuqoridan tanlang"
                  aria-invalid={!!fields.notes || undefined}
                />
                <FieldError message={fields.notes} />
              </div>
            </div>
          </div>
        )}

        {/* Xato aylantiriladigan qismdan tashqarida — doim ko'rinadi */}
        {!pending && error && (
          <div
            className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive"
            role="alert"
          >
            <span className="min-w-0 flex-1">{error.message}</span>
            {error.retryable && (
              <Button size="sm" variant="outline" onClick={submit} disabled={!canSubmit}>
                <RotateCcw className="size-3.5" /> Qayta urinish
              </Button>
            )}
          </div>
        )}

        {!pending && (
          <DialogFooter className="items-center sm:justify-between md:-mx-6 md:-mb-6 md:px-6">
            <p className="text-sm text-muted-foreground">
              {limitReached && usage ? (
                <>
                  Bu oygi {usage.limit} ta bepul AI dars tugadi. {formatDate(usage.resetsAt)} kuni yangilanadi
                </>
              ) : missing ? (
                <>Yaratish uchun {missing}</>
              ) : (
                <>
                  {slideCount} slayd + {exerciseCount} mashq · ~1–2 daqiqa
                  {freeLeft !== null && usage && (
                    <span className="font-semibold text-foreground">
                      {' '}
                      · Bu oy {freeLeft}/{usage.limit} bepul
                    </span>
                  )}
                </>
              )}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Bekor qilish
              </Button>
              {limitReached ? (
                <Button render={<Link href="/premium" />}>
                  <Crown className="size-4" /> Premium olish
                </Button>
              ) : (
                <Button onClick={submit} disabled={!canSubmit} title="Ctrl+Enter">
                  <Sparkles className="size-4" /> Yaratish
                </Button>
              )}
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
