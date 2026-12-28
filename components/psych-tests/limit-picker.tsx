'use client';

import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

// Cheklovni tayyor variantlardan yoki o'z sonini yozib tanlash. value '' — cheklanmagan
export function LimitPicker({
  label,
  unit,
  presets,
  max,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  presets: readonly number[];
  max: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const labelId = useId();
  // "15" yozilayotganda oradagi "1" tayyor variantga aylanib, maydon bo'shab qolmasin
  const [custom, setCustom] = useState(() => !!value && !presets.includes(Number(value)));

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-[15px] font-medium">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {['', ...presets.map(String)].map((option) => {
          const selected = !custom && value === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setCustom(false);
                onChange(option);
              }}
              className={cn(
                'h-11 rounded-xl border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                selected
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-input bg-card hover:bg-muted'
              )}
            >
              {option ? `${option} ${unit}` : 'Cheklanmagan'}
            </button>
          );
        })}
        <Input
          type="number"
          min={1}
          max={max}
          placeholder="Boshqa"
          aria-label={`${label}: boshqa son`}
          className={cn('h-11 w-24', custom && 'border-primary')}
          value={custom ? value : ''}
          onChange={(event) => {
            // Maydon tozalansa yana "Cheklanmagan"
            setCustom(event.target.value !== '');
            onChange(event.target.value);
          }}
        />
      </div>
    </div>
  );
}
