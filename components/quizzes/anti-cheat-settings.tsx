'use client';

import { ShieldAlert } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_ANTI_CHEAT_VIOLATIONS } from '@/lib/quiz-rules';
import type { QuizAntiCheat } from '@/types';

interface AntiCheatSettingsProps {
  value: QuizAntiCheat;
  onChange: (value: QuizAntiCheat) => void;
  idPrefix?: string;
}

// O'qituvchi test uchun ko'chirishga qarshi nazoratni sozlaydi: o'quvchi test vaqtida
// boshqa tab/oyna/ilovaga o'tsa (Alt+Tab, Ctrl+T) — qayd etiladi, limitga yetsa test
// avtomatik yakunlanadi
export function AntiCheatSettings({ value, onChange, idPrefix = 'anti-cheat' }: AntiCheatSettingsProps) {
  const enabledId = `${idPrefix}-enabled`;
  const limitId = `${idPrefix}-limit`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <Checkbox
          id={enabledId}
          className="mt-0.5"
          checked={value.enabled}
          onCheckedChange={(checked) => onChange({ ...value, enabled: checked === true })}
        />
        <Label htmlFor={enabledId} className="cursor-pointer flex-col items-start gap-0.5">
          <span className="text-[16px] font-semibold">Ko&apos;chirishga qarshi nazorat</span>
          <span className="text-sm font-normal text-muted-foreground">
            Test to&apos;liq ekranda ochiladi, nusxalash bloklanadi. Boshqa oynaga o&apos;tish
            natijalarda ko&apos;rinadi.
          </span>
        </Label>
      </div>

      {value.enabled && (
        <div className="flex flex-col gap-1.5 pl-6">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={limitId} className="leading-snug font-semibold">
              Necha marta chiqsa, test avtomatik yakunlansin
            </Label>
            <Input
              id={limitId}
              type="number"
              min={0}
              max={MAX_ANTI_CHEAT_VIOLATIONS}
              value={value.maxViolations}
              onChange={(e) => {
                const n = Math.round(Number(e.target.value));
                onChange({
                  ...value,
                  maxViolations: Number.isFinite(n)
                    ? Math.min(MAX_ANTI_CHEAT_VIOLATIONS, Math.max(0, n))
                    : 0,
                });
              }}
              className="w-20 shrink-0"
            />
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
            {value.maxViolations > 0
              ? `${value.maxViolations}-chiqishda test o'sha paytdagi javoblar bilan yakunlanadi.`
              : '0 — test avtomatik yakunlanmaydi, faqat ogohlantiriladi va qayd etiladi.'}
          </p>
        </div>
      )}
    </div>
  );
}
