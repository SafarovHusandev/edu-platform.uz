import { cn } from '@/lib/utils';

// Raqam maydoni ostidagi tayyor qiymatlar — ko'p ishlatiladiganini bir bosishda tanlash uchun
export function NumberPresets({
  value,
  options,
  onSelect,
  label,
  suffix = '',
}: {
  value: number;
  options: readonly number[];
  onSelect: (value: number) => void;
  // Ekran o'quvchilar uchun guruh nomi
  label: string;
  suffix?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onSelect(option)}
          className={cn(
            'h-10 min-w-10 rounded-[10px] border px-2 text-sm font-semibold tabular-nums transition-colors',
            value === option
              ? 'border-primary bg-primary-soft text-primary'
              : 'border-input bg-card text-secondary-foreground hover:bg-muted'
          )}
        >
          {option}
          {suffix}
        </button>
      ))}
    </div>
  );
}
