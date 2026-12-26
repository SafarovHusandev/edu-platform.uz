'use client';

import Link from 'next/link';
import { Crown } from 'lucide-react';
import { useQuizActivationUsage } from '@/hooks/use-quizzes';
import { formatTashkentDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

// Standart tarif: shu haftada yana nechta yangi testni faollashtirish mumkinligi.
// Premium va admin uchun (yoki ma'lumot olinmasa) hech narsa ko'rsatilmaydi.
export function ActivationLimitNote({ className }: { className?: string }) {
  const { data: usage } = useQuizActivationUsage();
  if (!usage || usage.unlimited) return null;

  const remaining = usage.remaining ?? 0;
  const resetDate = formatTashkentDateTime(usage.resetsAt).split(' ')[1];

  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-2xl px-4 py-3 text-sm',
        remaining > 0 ? 'bg-muted' : 'bg-gold-soft text-gold-foreground',
        className
      )}
    >
      <span>
        {remaining > 0 ? (
          <>
            Bu hafta yana <strong>{remaining} ta yangi testni</strong> faollashtirishingiz mumkin.
          </>
        ) : (
          <>
            <strong>Bu haftalik limit tugadi.</strong> Keyingi yangi testni {resetDate} dan
            faollashtirasiz. Avval faol bo&apos;lgan testlarni istalgan payt yoqsangiz bo&apos;ladi.
          </>
        )}
      </span>
      <Link href="/premium" className="flex items-center gap-1.5 font-semibold hover:underline">
        <Crown className="size-4" /> Premium — cheklovsiz
      </Link>
    </div>
  );
}
