'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Dumbbell,
  Loader2,
  Pencil,
  Play,
  Plus,
  Presentation,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { QuestionEditorCard } from '@/components/live-quiz/question-editor-card';
import { SlideEditorCard } from '@/components/board-lesson/slide-editor-card';
import { LessonBackdrop, SlideView } from '@/components/board-lesson/slide-view';
import { ExerciseView } from '@/components/board-lesson/exercise-view';
import { AiGenerateDialog, type AiRequestedCounts } from '@/components/board-lesson/ai-generate-dialog';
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
import { uploadBoardLessonImage, useSaveBoardLesson } from '@/hooks/use-board-lessons';
import { useUnsavedChangesWarning } from '@/hooks/use-unsaved-changes';
import {
  LESSON_LIMITS,
  LESSON_THEMES,
  LESSON_THEME_KEYS,
  exerciseToQuestion,
  newSlide,
  normalizeDraft,
  parseLessonValidation,
  questionToExercise,
  sanitizeSlide,
  validateExercises,
  validateSlides,
  LESSON_SUBJECTS as SUBJECTS,
} from '@/lib/board-lesson';
import { newQuestion } from '@/lib/live-quiz';
import { isRichTextEmpty } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import type { BoardLesson, BoardLessonDraft, BoardLessonSlide, LessonThemeKey } from '@/types/board-lesson';
import type { LiveQuizQuestion } from '@/types/live-quiz';

interface SlideItem {
  key: string;
  slide: BoardLessonSlide;
}
interface ExerciseItem {
  key: string;
  question: LiveQuizQuestion;
}

let keySeq = 0;
const nextKey = (prefix: string) => `${prefix}${++keySeq}`;

// Pastki paneldagi bo'limga o'tish tugmalari
const jump =
  'flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 transition-colors hover:bg-muted hover:text-foreground';

const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));


// Bo'lim sarlavhasi: qadam raqami, nomi, izoh va o'ng tomondagi amallar
function StepHeading({
  step,
  title,
  count,
  hint,
  actions,
}: {
  step: number;
  title: string;
  count?: string;
  hint?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-sm font-bold text-primary-foreground">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-semibold leading-8">
            {title}
            {count && <span className="ml-1.5 text-base font-medium text-muted-foreground">{count}</span>}
          </h2>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

function Optional() {
  return <span className="font-normal text-muted-foreground">· ixtiyoriy</span>;
}

function omitKey<T>(record: Record<string, T>, key: string) {
  const next = { ...record };
  delete next[key];
  return next;
}

function scrollToCard(id: string, block: ScrollLogicalPosition = 'center') {
  window.requestAnimationFrame(() =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block })
  );
}

type Preview = { kind: 'slide' | 'exercise'; index: number } | null;

// AI qoralamasi muharrirga tushgach: so'ralgan va olingan sonlar (banner uchun)
type AiDraftNotice = { slides: number; exercises: number; images: number } & AiRequestedCounts;

export function BoardLessonEditor({ lesson, autoOpenAi }: { lesson?: BoardLesson; autoOpenAi?: boolean }) {
  const router = useRouter();
  const save = useSaveBoardLesson();

  const [title, setTitle] = useState(lesson?.title ?? '');
  const [subject, setSubject] = useState(lesson?.subject ?? '');
  const [grade, setGrade] = useState(lesson?.grade ? String(lesson.grade) : 'none');
  const [description, setDescription] = useState(lesson?.description ?? '');
  const [theme, setTheme] = useState<LessonThemeKey>(lesson?.theme ?? 'ocean');
  const [slides, setSlides] = useState<SlideItem[]>(() =>
    lesson?.slides?.length
      ? lesson.slides.map((slide) => ({ key: nextKey('s'), slide: { ...slide } }))
      : [{ key: nextKey('s'), slide: newSlide() }]
  );
  const [exercises, setExercises] = useState<ExerciseItem[]>(() =>
    lesson?.exercises?.length
      ? lesson.exercises.map((e) => ({ key: nextKey('e'), question: exerciseToQuestion(e) }))
      : [{ key: nextKey('e'), question: newQuestion() }]
  );
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const keys = [...slides, ...exercises].map((i) => i.key);
    return keys.length <= 4 ? new Set(keys) : new Set();
  });
  // Tayyor darsda ma'lumotlar bitta qatorga yig'iladi — slaydlar birinchi ekranda ko'rinsin
  const [infoOpen, setInfoOpen] = useState(!lesson);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview>(null);
  const [previewRound, setPreviewRound] = useState(0);
  // Ro'yxatdagi "AI bilan yaratish" tugmasi /new?ai=1 ga olib keladi
  const [aiOpen, setAiOpen] = useState(!!autoOpenAi && !lesson);
  const [aiNotice, setAiNotice] = useState<AiDraftNotice | null>(null);
  // AI natijasi mavjud kontent ustiga yozilishidan oldin tasdiq
  const [pendingDraft, setPendingDraft] = useState<{ draft: BoardLessonDraft; requested: AiRequestedCounts } | null>(
    null
  );

  // Muharrirda hali hech narsa yozilmagan (yangi darsning bo'sh holati)
  const isBlank =
    !title.trim() &&
    slides.every((i) => !i.slide.title.trim() && isRichTextEmpty(i.slide.body) && !i.slide.image) &&
    exercises.every((i) => isRichTextEmpty(i.question.text));

  function applyDraft(draft: BoardLessonDraft, requested: AiRequestedCounts) {
    const d = normalizeDraft(draft);
    if (!d.slides.length && !d.exercises.length) {
      toast.error("AI bo'sh natija qaytardi. Mavzuni aniqroq yozib, qayta urinib ko'ring");
      return;
    }
    const images = d.slides.filter((s) => s.image).length;
    if (d.title) setTitle(d.title);
    if (d.subject) setSubject(d.subject);
    if (d.grade) setGrade(String(d.grade));
    if (d.description) setDescription(d.description);
    if (d.theme) setTheme(d.theme);
    const slideItems = d.slides.map((slide) => ({ key: nextKey('s'), slide }));
    const exerciseItems = d.exercises.map((e) => ({ key: nextKey('e'), question: exerciseToQuestion(e) }));
    setSlides(slideItems);
    setExercises(exerciseItems);
    // Ko'rib chiqish oson bo'lsin: birinchi slayd va birinchi mashq ochiq
    setExpanded(new Set([slideItems[0]?.key, exerciseItems[0]?.key].filter(Boolean) as string[]));
    setErrors({});
    setTitleError(null);
    setAiNotice({ ...requested, slides: d.slides.length, exercises: d.exercises.length, images });
    touch();
    toast.success(`Tayyor: ${d.slides.length} ta slayd, ${d.exercises.length} ta mashq`, {
      description: images
        ? `${images} ta slaydga rasm qo'yildi. Tekshirib chiqing va saqlang`
        : "Tekshirib chiqing, kerak bo'lsa rasm qo'shing va saqlang",
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function onGenerated(draft: BoardLessonDraft, requested: AiRequestedCounts) {
    setAiOpen(false);
    if (isBlank) applyDraft(draft, requested);
    else setPendingDraft({ draft, requested });
  }

  useUnsavedChangesWarning(dirty);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const canAddSlide = slides.length < LESSON_LIMITS.slidesMax;
  const canAddExercise = exercises.length < LESSON_LIMITS.exercisesMax;

  function touch() {
    setDirty(true);
    setFormError(null);
  }

  function clearError(key: string) {
    if (errors[key]) setErrors((e) => omitKey(e, key));
  }

  function toggle(key: string) {
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // ---- Slaydlar ----
  function updateSlide(key: string, patch: Partial<BoardLessonSlide>) {
    setSlides((list) => list.map((i) => (i.key === key ? { ...i, slide: { ...i.slide, ...patch } } : i)));
    clearError(key);
    touch();
  }
  function addSlide() {
    if (!canAddSlide) return;
    const item = { key: nextKey('s'), slide: newSlide() };
    setSlides((list) => [...list, item]);
    setExpanded((s) => new Set(s).add(item.key));
    touch();
    scrollToCard(`ls-${item.key}`);
  }
  function duplicateSlide(index: number) {
    if (!canAddSlide) return;
    const copy = { key: nextKey('s'), slide: { ...slides[index].slide, _id: undefined } };
    setSlides((list) => [...list.slice(0, index + 1), copy, ...list.slice(index + 1)]);
    setExpanded((s) => new Set(s).add(copy.key));
    touch();
  }

  // ---- Mashqlar ----
  function updateExercise(key: string, patch: Partial<LiveQuizQuestion>) {
    setExercises((list) =>
      list.map((i) => (i.key === key ? { ...i, question: { ...i.question, ...patch } } : i))
    );
    clearError(key);
    touch();
  }
  function addExercise() {
    if (!canAddExercise) return;
    const item = { key: nextKey('e'), question: newQuestion() };
    setExercises((list) => [...list, item]);
    setExpanded((s) => new Set(s).add(item.key));
    touch();
    scrollToCard(`lq-${item.key}`);
  }
  function duplicateExercise(index: number) {
    if (!canAddExercise) return;
    const source = exercises[index].question;
    const copy = { key: nextKey('e'), question: { ...source, _id: undefined, options: [...source.options] } };
    setExercises((list) => [...list.slice(0, index + 1), copy, ...list.slice(index + 1)]);
    setExpanded((s) => new Set(s).add(copy.key));
    touch();
  }

  function onDragEnd<T extends { key: string }>(setter: React.Dispatch<React.SetStateAction<T[]>>) {
    return (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      setter((list) => {
        const from = list.findIndex((i) => i.key === active.id);
        const to = list.findIndex((i) => i.key === over.id);
        return arrayMove(list, from, to);
      });
      touch();
    };
  }

  // Indeks bo'yicha xatolarni kartalarga bog'lab, birinchisiga scroll
  function showErrors(slideErrors: Record<number, string[]>, exerciseErrors: Record<number, string[]>) {
    const byKey: Record<string, string[]> = {};
    let firstId: string | null = null;
    slides.forEach((item, i) => {
      if (slideErrors[i]) {
        byKey[item.key] = slideErrors[i];
        firstId ??= `ls-${item.key}`;
      }
    });
    exercises.forEach((item, i) => {
      if (exerciseErrors[i]) {
        byKey[item.key] = exerciseErrors[i];
        firstId ??= `lq-${item.key}`;
      }
    });
    setErrors(byKey);
    const keys = Object.keys(byKey);
    if (keys.length) setExpanded((s) => new Set([...s, ...keys]));
    if (firstId) scrollToCard(firstId);
    return keys.length;
  }

  function submit() {
    setTitleError(null);
    setFormError(null);
    if (!title.trim()) {
      setTitleError('Dars mavzusini kiriting');
      setInfoOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!slides.length && !exercises.length) {
      setFormError("Kamida bitta slayd yoki mashq qo'shing");
      return;
    }
    if (showErrors(validateSlides(slides.map((i) => i.slide)), validateExercises(exercises.map((i) => i.question))) > 0) {
      toast.error("Xatolarni to'g'rilang");
      return;
    }
    setErrors({});

    save.mutate(
      {
        id: lesson?._id,
        title: title.trim(),
        subject: subject.trim() || undefined,
        grade: grade === 'none' ? null : Number(grade),
        description: description.trim() || undefined,
        theme,
        slides: slides.map((i) => sanitizeSlide(i.slide)),
        exercises: exercises.map((i) => questionToExercise(i.question)),
      },
      {
        onSuccess: (saved) => {
          setDirty(false);
          setAiNotice(null);
          toast.success('Dars saqlandi');
          if (!lesson) router.replace(`/super-teacher/lessons/${saved._id}/edit`);
        },
        onError: (error) => {
          const parsed = parseLessonValidation(error);
          if (parsed) {
            const count = showErrors(parsed.slides, parsed.exercises);
            if (Object.keys(parsed.fields).length) setInfoOpen(true);
            if (parsed.fields.title) setTitleError(parsed.fields.title);
            const other = Object.entries(parsed.fields)
              .filter(([field]) => field !== 'title')
              .map(([, message]) => message);
            if (other.length) setFormError(other.join('. '));
            toast.error(count ? "Xatolarni to'g'rilang" : "Ma'lumotlarni tekshiring");
            return;
          }
          toast.error(error instanceof Error ? error.message : 'Saqlashda xatolik');
        },
      }
    );
  }

  function startOnBoard() {
    if (!lesson) return;
    if (dirty) {
      toast.error("Avval o'zgarishlarni saqlang");
      return;
    }
    router.push(`/super-teacher/board/lesson/${lesson._id}`);
  }

  // Yangi bo'sh darsda katta AI banneri ko'rinadi — sarlavhadagi tugma takrorlanmaydi
  const showAiBanner = !lesson && isBlank;

  // Ctrl+S / Cmd+S — saqlash (submit har renderda yangilanadi)
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function setAllExpanded(keys: string[], open: boolean) {
    setExpanded((s) => {
      const next = new Set(s);
      keys.forEach((k) => (open ? next.add(k) : next.delete(k)));
      return next;
    });
  }

  function expandAllButton(keys: string[]) {
    if (keys.length < 2) return null;
    const allOpen = keys.every((k) => expanded.has(k));
    return (
      <Button variant="ghost" size="sm" onClick={() => setAllExpanded(keys, !allOpen)}>
        {allOpen ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}
        {allOpen ? "Hammasini yig'ish" : 'Hammasini yoyish'}
      </Button>
    );
  }

  const previewCount = preview?.kind === 'slide' ? slides.length : exercises.length;
  const movePreview = (delta: number) => {
    setPreview((p) => (p ? { ...p, index: Math.min(previewCount - 1, Math.max(0, p.index + delta)) } : p));
    setPreviewRound((r) => r + 1);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-24">
      <PageHeader
        title={lesson ? 'Darsni tahrirlash' : 'Yangi dars'}
        backHref={'/super-teacher/lessons'}
        breadcrumbs={[
          { label: 'Super-ustoz', href: '/super-teacher' },
          { label: 'Interaktiv dars', href: '/super-teacher/lessons' },
          { label: lesson ? lesson.title : 'Yangi' },
        ]}
        className="mb-0"
        actions={
          !showAiBanner && (
            <Button size="lg" variant="outline" onClick={() => setAiOpen(true)}>
              <Sparkles className="size-4 text-primary" /> AI bilan yaratish
            </Button>
          )
        }
      />

      {aiNotice && (
        <div className="flex items-start gap-3 rounded-[20px] border border-primary/30 bg-primary-soft px-4 py-3.5">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-semibold text-foreground">AI qoralamasi — tekshirib, keyin saqlang</p>
            <p className="text-sm text-muted-foreground">
              Faktlar va to&apos;g&apos;ri javoblarni ko&apos;zdan kechiring.{' '}
              {aiNotice.images
                ? `${aiNotice.images} ta slaydga rasm avtomatik tanlandi (Pixabay) — mavzuga mosligini tekshiring, kerak bo'lsa almashtiring.`
                : "Slaydlarga rasmni qo'lda qo'shishingiz mumkin."}
            </p>
            {(aiNotice.slides < aiNotice.slideCount || aiNotice.exercises < aiNotice.exerciseCount) && (
              <p className="flex items-center gap-1.5 text-sm font-medium text-gold-foreground">
                <AlertTriangle className="size-4 shrink-0" />
                {[
                  aiNotice.slides < aiNotice.slideCount &&
                    `AI ${aiNotice.slideCount} ta o'rniga ${aiNotice.slides} ta slayd tuzdi`,
                  aiNotice.exercises < aiNotice.exerciseCount &&
                    `AI ${aiNotice.exerciseCount} ta o'rniga ${aiNotice.exercises} ta mashq tuzdi`,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Yopish" onClick={() => setAiNotice(null)}>
            <X className="size-4" />
          </Button>
        </div>
      )}

      {showAiBanner && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="group flex items-center gap-4 rounded-[20px] bg-gradient-to-br from-[#3B1E8C] via-[#5B3BD1] to-[#1559C9] p-5 text-left text-white shadow-lg transition-transform active:scale-[0.99]"
        >
          <span className="lesson-bob flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <Sparkles className="size-7" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-heading text-xl font-bold">AI bilan bir daqiqada tayyorlang</span>
            <span className="text-sm text-white/85">
              Mavzu va sinfni yozing — slaydlar va mustahkamlash mashqlari avtomatik tuziladi
            </span>
          </span>
          <span className="hidden rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#3B1E8C] sm:block">
            Boshlash
          </span>
        </button>
      )}

      {/* Asosiy ma'lumotlar */}
      {infoOpen ? (
      <div id="bl-info" className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-4 sm:p-5">
        <StepHeading
          step={1}
          title="Asosiy ma'lumotlar"
          actions={
            lesson && (
              <Button variant="ghost" size="sm" aria-expanded onClick={() => setInfoOpen(false)}>
                <ChevronDown className="size-4 rotate-180" /> Yig&apos;ish
              </Button>
            )
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bl-title">
                Mavzu <span className="text-destructive">*</span>
              </Label>
              <Input
                id="bl-title"
                value={title}
                maxLength={LESSON_LIMITS.titleMax}
                aria-invalid={!!titleError}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTitleError(null);
                  touch();
                }}
                placeholder="Masalan: Oddiy kasrlar"
                className="h-11 text-base"
              />
              {titleError && <p className="text-sm text-destructive">{titleError}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="bl-desc">
                  Qisqa tavsif <Optional />
                </Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {description.length}/{LESSON_LIMITS.descriptionMax}
                </span>
              </div>
              <Textarea
                id="bl-desc"
                value={description}
                maxLength={LESSON_LIMITS.descriptionMax}
                onChange={(e) => {
                  setDescription(e.target.value);
                  touch();
                }}
                rows={2}
                placeholder="Doskadagi muqovada ko'rinadi"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bl-subject">
              Fan <Optional />
            </Label>
            <Input
              id="bl-subject"
              value={subject}
              maxLength={LESSON_LIMITS.subjectMax}
              onChange={(e) => {
                setSubject(e.target.value);
                touch();
              }}
              placeholder="Fan nomini yozing yoki pastdan tanlang"
              className="h-11 text-base"
            />
            <div className="flex flex-wrap gap-1.5">
              {SUBJECTS.map((name) => {
                const on = subject.trim().toLowerCase() === name.toLowerCase();
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setSubject(on ? '' : name);
                      touch();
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
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label id="bl-grade-label">
            Sinf <Optional />
          </Label>
          <div role="radiogroup" aria-labelledby="bl-grade-label" className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {['none', ...GRADES].map((value) => {
              const on = grade === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={value === 'none' ? 'Sinf tanlanmagan' : `${value}-sinf`}
                  onClick={() => {
                    setGrade(value);
                    touch();
                  }}
                  className={cn(
                    'h-10 rounded-xl border text-sm font-semibold tabular-nums transition-colors',
                    on
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-card hover:border-primary/40'
                  )}
                >
                  {value === 'none' ? '—' : value}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Rang mavzusi</Label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {LESSON_THEME_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTheme(key);
                  touch();
                }}
                aria-pressed={theme === key}
                className={cn(
                  'flex h-11 items-center rounded-xl px-3 text-left text-sm font-bold text-white ring-offset-2 ring-offset-background transition-[box-shadow,transform] active:scale-[0.97]',
                  LESSON_THEMES[key].gradient,
                  theme === key ? 'ring-[3px] ring-primary' : 'opacity-85 hover:opacity-100'
                )}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  {LESSON_THEMES[key].label}
                  {theme === key && (
                    <span className="flex size-5 items-center justify-center rounded-full bg-white text-primary">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setInfoOpen(true)}
          className="group flex items-center gap-3 rounded-[20px] border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 sm:gap-4 sm:p-4"
        >
          <span
            className={cn(
              'flex size-12 shrink-0 items-center justify-center rounded-xl font-heading text-lg font-bold text-white',
              LESSON_THEMES[theme].gradient
            )}
          >
            1
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-heading text-lg font-semibold">{title || 'Mavzu kiritilmagan'}</span>
            <span className="block truncate text-sm text-muted-foreground">
              {[subject.trim(), grade !== 'none' && `${grade}-sinf`, description.trim()].filter(Boolean).join(' · ') ||
                "Fan, sinf va tavsif qo'shing"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-primary">
            <Pencil className="size-4" /> <span className="hidden sm:inline">O&apos;zgartirish</span>
          </span>
        </button>
      )}

      {/* Slaydlar */}
      <div id="bl-slides" className="scroll-mt-24 pt-2">
        <StepHeading
          step={2}
          title="Mavzu slaydlari"
          count={`${slides.length}/${LESSON_LIMITS.slidesMax}`}
          hint="Mavzuni doskada bosqichma-bosqich tushuntirish. Tartibni sudrab o'zgartirish mumkin."
          actions={expandAllButton(slides.map((i) => i.key))}
        />
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd(setSlides)}>
        <SortableContext items={slides.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3">
            {slides.map((item, index) => (
              <SlideEditorCard
                key={item.key}
                id={item.key}
                index={index}
                slide={item.slide}
                errors={errors[item.key]}
                collapsed={!expanded.has(item.key)}
                canDuplicate={canAddSlide}
                lessonGrade={grade === 'none' ? null : Number(grade)}
                lessonSubject={subject}
                onToggleCollapse={() => toggle(item.key)}
                onChange={(patch) => updateSlide(item.key, patch)}
                onDuplicate={() => duplicateSlide(index)}
                onRemove={() => {
                  setSlides((list) => list.filter((i) => i.key !== item.key));
                  clearError(item.key);
                  touch();
                }}
                onPreview={() => setPreview({ kind: 'slide', index })}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <Button
        variant="outline"
        size="lg"
        className="h-14 border-2 border-dashed text-base"
        disabled={!canAddSlide}
        onClick={addSlide}
      >
        <Plus className="size-5" /> Slayd qo&apos;shish
      </Button>

      {/* Mashqlar */}
      <div id="bl-exercises" className="scroll-mt-24 pt-4">
        <StepHeading
          step={3}
          title="Mustahkamlash mashqlari"
          count={`${exercises.length}/${LESSON_LIMITS.exercisesMax}`}
          hint="Mavzudan keyin doskada o'quvchilar chiqib javobni bosadi. To'g'ri javobga konfetti va yulduzlar beriladi."
          actions={expandAllButton(exercises.map((i) => i.key))}
        />
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd(setExercises)}>
        <SortableContext items={exercises.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3">
            {exercises.map((item, index) => (
              <QuestionEditorCard
                key={item.key}
                id={item.key}
                index={index}
                question={item.question}
                errors={errors[item.key]}
                collapsed={!expanded.has(item.key)}
                canDuplicate={canAddExercise}
                onToggleCollapse={() => toggle(item.key)}
                onChange={(patch) => updateExercise(item.key, patch)}
                onDuplicate={() => duplicateExercise(index)}
                onRemove={() => {
                  setExercises((list) => list.filter((i) => i.key !== item.key));
                  clearError(item.key);
                  touch();
                }}
                onPreview={() => {
                  setPreviewRound((r) => r + 1);
                  setPreview({ kind: 'exercise', index });
                }}
                hideTiming
                upload={uploadBoardLessonImage}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <Button
        variant="outline"
        size="lg"
        className="h-14 border-2 border-dashed text-base"
        disabled={!canAddExercise}
        onClick={addExercise}
      >
        <Plus className="size-5" /> Mashq qo&apos;shish
      </Button>

      {formError && (
        <div className="flex items-start gap-3 rounded-2xl bg-destructive-soft p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {formError}
        </div>
      )}

      {/* Saqlash paneli — doim ko'rinadi */}
      <div className="sticky bottom-20 z-20 flex items-center justify-between gap-3 rounded-[18px] border border-border bg-card/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        <span className="flex min-w-0 flex-col px-2">
          <span className={cn('text-sm', dirty ? 'font-semibold text-gold-foreground' : 'text-muted-foreground')}>
            {dirty ? "Saqlanmagan o'zgarishlar bor" : lesson ? "Barcha o'zgarishlar saqlangan" : 'Yangi dars'}
          </span>
          <span className="-ml-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            <button type="button" title="Slaydlarga o'tish" className={jump} onClick={() => scrollToCard('bl-slides', 'start')}>
              <Presentation className="size-3.5" /> {slides.length} slayd
            </button>
            <button type="button" title="Mashqlarga o'tish" className={jump} onClick={() => scrollToCard('bl-exercises', 'start')}>
              <Dumbbell className="size-3.5" /> {exercises.length} mashq
            </button>
            <span className="hidden md:inline">· Ctrl+S — saqlash</span>
          </span>
        </span>
        <div className="flex gap-2">
          {lesson && (
            <Button
              variant="outline"
              size="lg"
              className="max-sm:w-11 max-sm:px-0"
              aria-label="Doskada boshlash"
              title="Doskada boshlash"
              onClick={startOnBoard}
            >
              <Play className="size-4" /> <span className="hidden sm:inline">Doskada boshlash</span>
            </Button>
          )}
          <Button size="lg" disabled={save.isPending} onClick={submit}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Saqlash
          </Button>
        </div>
      </div>

      <AiGenerateDialog
        // Har ochilishda joriy mavzu/sinf bilan yangidan to'ldiriladi
        key={aiOpen ? 'ai-open' : 'ai-closed'}
        open={aiOpen}
        onOpenChange={setAiOpen}
        initialTopic={title}
        initialGrade={grade === 'none' ? null : Number(grade)}
        initialSubject={subject}
        onGenerated={onGenerated}
      />

      <AlertDialog open={pendingDraft != null} onOpenChange={(open) => !open && setPendingDraft(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>AI natijasi bilan almashtirilsinmi?</AlertDialogTitle>
            <AlertDialogDescription>
              Hozirgi slaydlar va mashqlar o&apos;rniga AI tuzgan dars qo&apos;yiladi. Saqlamaguningizcha
              serverdagi dars o&apos;zgarmaydi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDraft) applyDraft(pendingDraft.draft, pendingDraft.requested);
                setPendingDraft(null);
              }}
            >
              Almashtirish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Ko'rib chiqish: doska komponentlari bilan */}
      <Dialog open={preview != null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="dark h-[min(92svh,900px)] max-w-[calc(100%-1.5rem)] grid-rows-[auto_1fr_auto] overflow-hidden bg-[#141B3D] p-0 text-white sm:max-w-6xl">
          <DialogTitle className="px-5 pt-4 text-base text-white/80">
            Ko&apos;rib chiqish — doskada shunday ko&apos;rinadi
          </DialogTitle>
          {preview && (
            <LessonBackdrop
              theme={preview.kind === 'slide' ? (slides[preview.index]?.slide.theme ?? theme) : theme}
              className="mx-3 flex flex-col overflow-y-auto rounded-2xl p-6 text-xl"
            >
              {preview.kind === 'slide' && slides[preview.index] && (
                <SlideView slide={slides[preview.index].slide} lessonThemeKey={theme} />
              )}
              {preview.kind === 'exercise' && exercises[preview.index] && (
                <ExerciseView
                  key={`${previewRound}-${preview.index}`}
                  exercise={questionToExercise(exercises[preview.index].question)}
                  index={preview.index}
                  total={exercises.length}
                  onSolved={() => {}}
                />
              )}
            </LessonBackdrop>
          )}
          <div className="flex items-center justify-end gap-2 border-t border-white/10 px-5 py-3">
            <Button
              variant="secondary"
              size="icon-lg"
              aria-label="Oldingi"
              disabled={!preview?.index}
              onClick={() => movePreview(-1)}
            >
              <ChevronLeft className="size-5" />
            </Button>
            <Button
              variant="secondary"
              size="icon-lg"
              aria-label="Keyingi"
              disabled={!preview || preview.index >= previewCount - 1}
              onClick={() => movePreview(1)}
            >
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
