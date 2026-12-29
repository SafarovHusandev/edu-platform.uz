'use client';

import {
  BookOpen,
  ClipboardList,
  Crown,
  Gem,
  Gift,
  Infinity as InfinityIcon,
  Presentation,
  Repeat,
  RotateCw,
  Sparkles,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PremiumPlanKey, PremiumPlans } from '@/types';

export type PlanAudience = 'student' | 'teacher';

export const PLAN_ORDER: PremiumPlanKey[] = ['30d', '90d', '180d', '365d'];
export const POPULAR_PLAN: PremiumPlanKey = '180d';

export const PLAN_LABELS: Record<PremiumPlanKey, string> = {
  '30d': '1 oy',
  '90d': '3 oy',
  '180d': '6 oy',
  '365d': '12 oy',
};

interface FeatureRow {
  icon: LucideIcon;
  standard: string;
  premium: string;
  // false — ikkala tarifda bir xil (Standart kartada ham to'liq ko'rinadi)
  differs: boolean;
}

// Faqat backendda haqiqatan tarifga bog'liq farqlar (utils/diamonds.js, daily-spin,
// rewards.premiumOnly, quiz maxAttempts, haftalik faollashtirish (config/quizRules.js), tool-usage limiti) — yangi imtiyoz qo'shilsa shu yerga
const FEATURES: Record<PlanAudience, FeatureRow[]> = {
  student: [
    {
      icon: Gem,
      standard: 'Dars va testlar uchun oddiy olmos',
      premium: "1.5 baravar ko'p olmos",
      differs: true,
    },
    {
      icon: RotateCw,
      standard: 'Kunlik baraban — kuniga 1 marta',
      premium: 'Kunlik baraban — kuniga 3 marta',
      differs: true,
    },
    {
      icon: Gift,
      standard: 'Oddiy mukofotlar',
      premium: 'Premium mukofotlar ham ochiq',
      differs: true,
    },
    {
      icon: Crown,
      standard: "Reytingda oddiy ko'rinish",
      premium: 'Reytingda oltin halqa va Premium nishoni',
      differs: true,
    },
    {
      icon: BookOpen,
      standard: 'Darslar, testlar va kitoblar',
      premium: 'Darslar, testlar va kitoblar',
      differs: false,
    },
  ],
  teacher: [
    {
      icon: Presentation,
      standard: 'Jonli viktorina, Tez yoz, Interaktiv dars — har biri oyiga 3 marta',
      premium: 'Jonli viktorina, Tez yoz, Interaktiv dars — cheklovsiz',
      differs: true,
    },
    {
      icon: Sparkles,
      standard: 'AI bilan dars tuzish — oyiga 3 ta',
      premium: 'AI bilan dars tuzish — cheklovsiz',
      differs: true,
    },
    {
      icon: ClipboardList,
      standard: 'Haftasiga 2 ta yangi testni faollashtirish',
      premium: 'Yangi testlarni cheklovsiz faollashtirish',
      differs: true,
    },
    {
      icon: Repeat,
      standard: "O'quvchi testni faqat 1 marta ishlaydi",
      premium: "Test urinishlari sonini o'zingiz belgilaysiz",
      differs: true,
    },
    {
      icon: Timer,
      standard: "Zakovat, Taymer, Tasodifiy o'quvchi, Guruhlarga bo'lish",
      premium: "Zakovat, Taymer, Tasodifiy o'quvchi, Guruhlarga bo'lish",
      differs: false,
    },
    {
      icon: BookOpen,
      standard: 'Test va kurslar yaratish',
      premium: 'Test va kurslar yaratish',
      differs: false,
    },
  ],
};

function FeatureList({ rows, premium }: { rows: FeatureRow[]; premium: boolean }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const muted = !premium && row.differs;
        return (
          <li key={row.premium} className="flex items-start gap-2.5 text-[15px] leading-snug">
            <row.icon
              className={cn(
                'mt-0.5 size-[17px] shrink-0',
                premium ? 'text-primary' : 'text-muted-foreground'
              )}
            />
            <span className={cn(muted ? 'text-muted-foreground' : 'text-foreground')}>
              {premium ? row.premium : row.standard}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function AudienceToggle({
  value,
  onChange,
}: {
  value: PlanAudience;
  onChange: (value: PlanAudience) => void;
}) {
  return (
    <div role="tablist" aria-label="Kim uchun" className="inline-flex rounded-full bg-muted p-1">
      {(
        [
          ['student', "O'quvchilar uchun"],
          ['teacher', "O'qituvchilar uchun"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'rounded-full px-4 py-2 text-sm font-semibold transition-colors sm:px-5',
            value === key
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function PlanComparison({
  audience,
  plans,
  selectedPlan,
  onSelectPlan,
  isPremium,
  onChoosePremium,
}: {
  audience: PlanAudience;
  plans: PremiumPlans;
  selectedPlan: PremiumPlanKey;
  onSelectPlan: (plan: PremiumPlanKey) => void;
  isPremium: boolean;
  onChoosePremium: () => void;
}) {
  const rows = FEATURES[audience];
  const plan = plans[selectedPlan];
  // grid-rows-subgrid: ikkala kartaning har bir bo'limi (sarlavha, narx, tugma, ro'yxat)
  // bir xil balandlikda — qatorlar yonma-yon bir chiziqda turadi
  const cardClass =
    'row-span-7 grid grid-rows-subgrid gap-y-4 rounded-[22px] border p-5 sm:p-6';

  return (
    <div className="grid gap-x-5 gap-y-5 md:grid-cols-2">
      {/* Standart */}
      <section aria-labelledby="plan-standard" className={cn(cardClass, 'border-border bg-card')}>
        <h2 id="plan-standard" className="flex min-h-7 items-center text-base font-bold">
          Standart
        </h2>
        <div>
          <p className="font-heading text-xl font-semibold">Boshlash uchun</p>
          <p className="mt-1 text-[15px] text-muted-foreground">Platformaning asosiy imkoniyatlari</p>
        </div>
        <div className="flex items-center rounded-2xl border border-dashed border-border px-4 text-sm text-muted-foreground">
          Muddat tanlash shart emas
        </div>
        <div>
          <p className="font-heading text-[28px] leading-tight font-bold">Bepul</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Muddatsiz, to&apos;lov talab qilinmaydi</p>
        </div>
        <Button size="lg" variant="outline" className="h-11 w-full rounded-full" disabled>
          {isPremium ? 'Bepul tarif' : 'Joriy tarifingiz'}
        </Button>
        <FeatureList rows={rows} premium={false} />
        <div />
      </section>

      {/* Premium */}
      <section
        aria-labelledby="plan-premium"
        className={cn(cardClass, 'border-primary/40 bg-gradient-to-b from-card to-primary-soft shadow-sm')}
      >
        <h2 id="plan-premium" className="flex min-h-7 items-center gap-2 text-base font-bold">
          Premium
          <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-admin">
            {isPremium ? 'FAOL' : 'TAVSIYA'}
          </span>
        </h2>
        <div>
          <p className="font-heading text-xl font-semibold">To&apos;liq imkoniyatlar</p>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {audience === 'teacher'
              ? "Darslarni cheklovsiz, qiziqarli o'tkazing"
              : "Ko'proq olmos va ko'proq mukofot"}
          </p>
        </div>
        <div role="radiogroup" aria-label="Muddat" className="grid grid-cols-4 gap-1 rounded-2xl bg-muted p-1">
          {PLAN_ORDER.filter((key) => plans[key]).map((key) => {
            const active = key === selectedPlan;
            const discount = plans[key].discountPercent;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectPlan(key)}
                className={cn(
                  'flex flex-col items-center rounded-xl px-1 py-1 text-sm font-semibold transition-colors',
                  active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {PLAN_LABELS[key]}
                <span
                  className={cn(
                    'text-xs font-bold',
                    discount > 0 ? 'text-success' : 'text-muted-foreground/70'
                  )}
                >
                  {discount > 0 ? `−${discount}%` : 'oddiy'}
                </span>
              </button>
            );
          })}
        </div>
        <div>
          {plan && (
            <>
              <p className="flex items-baseline gap-1.5">
                <span className="font-heading text-[28px] leading-tight font-bold">{formatPrice(plan.pricePerMonth)}</span>
                <span className="text-muted-foreground">/ oy</span>
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {PLAN_LABELS[selectedPlan]} uchun jami{' '}
                <span className="font-semibold text-foreground">{formatPrice(plan.price)}</span>
              </p>
            </>
          )}
        </div>
        <Button size="lg" className="h-11 w-full rounded-full text-[15px] font-bold" onClick={onChoosePremium}>
          <Sparkles className="size-4" />
          {isPremium ? 'Muddatni uzaytirish' : 'Premium olish'}
        </Button>
        <FeatureList rows={rows} premium />
        <p className="flex items-end gap-2 text-sm text-muted-foreground">
          <InfinityIcon className="mb-0.5 size-4 shrink-0" />
          Avtomatik yechilmaydi — muddat tugagach Standartga qaytasiz
        </p>
      </section>
    </div>
  );
}

