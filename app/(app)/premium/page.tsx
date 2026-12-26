'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  BadgeCheck,
  Check,
  CircleAlert,
  CreditCard,
  Loader2,
  ShieldCheck,
  TicketPercent,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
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

// formatPrice(0) "Bepul" qaytaradi — balans uchun "0 so'm" kerak
const formatBalance = (value: number) => `Balans: ${value ? formatPrice(value) : "0 so'm"}`;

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
  const [promoOpen, setPromoOpen] = useState(false);
  // Oyna ochilgan payt — yangi tugash sanasini hisoblash uchun (render'da Date.now() yo'q)
  const [openedAt, setOpenedAt] = useState(0);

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
  // 1 oylik narxda shuncha muddat olinganda to'lanadigan summaga nisbatan
  const monthly = plans?.['30d'];
  const savings =
    selected && monthly
      ? Math.max(
          0,
          Math.round((monthly.price * selected.days) / monthly.days / 1000) * 1000 - selected.price
        )
      : 0;
  // Yangi muddat faol premium ustiga qo'shiladi (backend ham shunday uzaytiradi)
  const currentExpiry =
    isPremium && user?.premiumExpiresAt ? new Date(user.premiumExpiresAt).getTime() : 0;
  const newExpiry =
    selected && openedAt
      ? new Date(Math.max(openedAt, currentExpiry) + selected.days * 24 * 60 * 60 * 1000)
      : null;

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <h1 className="font-heading text-2xl font-semibold sm:text-[26px]">Tarifingizni tanlang</h1>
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
            onChoosePremium={() => {
              setOpenedAt(Date.now());
              setCheckoutOpen(true);
            }}
          />

          <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
            <DialogContent className="grid max-h-[calc(100svh-2rem)] gap-0 overflow-y-auto rounded-[24px] p-0 sm:max-w-[760px] md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:overflow-hidden">
              <div className="flex flex-col gap-6 p-6 sm:p-7">
                <div>
                  <DialogTitle className="pr-8 font-heading text-xl font-semibold md:pr-0">
                    {isPremium ? 'Muddatni uzaytirish' : 'Premium olish'}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-[15px]">
                    {PLAN_LABELS[selectedPlan]} · {selected?.days} kun
                  </DialogDescription>
                </div>

                {freeByPromo ? (
                  <p className="flex items-start gap-2.5 rounded-2xl bg-success-soft p-4 text-sm font-semibold text-success">
                    <BadgeCheck className="size-5 shrink-0" />
                    Promokod to&apos;liq qopladi — Premium to&apos;lovsiz darhol faollashadi.
                  </p>
                ) : (
                  <fieldset className="flex flex-col gap-2.5">
                    <legend className="mb-2.5 text-sm font-semibold">To&apos;lov usuli</legend>
                    {(
                      [
                        {
                          value: 'card',
                          icon: CreditCard,
                          title: 'Bank kartasi',
                          note: "Multicard to'lov sahifasiga o'tasiz",
                          disabled: false,
                        },
                        {
                          value: 'balance',
                          icon: Wallet,
                          title: 'Hamyon balansi',
                          note: balanceEnough
                            ? `${formatBalance(balance)} · darhol faollashadi`
                            : `${formatBalance(balance)} · mablag' yetarli emas`,
                          disabled: !balanceEnough,
                        },
                      ] as const
                    ).map((option) => {
                      const active = method === option.value;
                      return (
                        <label
                          key={option.value}
                          className={cn(
                            'flex cursor-pointer items-center gap-3.5 rounded-2xl border-2 p-3.5 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                            active
                              ? 'border-primary bg-primary-soft/60'
                              : 'border-border hover:border-primary/40',
                            option.disabled && 'cursor-not-allowed opacity-55 hover:border-border'
                          )}
                        >
                          <input
                            type="radio"
                            name="pay-method"
                            value={option.value}
                            checked={active}
                            disabled={option.disabled}
                            onChange={() => setMethod(option.value)}
                            className="sr-only"
                          />
                          <span
                            className={cn(
                              'flex size-10 shrink-0 items-center justify-center rounded-xl',
                              active
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            <option.icon className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{option.title}</span>
                            <span className="block text-sm text-muted-foreground">
                              {option.note}
                            </span>
                          </span>
                          <span
                            className={cn(
                              'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                              active
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border'
                            )}
                          >
                            {active && <Check className="size-3" strokeWidth={3} />}
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                )}

                {promoOpen || promoCode ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="promo" className="text-sm font-semibold">
                      Promokod
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="promo"
                        autoFocus={promoOpen && !promoCode}
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setAppliedCode(promoCode.trim() || undefined);
                          }
                        }}
                        placeholder="Masalan, BAHOR20"
                        className={cn('h-11', promoApplied && 'border-success')}
                      />
                      <Button
                        type="button"
                        variant={promoApplied ? 'secondary' : 'outline'}
                        className={cn(
                          'h-11 shrink-0',
                          promoApplied && 'bg-success-soft text-success'
                        )}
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
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
                        <CircleAlert className="size-3.5 shrink-0" />{' '}
                        {promoPreview.error instanceof ApiError
                          ? promoPreview.error.message
                          : 'Promokod topilmadi yoki amal qilmaydi'}
                      </span>
                    )}
                    {promoState === 'too-small' && (
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
                        <CircleAlert className="size-3.5 shrink-0" /> {PROMO_TOO_SMALL_MESSAGE}
                      </span>
                    )}
                    {promoApplied && promoState !== 'too-small' && (
                      <span className="text-sm font-semibold text-success">
                        −{promoPreview.data!.discountPercent}% chegirma qo&apos;llandi
                      </span>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPromoOpen(true)}
                    className="flex w-fit items-center gap-2 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <TicketPercent className="size-4" /> Promokodingiz bormi?
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-4 border-t border-border bg-muted/60 p-6 sm:p-7 md:border-t-0 md:border-l">
                <h3 className="font-semibold md:pr-8">Buyurtma</h3>
                <dl className="flex flex-col gap-2.5 text-[15px] [&>div]:flex [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-3 [&_dd]:font-semibold [&_dd]:whitespace-nowrap [&_dt]:text-muted-foreground">
                  <div>
                    <dt>Premium, {PLAN_LABELS[selectedPlan]}</dt>
                    <dd>{formatPrice((selected?.price ?? 0) + savings)}</dd>
                  </div>
                  {savings > 0 && selected && (
                    <div>
                      <dt>Chegirma −{selected.discountPercent}%</dt>
                      <dd className="text-success">−{formatPrice(savings)}</dd>
                    </div>
                  )}
                  {promoApplied && selected && total < selected.price && (
                    <div>
                      <dt>Promokod −{promoPreview.data!.discountPercent}%</dt>
                      <dd className="text-success">−{formatPrice(selected.price - total)}</dd>
                    </div>
                  )}
                  {newExpiry && (
                    <div>
                      <dt>Amal qiladi</dt>
                      <dd>{formatDate(newExpiry)} gacha</dd>
                    </div>
                  )}
                </dl>
                <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
                  <span className="font-semibold">Jami</span>
                  <span className="font-heading text-2xl font-bold whitespace-nowrap">
                    {formatPrice(total)}
                  </span>
                </div>

                <Button
                  size="lg"
                  className="mt-auto h-12 w-full rounded-full text-base font-bold"
                  onClick={handleCheckout}
                  disabled={
                    createPayment.isPending ||
                    !selected ||
                    promoState === 'too-small' ||
                    (!freeByPromo && method === 'balance' && !balanceEnough)
                  }
                >
                  {createPayment.isPending && <Loader2 className="size-4 animate-spin" />}
                  {freeByPromo
                    ? 'Bepul faollashtirish'
                    : method === 'balance'
                      ? `Balansdan to'lash`
                      : `${formatPrice(total)} to'lash`}
                </Button>
                <p className="flex items-center justify-center gap-1.5 text-center text-sm text-muted-foreground">
                  <ShieldCheck className="size-4 shrink-0" />
                  Avtomatik yechib olinmaydi
                </p>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
