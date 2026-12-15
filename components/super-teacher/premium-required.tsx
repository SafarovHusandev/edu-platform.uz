'use client';

import Link from 'next/link';
import { ArrowLeft, Crown } from 'lucide-react';
import { toast } from 'sonner';
import { boardButton } from '@/components/super-teacher/board-layout';
import { useToolUsage, type LimitedTool } from '@/hooks/use-tool-usage';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const FALLBACK_MESSAGE =
  "Bu oy uchun bepul foydalanishlar tugadi. Cheklovsiz ishlatish uchun Premium oling";

// Oddiy sahifalarda (ro'yxat, muharrir): xabar + "Premium olish" tugmasi
export function notifyPremiumRequired(message?: string) {
  toast.error(message || FALLBACK_MESSAGE, {
    duration: 10000,
    action: { label: 'Premium olish', onClick: () => window.location.assign('/premium') },
  });
}

// Doska rejimidagi sahifalar uchun (BoardLayout ichida) to'liq ekran
export function BoardPremiumRequired({ message, backHref }: { message?: string; backHref: string }) {
  const { data: usage } = useToolUsage();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <span className="flex size-24 items-center justify-center rounded-full bg-[#FFC62E]/15">
        <Crown className="size-12 text-[#FFC62E]" />
      </span>
      <h1 className="font-heading text-4xl font-bold sm:text-5xl">Bepul foydalanishlar tugadi</h1>
      <p className="max-w-2xl text-2xl text-white/75">{message || FALLBACK_MESSAGE}</p>
      {usage && (
        <p className="text-lg text-white/55">
          Bepul limit {formatDate(usage.resetsAt)} kuni yangilanadi
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-4">
        <Link href="/premium" className={boardButton('primary')}>
          <Crown className="size-6" /> Premium olish
        </Link>
        <Link href={backHref} className={boardButton('secondary')}>
          <ArrowLeft className="size-6" /> Orqaga
        </Link>
      </div>
    </div>
  );
}

// Super-ustoz kartasidagi kichik yorliq: "Bu oy 2/3 bepul" yoki "Limit tugadi".
// Premium/admin uchun ko'rinmaydi.
export function ToolUsageBadge({ tool }: { tool: LimitedTool }) {
  const { data: usage } = useToolUsage();
  if (!usage || usage.unlimited) return null;
  const remaining = usage.tools[tool].remaining ?? 0;
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        remaining > 0 ? 'bg-primary-soft text-primary' : 'bg-gold-soft text-gold-foreground'
      )}
    >
      {remaining > 0 ? `Bu oy ${remaining}/${usage.limit} bepul` : 'Premium bilan'}
    </span>
  );
}
