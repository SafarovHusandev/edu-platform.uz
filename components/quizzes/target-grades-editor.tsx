'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  Lightbulb,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { getMinQuestions } from '@/lib/quiz-rules';

export const ALL_LETTERS_VALUE = 'all';

export interface TargetGradeEntry {
  number: string;
  letter: string; // ALL_LETTERS_VALUE = barcha guruhlar
  availableFrom: string;
  availableUntil: string;
  maxAttempts: string;
  timeLimit: string;
}

const GRADE_NUMBERS = Array.from({ length: 11 }, (_, i) => String(i + 1));
const GRADE_LETTERS = ['A', 'B', 'V', 'C', 'D', 'E', 'F'];

function entryLabel(entry: TargetGradeEntry) {
  return entry.letter === ALL_LETTERS_VALUE
    ? `${entry.number}-sinf (hammasi)`
    : `${entry.number}-${entry.letter}`;
}

const chip = 'flex items-center justify-center rounded-xl border font-semibold transition-colors';
const chipOn = 'border-primary bg-primary text-primary-foreground';
const chipOff = 'border-input bg-card hover:bg-muted';

interface TargetGradesEditorProps {
  value: TargetGradeEntry[];
  onChange: (value: TargetGradeEntry[]) => void;
  // O'quvchiga qancha urinish berilgan holda, foydalanuvchi (o'qituvchi)
  // premium emasligini bildiradi — shunda 1dan katta qiymatlar uchun
  // muloyim Premium eslatmasi ko'rsatiladi.
  isPremium?: boolean;
  // Faqat sinf va vaqt: urinish, vaqt limiti va savollar soni ko'rsatilmaydi (psixologik test)
  scheduleOnly?: boolean;
}

export function TargetGradesEditor({
  value,
  onChange,
  isPremium,
  scheduleOnly = false,
}: TargetGradesEditorProps) {
  // Guruhlari ko'rsatilayotgan sinf raqami
  const [activeNumber, setActiveNumber] = useState('');
  // Alohida sozlamalari ochilgan sinf (value indeksi)
  const [expanded, setExpanded] = useState<number | null>(null);

  // Guruh tugmasi: tanlanmagan bo'lsa qo'shadi, tanlangan bo'lsa olib tashlaydi
  function toggleLetter(letter: string) {
    const idx = value.findIndex((e) => e.number === activeNumber && e.letter === letter);
    if (idx >= 0) {
      removeEntry(idx);
      return;
    }
    onChange([
      ...value,
      {
        number: activeNumber,
        letter,
        availableFrom: '',
        availableUntil: '',
        maxAttempts: '',
        timeLimit: '',
      },
    ]);
  }

  function removeEntry(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
    setExpanded((prev) => {
      if (prev === null || prev === idx) return null;
      return prev > idx ? prev - 1 : prev;
    });
  }

  function updateEntry(idx: number, patch: Partial<TargetGradeEntry>) {
    onChange(value.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
  }

  const open = expanded !== null ? value[expanded] : undefined;

  const minQuestions =
    value.length > 0 ? Math.max(...value.map((e) => getMinQuestions(Number(e.number)))) : null;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Sinf raqami" className="flex flex-wrap gap-1.5">
        {GRADE_NUMBERS.map((n) => {
          const selected = value.some((e) => e.number === n);
          return (
            <button
              key={n}
              type="button"
              aria-label={`${n}-sinf${selected ? ' (tanlangan)' : ''}`}
              aria-expanded={activeNumber === n}
              onClick={() => setActiveNumber(activeNumber === n ? '' : n)}
              className={cn(
                chip,
                'size-10 font-heading text-sm',
                selected ? chipOn : chipOff,
                activeNumber === n && 'ring-3 ring-primary/25'
              )}
            >
              {n}
            </button>
          );
        })}
      </div>

      {activeNumber && (
        <div className="flex flex-col gap-2 rounded-[14px] bg-muted/60 p-3">
          <span className="text-sm font-semibold">{activeNumber}-sinf: qaysi guruhlar?</span>
          <div role="group" aria-label="Guruh" className="flex flex-wrap gap-1.5">
            {[ALL_LETTERS_VALUE, ...GRADE_LETTERS].map((letter) => {
              const selected = value.some((e) => e.number === activeNumber && e.letter === letter);
              return (
                <button
                  key={letter}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleLetter(letter)}
                  className={cn(chip, 'h-10 min-w-10 px-3 text-sm', selected ? chipOn : chipOff)}
                >
                  {letter === ALL_LETTERS_VALUE ? 'Hammasi' : letter}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value.length > 0 && (
        <ul aria-label="Tanlangan sinflar" className="flex flex-wrap gap-1.5">
          {value.map((entry, idx) => {
            const custom =
              entry.availableFrom || entry.availableUntil || entry.maxAttempts || entry.timeLimit;
            return (
              <li
                key={`${entry.number}-${entry.letter}`}
                className={cn(
                  'flex h-9 items-center rounded-[10px] border text-sm font-semibold',
                  expanded === idx
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border bg-background'
                )}
              >
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === idx ? null : idx)}
                  aria-expanded={expanded === idx}
                  title={scheduleOnly ? 'Shu sinf uchun alohida vaqt' : 'Shu sinf uchun alohida vaqt va urinish'}
                  className="flex h-full items-center gap-1.5 pr-1.5 pl-2.5 hover:text-primary"
                >
                  {entryLabel(entry)}
                  <SlidersHorizontal
                    className={cn('size-3.5', custom ? 'text-primary' : 'text-muted-foreground')}
                  />
                  <span className="sr-only">
                    {custom ? 'alohida sozlangan' : 'alohida sozlash'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeEntry(idx)}
                  aria-label={`${entryLabel(entry)}ni olib tashlash`}
                  className="flex h-full w-8 items-center justify-center rounded-r-[10px] text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && expanded !== null && (
        <div className="@container space-y-3 rounded-[14px] border border-border bg-background p-3.5">
          <p className="text-sm font-semibold">{entryLabel(open)}: alohida sozlamalar</p>
          <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Boshlanish vaqti
              </label>
              <div className="relative">
                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="datetime-local"
                  className="h-11 rounded-md bg-background pl-9"
                  value={open.availableFrom}
                  onChange={(e) => updateEntry(expanded, { availableFrom: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Tugash vaqti
              </label>
              <div className="relative">
                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="datetime-local"
                  className="h-11 rounded-md bg-background pl-9"
                  value={open.availableUntil}
                  onChange={(e) => updateEntry(expanded, { availableUntil: e.target.value })}
                />
              </div>
            </div>
          </div>
          {!scheduleOnly && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Urinishlar soni
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Umumiy"
                  className="h-11 rounded-md bg-background"
                  value={open.maxAttempts}
                  onChange={(e) => updateEntry(expanded, { maxAttempts: e.target.value })}
                />
                {!isPremium && Number(open.maxAttempts) > 1 && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-gold-foreground">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0" />
                    1 tadan ko&apos;p urinish Premium bilan ishlaydi —{' '}
                    <Link href="/premium" className="font-medium underline underline-offset-2">
                      batafsil
                    </Link>
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Vaqt (daqiqa)
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Umumiy"
                  className="h-11 rounded-md bg-background"
                  value={open.timeLimit}
                  onChange={(e) => updateEntry(expanded, { timeLimit: e.target.value })}
                />
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Bo&apos;sh qoldirsangiz, testning umumiy sozlamasi ishlatiladi
          </p>
        </div>
      )}

      {!scheduleOnly && minQuestions != null && (
        <p className="text-[13px] text-muted-foreground">
          Bu sinflar uchun kamida {minQuestions} ta savol kerak bo&apos;ladi
        </p>
      )}
    </div>
  );
}
