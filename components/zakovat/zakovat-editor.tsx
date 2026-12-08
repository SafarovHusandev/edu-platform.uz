'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Brain, Loader2, Play, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/ui/page-header';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSaveZakovatSet } from '@/hooks/use-zakovat';
import { useUnsavedChangesWarning } from '@/hooks/use-unsaved-changes';
import { parseValidationErrors } from '@/lib/live-quiz';
import { SAMPLE_QUESTIONS, ZAKOVAT_LIMITS, ZAKOVAT_SECONDS, validateZakovatQuestions } from '@/lib/zakovat';
import { cn } from '@/lib/utils';
import type { ZakovatQuestion, ZakovatSet } from '@/types/zakovat';

const GRADE_ITEMS: Record<string, string> = {
  none: 'Tanlanmagan',
  ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [String(i + 1), `${i + 1}-sinf`])),
};

type Item = { key: string; q: Omit<ZakovatQuestion, '_id'> };

let keySeq = 0;
const newKey = () => `q${++keySeq}`;
const emptyItem = (): Item => ({ key: newKey(), q: { text: '', answer: '', comment: '' } });

export function ZakovatEditor({ set }: { set?: ZakovatSet }) {
  const router = useRouter();
  const save = useSaveZakovatSet();

  const [title, setTitle] = useState(set?.title ?? '');
  const [subject, setSubject] = useState(set?.subject ?? '');
  const [grade, setGrade] = useState(set?.grade ? String(set.grade) : 'none');
  const [seconds, setSeconds] = useState(set?.seconds ?? 60);
  const [items, setItems] = useState<Item[]>(() =>
    set?.questions.length
      ? set.questions.map(({ text, answer, comment }) => ({ key: newKey(), q: { text, answer, comment } }))
      : [emptyItem()]
  );
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [dirty, setDirty] = useState(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useUnsavedChangesWarning(dirty);
  const touch = () => setDirty(true);

  const updateItem = (key: string, patch: Partial<Item['q']>) => {
    setItems((list) => list.map((it) => (it.key === key ? { ...it, q: { ...it.q, ...patch } } : it)));
    setErrors((e) => {
      if (!e[key]) return e;
      const rest = { ...e };
      delete rest[key];
      return rest;
    });
    touch();
  };

  const move = (index: number, delta: number) => {
    setItems((list) => {
      const next = [...list];
      const [it] = next.splice(index, 1);
      next.splice(index + delta, 0, it);
      return next;
    });
    touch();
  };

  const addSamples = () => {
    setItems((list) => {
      const kept = list.filter((it) => it.q.text.trim() || it.q.answer.trim() || it.q.comment.trim());
      const room = ZAKOVAT_LIMITS.questionsMax - kept.length;
      return [...kept, ...SAMPLE_QUESTIONS.slice(0, room).map((q) => ({ key: newKey(), q: { ...q } }))];
    });
    touch();
  };

  // indeks → xatolar (client yoki 422) — kartalarga bog'lanadi, birinchisiga aylantiriladi
  const showErrors = (byIndex: Record<number, string[]>) => {
    const next: Record<string, string[]> = {};
    Object.entries(byIndex).forEach(([i, list]) => {
      const it = items[Number(i)];
      if (it) next[it.key] = list;
    });
    setErrors(next);
    const first = items.find((it) => next[it.key]);
    if (first) cardRefs.current[first.key]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return Object.keys(next).length;
  };

  function submit() {
    setTitleError(null);
    setFormError(null);
    if (!title.trim()) {
      setTitleError("To'plam nomini kiriting");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (showErrors(validateZakovatQuestions(items.map((it) => it.q))) > 0) {
      toast.error("Xatolarni to'g'rilang");
      return;
    }

    save.mutate(
      {
        id: set?._id,
        title: title.trim(),
        subject: subject.trim() || null,
        grade: grade === 'none' ? null : Number(grade),
        seconds,
        questions: items.map(({ q }) => ({
          text: q.text.trim(),
          answer: q.answer.trim(),
          comment: q.comment.trim(),
        })),
      },
      {
        onSuccess: (saved) => {
          setDirty(false);
          toast.success("To'plam saqlandi");
          if (!set) router.replace(`/super-teacher/zakovat/${saved._id}/edit`);
        },
        onError: (error) => {
          const parsed = parseValidationErrors(error);
          if (parsed) {
            const count = showErrors(parsed.questions);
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
    if (!set) return;
    if (dirty) {
      toast.error("Avval o'zgarishlarni saqlang");
      return;
    }
    router.push(`/super-teacher/board/zakovat/${set._id}`);
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-24">
      <PageHeader
        title={set ? "To'plamni tahrirlash" : "Yangi to'plam"}
        backHref={'/super-teacher/zakovat'}
        breadcrumbs={[
          { label: 'Super-ustoz', href: '/super-teacher' },
          { label: 'Zakovat', href: '/super-teacher/zakovat' },
          { label: set ? set.title : 'Yangi' },
        ]}
        className="mb-0"
        actions={
          set && (
            <Button size="lg" onClick={startOnBoard}>
              <Play className="size-4" /> Doskada boshlash
            </Button>
          )
        }
      />

      {/* Asosiy ma'lumotlar */}
      <div className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="zk-title">To&apos;plam nomi</Label>
          <Input
            id="zk-title"
            value={title}
            maxLength={ZAKOVAT_LIMITS.titleMax}
            aria-invalid={!!titleError}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleError(null);
              touch();
            }}
            placeholder="Masalan: 7-sinf, tabiiy fanlar bellashuvi"
            className="h-11 text-base"
          />
          {titleError && <p className="text-sm text-destructive">{titleError}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="zk-subject">Fan (ixtiyoriy)</Label>
            <Input
              id="zk-subject"
              value={subject}
              maxLength={ZAKOVAT_LIMITS.subjectMax}
              onChange={(e) => {
                setSubject(e.target.value);
                touch();
              }}
              placeholder="Umumiy bilim"
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Sinf (ixtiyoriy)</Label>
            <Select
              value={grade}
              onValueChange={(v) => {
                if (!v) return;
                setGrade(v);
                touch();
              }}
              items={GRADE_ITEMS}
            >
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(GRADE_ITEMS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Har bir savolga o&apos;ylash vaqti</Label>
          <div className="flex flex-wrap gap-2">
            {ZAKOVAT_SECONDS.map((sec) => (
              <Button
                key={sec}
                type="button"
                variant={seconds === sec ? 'default' : 'outline'}
                className="h-11 min-w-20 text-base"
                onClick={() => {
                  setSeconds(sec);
                  touch();
                }}
              >
                {sec} soniya
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Savollar */}
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="font-heading text-lg font-bold">
          Savollar <span className="text-muted-foreground">· {items.length}</span>
        </h2>
        <Button variant="outline" onClick={addSamples} disabled={items.length >= ZAKOVAT_LIMITS.questionsMax}>
          <Sparkles className="size-4 text-primary" /> Namuna savollar
        </Button>
      </div>

      {items.map((it, i) => {
        const itemErrors = errors[it.key];
        return (
          <div
            key={it.key}
            ref={(el) => {
              cardRefs.current[it.key] = el;
            }}
            className={cn(
              'flex flex-col gap-3 rounded-[20px] border bg-card p-4 sm:p-5',
              itemErrors ? 'border-destructive/60' : 'border-border'
            )}
          >
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary-soft font-heading text-sm font-bold text-primary">
                {i + 1}
              </span>
              <span className="flex-1 font-semibold">Savol</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Yuqoriga"
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Pastga"
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Savolni o'chirish"
                disabled={items.length <= 1}
                onClick={() => {
                  setItems((list) => list.filter((x) => x.key !== it.key));
                  touch();
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <Textarea
              value={it.q.text}
              maxLength={ZAKOVAT_LIMITS.textMax}
              onChange={(e) => updateItem(it.key, { text: e.target.value })}
              placeholder="Savol matni"
              rows={3}
              className="text-base"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label className="text-success">To&apos;g&apos;ri javob</Label>
                <Input
                  value={it.q.answer}
                  maxLength={ZAKOVAT_LIMITS.answerMax}
                  onChange={(e) => updateItem(it.key, { answer: e.target.value })}
                  placeholder="Javob"
                  className="h-11 text-base"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Izoh (ixtiyoriy)</Label>
                <Input
                  value={it.q.comment}
                  maxLength={ZAKOVAT_LIMITS.textMax}
                  onChange={(e) => updateItem(it.key, { comment: e.target.value })}
                  placeholder="Javob ochilganda ko'rsatiladi"
                  className="h-11 text-base"
                />
              </div>
            </div>
            {itemErrors && (
              <ul className="flex flex-col gap-0.5 text-sm text-destructive">
                {itemErrors.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      <Button
        variant="outline"
        size="lg"
        className="h-14 border-dashed text-base"
        disabled={items.length >= ZAKOVAT_LIMITS.questionsMax}
        onClick={() => {
          setItems((list) => [...list, emptyItem()]);
          touch();
        }}
      >
        <Plus className="size-5" /> Savol qo&apos;shish
      </Button>

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-[20px] border border-border bg-card/95 p-3 shadow-lg backdrop-blur">
        <span className="flex items-center gap-2 pl-2 text-sm text-muted-foreground">
          <Brain className="size-4" />
          {dirty ? "Saqlanmagan o'zgarishlar bor" : set ? 'Saqlangan' : "Yangi to'plam"}
        </span>
        <Button size="lg" onClick={submit} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Saqlash
        </Button>
      </div>
    </div>
  );
}
