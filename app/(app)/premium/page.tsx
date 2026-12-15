'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, CircleAlert, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useCreatePayment, usePremiumPlans } from '@/hooks/use-payment';
import { usePromoPreview } from '@/hooks/use-promo-codes';
import { refreshCurrentUser } from '@/hooks/use-auth';
import { useAuthStore } from '@/store/auth-store';
import { daysUntil, formatDate, formatPrice } from '@/lib/format';
import {
  AudienceToggle,
  PlanComparison,
  PLAN_LABELS,
  POPULAR_PLAN,
  type PlanAudience,
} from '@/components/premium/plan-comparison';
import { cn } from '@/lib/utils';
import { ApiError } from '@/lib/api-client';
import { PROMO_TOO_SMALL_MESSAGE, promoAmountState } from '@/lib/payment-status';
import type { PremiumPlanKey } from '@/types';

type PayMethod = 'card' | 'balance';

export default function PremiumPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data: plans, isLoading, isError, refetch } = usePremiumPlans();
  const createPayment = useCreatePayment();

  const [selectedPlan, setSelectedPlan] = useState<PremiumPlanKey>(POPULAR_PLAN);
  const [promoCode, setPromoCode] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | undefined>(undefined);
  const [method, setMethod] = useState<PayMethod>('card');
  // Tanlanmaguncha foydalanuvchi roliga mos bo'lim ko'rsatiladi
  const [audienceChoice, setAudience] = useState<PlanAudience | null>(null);
  const audience = audienceChoice ?? (user?.role === 'teacher' ? 'teacher' : 'student');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const promoPreview = usePromoPreview({
    code: appliedCode,
    purpose: 'premium',
    plan: selectedPlan,
  });
  // Promo kod faqat "Qo'llash" bosilganda so'raladi — input o'zgarsa natija eskiradi
  const codeMatchesApplied = !!appliedCode && appliedCode === promoCode.trim();
  const promoApplied = codeMatchesApplied && !!promoPreview.data;

  const isPremium = user?.tarif === 'premium';
  const daysLeft = user?.premiumExpiresAt ? daysUntil(user.premiumExpiresAt) : null;
  const selected = plans?.[selectedPlan];
  const total = (promoApplied ? promoPreview.data?.finalAmount : undefined) ?? selected?.price ?? 0;
  const balance = user?.balance ?? 0;
  const balanceEnough = balance >= total;
  const promoState = promoApplied ? promoAmountState(promoPreview.data?.finalAmount) : 'none';
  const freeByPromo = promoState === 'free';

  function handleCheckout() {
    // 100% promokod: server to'lovni darhol yakunlaydi, checkout kerak emas
    const useBalance = !freeByPromo && method === 'balance';
    createPayment.mutate(
      {
        purpose: 'premium',
        plan: selectedPlan,
        promoCode: promoApplied ? promoCode.trim() : undefined,
        useBalance,
        returnUrl: useBalance || freeByPromo ? undefined : `${window.location.origin}/premium`,
      },
      {
        onSuccess: async (invoice) => {
          if (invoice.paidWithBalance) {
            setCheckoutOpen(false);
            await refreshCurrentUser();
            toast.success('Premium faollashtirildi!');
            return;
          }
          if (invoice.checkoutUrl) {
            window.location.href = invoice.checkoutUrl;
            return;
          }
          router.push(
            user?.role === 'student'
              ? `/student/payment/${invoice.invoiceId}`
              : `/payment/${invoice.invoiceId}`
          );
        },
      }
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col items-center gap-4 pt-2 text-center">
        <h1 className="font-heading text-3xl font-bold sm:text-4xl">Tarifingizni tanlang</h1>
        <p className="max-w-xl text-muted-foreground">
          {isPremium && user?.premiumExpiresAt
            ? daysLeft !== null && daysLeft <= 5
              ? `Premium ${daysLeft <= 0 ? 'muddati tugadi' : `${daysLeft} kundan keyin tugaydi`} — yangi muddat bilan uzaytiring.`
              : `Premium ${formatDate(user.premiumExpiresAt)} gacha faol. Yangi muddat joriy muddat ustiga qo'shiladi.`
            : 'Standart va Premium farqini solishtiring — Premium istalgan muddatga olinadi.'}
        </p>
        <AudienceToggle value={audience} onChange={setAudience} />
      </header>

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-[520px] animate-pulse rounded-[24px] bg-muted" />
          ))}
        </div>
      ) : isError || !plans ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <>
          <PlanComparison
            audience={audience}
            plans={plans}
            selectedPlan={selectedPlan}
            onSelectPlan={setSelectedPlan}
            isPremium={isPremium}
            onChoosePremium={() => setCheckoutOpen(true)}
          />

          <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
            <DialogContent className="grid max-h-[calc(100svh-2rem)] gap-6 overflow-y-auto rounded-[24px] p-5 sm:max-w-3xl sm:p-7 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-5">
                <DialogTitle className="pr-8 text-lg font-bold">To&apos;lov</DialogTitle>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="promo" className="text-sm font-semibold">
                    Promokod
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="promo"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setAppliedCode(promoCode.trim() || undefined);
                        }
                      }}
                      placeholder="Ixtiyoriy"
                      className={cn('h-11', promoApplied && 'border-success')}
                    />
                    <Button
                      type="button"
                      variant={promoApplied ? 'secondary' : 'outline'}
                      className={cn('h-11 shrink-0', promoApplied && 'bg-success-soft text-success')}
                      onClick={() => setAppliedCode(promoCode.trim() || undefined)}
                      disabled={!promoCode.trim() || promoPreview.isFetching}
                    >
                      {promoPreview.isFetching ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : promoApplied ? (
                        <Check className="size-4" />
                      ) : null}
                      {promoApplied ? "Qo'llandi" : "Qo'llash"}
                    </Button>
                  </div>
                  {codeMatchesApplied && promoPreview.isError && (
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-destructive">
                      <CircleAlert className="size-3.5 shrink-0" />{' '}
                      {promoPreview.error instanceof ApiError
                        ? promoPreview.error.message
                        : 'Promokod topilmadi yoki amal qilmaydi'}
                    </span>
                  )}
                  {promoState === 'too-small' && (
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-destructive">
                      <CircleAlert className="size-3.5 shrink-0" /> {PROMO_TOO_SMALL_MESSAGE}
                    </span>
                  )}
                  {promoApplied && promoState !== 'too-small' && (
                    <span className="text-[13px] font-semibold text-success">
                      −{promoPreview.data!.discountPercent}% chegirma qo&apos;llandi
                    </span>
                  )}
                </div>

                {freeByPromo ? (
                  <p className="rounded-[14px] bg-success-soft p-3.5 text-sm font-semibold text-success">
                    Promokod to&apos;liq qopladi — Premium to&apos;lovsiz darhol faollashadi.
                  </p>
                ) : (
                  <fieldset className="flex flex-col gap-2.5">
                    <legend className="mb-2 text-sm font-semibold">To&apos;lov usuli</legend>
                    {(
                      [
                        {
                          value: 'card',
                          title: 'Multicard',
                          note: "Karta orqali — to'lov sahifasiga o'tasiz",
                          disabled: false,
                        },
                        {
                          value: 'balance',
                          title: 'Hamyon balansidan',
                          note: `Balans: ${balance ? formatPrice(balance) : "0 so'm"}${balanceEnough ? ' · darhol faollashadi' : ' · yetarli emas'}`,
                          disabled: !balanceEnough,
                        },
                      ] as const
                    ).map((option) => (
                      <label
                        key={option.value}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-[14px] border-2 p-3.5 transition-colors',
                          method === option.value && 'bg-primary-soft/50',
                          method === option.value ? 'border-primary' : 'border-border',
                          option.disabled && 'cursor-not-allowed opacity-60'
                        )}
                      >
                        <input
                          type="radio"
                          name="pay-method"
                          value={option.value}
                          checked={method === option.value}
                          disabled={option.disabled}
                          onChange={() => setMethod(option.value)}
                          className="size-[18px] accent-primary"
                        />
                        <span>
                          <span className="block font-bold">{option.title}</span>
                          <span className="block text-[13px] text-muted-foreground">{option.note}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>

              <div className="flex flex-col gap-3 rounded-[20px] bg-muted/60 p-5">
                <h3 className="font-bold">Buyurtma</h3>
                <dl className="flex flex-col gap-2 text-[15px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Tarif</dt>
                    <dd className="font-semibold">Premium</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Muddat</dt>
                    <dd className="font-semibold">
                      {PLAN_LABELS[selectedPlan]} · {selected?.days} kun
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Narx</dt>
                    <dd className="font-semibold">{formatPrice(selected?.price ?? 0)}</dd>
                  </div>
                  {promoApplied && selected && total < selected.price && (
                    <div className="flex justify-between gap-3 text-success">
                      <dt>Promokod</dt>
                      <dd className="font-semibold">−{formatPrice(selected.price - total)}</dd>
                    </div>
                  )}
                </dl>
                <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
                  <span className="font-semibold">Jami</span>
                  <span className="font-heading text-2xl font-bold">{formatPrice(total)}</span>
                </div>

                <Button
                  size="lg"
                  className="h-[52px] w-full text-base font-bold"
                  onClick={handleCheckout}
                  disabled={
                    createPayment.isPending ||
                    !selected ||
                    promoState === 'too-small' ||
                    (!freeByPromo && method === 'balance' && !balanceEnough)
                  }
                >
                  {createPayment.isPending && <Loader2 className="size-4 animate-spin" />}
                  {freeByPromo ? 'Bepul faollashtirish' : "To'lash"}
                </Button>
                {isPremium && (
                  <p className="text-center text-[13px] text-muted-foreground">
                    Yangi muddat joriy muddat ustiga qo&apos;shiladi
                  </p>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
