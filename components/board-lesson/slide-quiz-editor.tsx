'use client';

import { useState } from 'react';
import { Check, Loader2, Plus, Sparkles, Timer, Trash2, X, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { aiErrorInfo, useGenerateSlideQuiz } from '@/hooks/use-board-lessons';
import { LESSON_LIMITS, newSlideQuizQuestion } from '@/lib/board-lesson';
import { LIVE_LIMITS, TIME_LIMIT_OPTIONS, plainQuestionText } from '@/lib/live-quiz';
import { isRichTextEmpty } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import type { BoardLessonSlide, SlideQuizQuestion } from '@/types/board-lesson';

const AI_COUNTS = [3, 5, 7, 10] as const;
const LETTERS = ['A', 'B', 'C', 'D'];

// Serverdan/AI'dan kelgan savol matni HTML bo'ladi — maydonda oddiy matn ko'rsatamiz
function toPlain(text: string) {
  return /<[a-z]/i.test(text) ? plainQuestionText(text, LIVE_LIMITS.textMax) : text;
}

// Slayd kartasidagi ixtiyoriy "Jonli test": doskada shu slayddan jonli viktorina boshlanadi
export function SlideQuizEditor({
  slide,
  grade,
  subject,
  onChange,
}: {
  slide: BoardLessonSlide;
  grade: number | null;
  subject: string;
  onChange: (quiz: SlideQuizQuestion[]) => void;
}) {
  const quiz = slide.quiz ?? [];
  const [open, setOpen] = useState(quiz.length > 0);
  const [aiCount, setAiCount] = useState<number>(5);
  const generate = useGenerateSlideQuiz();
  const room = LESSON_LIMITS.slideQuizMax - quiz.length;
  const hasSource = !!slide.title.trim() || !isRichTextEmpty(slide.body);

  function update(index: number, patch: Partial<SlideQuizQuestion>) {
    onChange(quiz.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function setOption(qi: number, oi: number, value: string) {
    update(qi, { options: quiz[qi].options.map((o, i) => (i === oi ? value : o)) });
  }

  function removeOption(qi: number, oi: number) {
    const q = quiz[qi];
    const correctIndex =
      q.correctIndex === oi ? 0 : q.correctIndex > oi ? q.correctIndex - 1 : q.correctIndex;
    update(qi, { options: q.options.filter((_, i) => i !== oi), correctIndex });
  }

  function runAi() {
    if (!hasSource) {
      toast.error('Avval slayd sarlavhasi yoki matnini yozing');
      return;
    }
    const count = Math.min(aiCount, room);
    if (count < 1) {
      toast.error(`Bir slaydda ko'pi bilan ${LESSON_LIMITS.slideQuizMax} ta savol`);
      return;
    }
    generate.mutate(
      { title: slide.title.trim() || undefined, body: slide.body, grade, subject: subject.trim() || undefined, count },
      {
        onSuccess: (questions) => {
          const added = questions
            .slice(0, room)
            .map((q) => ({ ...q, text: toPlain(q.text), timeLimit: q.timeLimit || 20 }));
          onChange([...quiz, ...added]);
          toast.success(`${added.length} ta savol qo'shildi — tekshirib chiqing`);
        },
        onError: (error) => toast.error(aiErrorInfo(error).message),
      }
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-input px-4 py-3.5 text-left transition-colors hover:border-primary/50 hover:bg-primary-soft/40"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Zap className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Jonli test qo&apos;shish (ixtiyoriy)</span>
          <span className="block text-sm text-muted-foreground">
            Slaydni tushuntirgach, doskadagi «Jonli test» tugmasi bilan o&apos;quvchilar telefonida tezkor viktorina
            o&apos;ynaydi
          </span>
        </span>
        <Plus className="size-5 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-soft/30 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Zap className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            Jonli test{' '}
            <span className="text-sm font-normal text-muted-foreground">
              · {quiz.length}/{LESSON_LIMITS.slideQuizMax} savol
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Doskada shu slaydda «Jonli test» tugmasi chiqadi. 3–5 ta savol yetarli.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onChange([]);
            setOpen(false);
          }}
        >
          <Trash2 className="text-destructive" /> Olib tashlash
        </Button>
      </div>

      {/* AI bilan tuzish */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card p-2.5">
        <Sparkles className="ml-1 size-4.5 shrink-0 text-primary" />
        <span className="text-sm font-medium">Slayd matnidan AI tuzsin:</span>
        <div className="flex gap-1" role="radiogroup" aria-label="Savollar soni">
          {AI_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={aiCount === n}
              disabled={n > room}
              onClick={() => setAiCount(n)}
              className={cn(
                'h-8 min-w-9 rounded-lg border-2 px-2 text-sm font-semibold transition-colors disabled:opacity-35',
                aiCount === n ? 'border-primary bg-primary-soft text-primary' : 'border-input'
              )}
            >
              {n}
            </button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" disabled={generate.isPending || room < 1} onClick={runAi}>
          {generate.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {generate.isPending ? 'Tuzilmoqda...' : 'Tuzish'}
        </Button>
      </div>

      {quiz.map((q, qi) => (
        <div key={q._id ?? qi} className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3">
          <div className="flex items-start gap-2">
            <span className="mt-2 w-6 shrink-0 text-center font-heading text-sm font-bold text-muted-foreground">
              {qi + 1}.
            </span>
            <Textarea
              value={toPlain(q.text)}
              maxLength={LIVE_LIMITS.textMax}
              onChange={(e) => update(qi, { text: e.target.value })}
              placeholder="Savol matni"
              rows={2}
              className="min-h-0 flex-1 resize-y text-base"
              aria-label={`${qi + 1}-savol matni`}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${qi + 1}-savolni o'chirish`}
              title="Savolni o'chirish"
              onClick={() => onChange(quiz.filter((_, i) => i !== qi))}
            >
              <Trash2 className="size-4.5 text-destructive" />
            </Button>
          </div>

          <div className="grid gap-2 pl-8 sm:grid-cols-2">
            {q.options.map((option, oi) => {
              const correct = q.correctIndex === oi;
              return (
                <div key={oi} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => update(qi, { correctIndex: oi })}
                    aria-pressed={correct}
                    aria-label={`${LETTERS[oi]} — to'g'ri javob`}
                    title={correct ? "To'g'ri javob" : "To'g'ri javob deb belgilash"}
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold transition-colors',
                      correct ? 'border-success bg-success text-white' : 'border-input text-muted-foreground hover:border-success/60'
                    )}
                  >
                    {correct ? <Check className="size-4.5" /> : LETTERS[oi]}
                  </button>
                  <Input
                    value={option}
                    maxLength={LIVE_LIMITS.optionMax}
                    onChange={(e) => setOption(qi, oi, e.target.value)}
                    placeholder={`${LETTERS[oi]} variant`}
                    className={cn('h-9', correct && 'border-success/60')}
                  />
                  {q.options.length > LIVE_LIMITS.optionsMin && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`${LETTERS[oi]} variantni o'chirish`}
                      onClick={() => removeOption(qi, oi)}
                    >
                      <X />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-8">
            {q.options.length < LIVE_LIMITS.optionsMax && (
              <Button variant="outline" size="sm" onClick={() => update(qi, { options: [...q.options, ''] })}>
                <Plus /> Variant
              </Button>
            )}
            <label className="ml-auto flex items-center gap-1.5 text-sm text-muted-foreground">
              <Timer className="size-4" />
              <select
                value={q.timeLimit}
                onChange={(e) => update(qi, { timeLimit: Number(e.target.value) })}
                className="h-8 rounded-lg border border-input bg-background px-2 text-sm text-foreground"
                aria-label="Javob vaqti"
              >
                {TIME_LIMIT_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t} soniya
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ))}

      <Button
        variant="outline"
        className="self-start"
        disabled={room < 1}
        onClick={() => onChange([...quiz, newSlideQuizQuestion()])}
      >
        <Plus /> Savol qo&apos;shish
      </Button>
    </div>
  );
}
