'use client';

import { Snowflake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSnow } from '@/hooks/use-snow';
import { cn } from '@/lib/utils';

// Qor yog'maydigan paytda (yoz, test sahifasi) tugma ham ko'rinmaydi
// Juda tor ekranda (320px) headerga sig'maydi
export function SnowToggle() {
  const { available, enabled, toggle } = useSnow();
  if (!available) return null;

  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className={cn(
        'relative max-[359px]:hidden',
        enabled ? 'text-primary' : 'text-muted-foreground',
      )}
      onClick={toggle}
      aria-label="Qor yog'ishi"
      aria-pressed={enabled}
      title={enabled ? "Qorni o'chirish" : 'Qorni yoqish'}
    >
      <Snowflake className="size-5" />
      {!enabled && (
        <span aria-hidden className="absolute h-0.5 w-6 rotate-45 rounded-full bg-current" />
      )}
    </Button>
  );
}
