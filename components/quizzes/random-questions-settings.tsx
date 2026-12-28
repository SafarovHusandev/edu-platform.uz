'use client';

import { Minus, Plus, Shuffle } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface RandomQuestionsSettingsProps {
  // null — har bir o'quvchiga barcha savollar
  value: number | null;
  onChange: (value: number | null) => void;
  // Testdagi savollar soni
  poolCount: number;
  // Sinf uchun minimal savollar soni
  minQuestions: number;
  forTeachers?: boolean;
  idPrefix?: string;
}

// Yoqilganda xato bo'lsa — saqlashdan oldin tekshirish uchun
export function randomQuestionsError(value: number | null, poolCount: number, minQuestions: number) {
  if (value === null) return null;
  if (value < minQuestions) return `Kamida ${minQuestions} ta bo'lishi kerak`;
  if (value >= poolCount) return `Testda ${poolCount} ta savol bor — ${poolCount - 1} tadan oshmasin`;
  return null;
}

// O'qituvchi har bir o'quvchiga testdagi savollardan nechtasi tasodifiy tushishini tanlaydi
export function RandomQuestionsSettings({
  value,
  onChange,
  poolCount,
  minQuestions,
  forTeachers = false,
  idPrefix = 'random-questions',
}: RandomQuestionsSettingsProps) {
  const taker = forTeachers ? "o'qituvchi" : "o'quvchi";
  const enabledId = `${idPrefix}-enabled`;
  const countId = `${idPrefix}-count`;
  const enabled = value !== null;
  // Tasodifiy tanlash ma'noga ega bo'lishi uchun savollar minimaldan ko'p bo'lishi kerak
  const possible = poolCount > minQuestions;
  const max = Math.max(minQuestions, poolCount - 1);
  const error = randomQuestionsError(value, poolCount, minQuestions);

  const clamp = (n: number) => Math.min(max, Math.max(minQuestions, Math.round(n)));
  const presets = [...new Set([minQuestions, Math.ceil(poolCount / 2), Math.round((poolCount * 2) / 3)])]
    .filter((n) => n >= minQuestions && n < poolCount)
    .sort((a, b) => a - b);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <Checkbox
          id={enabledId}
          className="mt-0.5"
          checked={enabled}
          disabled={!possible && !enabled}
          onCheckedChange={(checked) =>
            onChange(checked === true ? clamp(Math.ceil(poolCount / 2)) : null)
          }
        />
        <Label htmlFor={enabledId} className="cursor-pointer flex-col items-start gap-0.5">
          <span className="text-[16px] font-semibold">Har {taker}ga tasodifiy savollar</span>
          <span className="text-sm font-normal text-muted-foreground">
            Har bir {taker}ga savollarning bir qismi tasodifiy tanlanib beriladi — yonidagi{' '}
            {taker}da boshqa savollar bo&apos;ladi va ko&apos;chirib bo&apos;lmaydi.
          </span>
        </Label>
      </div>

      {!possible && !enabled && (
        <p className="pl-6 text-xs text-muted-foreground">
          Buning uchun testda {minQuestions} tadan ko&apos;p savol bo&apos;lishi kerak (hozir {poolCount} ta).
        </p>
      )}

      {enabled && (
        <div className="flex flex-col gap-2 pl-6">
          <Label htmlFor={countId} className="font-semibold">
            Har bir {taker}ga nechta savol tushsin
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center overflow-hidden rounded-lg border border-input">
              <button
                type="button"
                aria-label="Kamaytirish"
                onClick={() => onChange(clamp((value ?? minQuestions) - 1))}
                disabled={(value ?? 0) <= minQuestions}
                className="flex size-11 items-center justify-center hover:bg-muted disabled:opacity-40"
              >
                <Minus className="size-4" />
              </button>
              <input
                id={countId}
                type="number"
                inputMode="numeric"
                min={minQuestions}
                max={max}
                value={value ?? ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  onChange(Number.isFinite(n) && e.target.value !== '' ? Math.round(n) : minQuestions);
                }}
                onBlur={() => value !== null && onChange(clamp(value))}
                className="h-11 w-16 border-x border-input bg-transparent text-center font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button
                type="button"
                aria-label="Ko'paytirish"
                onClick={() => onChange(clamp((value ?? minQuestions) + 1))}
                disabled={(value ?? 0) >= max}
                className="flex size-11 items-center justify-center hover:bg-muted disabled:opacity-40"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <span className="text-sm text-muted-foreground">/ {poolCount} ta savoldan</span>
            {presets.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                className={cn(
                  'rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                  value === n
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-input hover:border-primary/40'
                )}
              >
                {n} ta
              </button>
            ))}
          </div>
          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Shuffle className="mt-0.5 size-3.5 shrink-0" />
              {poolCount} ta savoldan har bir o&apos;quvchiga {value} tasi tasodifiy tushadi. Ball shu{' '}
              {value} ta savol bo&apos;yicha hisoblanadi.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
