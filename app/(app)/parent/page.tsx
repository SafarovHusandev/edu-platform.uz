'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Flame, HeartHandshake, Link2, Loader2, Send } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { DashboardGreeting, StatusPill } from '@/components/dashboard/dashboard-ui';
import { gradeText, scoreTone } from '@/components/parents/child-ui';
import { DiamondIcon } from '@/components/icons/diamond-icon';
import { RecentNotifications } from '@/components/dashboard/recent-notifications';
import { useLinkChild, useMyChildren } from '@/hooks/use-parents';
import { useAuthStore } from '@/store/auth-store';
import { resolveAssetUrl } from '@/lib/config';
import { formatNumber, formatRelativeTime, initials } from '@/lib/format';
import type { ParentChildItem } from '@/types/parent';

const CODE_LENGTH = 6;

function LinkChildCard({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Farzand ulashgan havola / QR: /parent?code=XXXXXX — kod tayyor to'ldiriladi
  const fromLink = searchParams.get('code') ?? '';
  const [code, setCode] = useState(fromLink);
  const linkChild = useLinkChild();
  const normalized = code.replace(/[^0-9a-z]/gi, '').toUpperCase().slice(0, CODE_LENGTH);
  const prefilled = !!fromLink && normalized.length === CODE_LENGTH;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (normalized.length !== CODE_LENGTH) return;
    linkChild.mutate(normalized, {
      onSuccess: () => {
        setCode('');
        if (fromLink) router.replace('/parent');
      },
    });
  }

  return (
    <section
      className={`flex flex-col gap-3 rounded-[20px] border bg-card p-5 ${
        prefilled ? 'border-primary ring-4 ring-primary/15' : 'border-border'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Link2 className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-bold">{compact ? 'Yana farzand ulash' : 'Farzandingizni ulang'}</h2>
          <p className="text-sm text-muted-foreground">
            {prefilled
              ? "Farzandingiz yuborgan kod to'ldirildi — «Ulash» tugmasini bosing."
              : <>Farzandingiz profilida &laquo;Ota-ona kodi&raquo; bo&apos;limidan 6 belgili kod oladi.</>}
          </p>
        </div>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <Input
          value={normalized}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Masalan: K7M2QX"
          aria-label="Ota-ona kodi"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="h-11 font-mono text-lg tracking-[0.3em] uppercase"
        />
        <Button
          type="submit"
          className="h-11 shrink-0 px-5"
          disabled={normalized.length !== CODE_LENGTH || linkChild.isPending}
        >
          {linkChild.isPending ? <Loader2 className="size-4 animate-spin" /> : 'Ulash'}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        Kod ishlamasa, maktab administratoriga murojaat qiling — u farzandingizni qo&apos;lda
        ulab beradi.
      </p>
    </section>
  );
}

function ChildCard({ item }: { item: ParentChildItem }) {
  const { child, quizStats } = item;
  const grade = gradeText(child.grade);

  return (
    <Link
      href={`/parent/children/${child._id}`}
      className="group flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5 transition-colors hover:border-primary/40"
    >
      <div className="flex items-center gap-3.5">
        <Avatar className="size-14">
          <AvatarImage src={resolveAssetUrl(child.avatar)} alt={child.name} />
          <AvatarFallback className="bg-primary font-heading text-lg font-bold text-primary-foreground">
            {initials(child.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold wrap-break-word">{child.name}</p>
          <p className="text-sm text-muted-foreground">
            {[
              grade,
              child.lastLogin ? `faol: ${formatRelativeTime(child.lastLogin)}` : 'hali kirmagan',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5">
            <StatusPill tone="primary" className="text-xs">
              <DiamondIcon className="size-3.5" />
              {formatNumber(child.diamonds ?? 0)} olmos
            </StatusPill>
            {(child.streakCount ?? 0) > 0 && (
              <StatusPill tone="warning" className="text-xs">
                <Flame className="size-3.5" />
                {child.streakCount} kun
              </StatusPill>
            )}
          </p>
        </div>
        <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-muted/60 p-2.5">
          <dt className="text-xs text-muted-foreground">O&apos;rtacha ball</dt>
          <dd className="mt-1">
            {quizStats.averageScore != null ? (
              <StatusPill tone={scoreTone(quizStats.averageScore)} className="text-sm">
                {quizStats.averageScore}%
              </StatusPill>
            ) : (
              <span className="font-bold">—</span>
            )}
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 p-2.5">
          <dt className="text-xs text-muted-foreground">Testlar</dt>
          <dd className="mt-1 font-heading text-lg font-bold tabular-nums">
            {quizStats.finishedCount}
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 p-2.5">
          <dt className="text-xs text-muted-foreground">30 kunda</dt>
          <dd className="mt-1 font-heading text-lg font-bold tabular-nums">
            {quizStats.last30DaysCount}
          </dd>
        </div>
      </dl>
    </Link>
  );
}

export default function ParentHomePage() {
  const user = useAuthStore((s) => s.user);
  const { data: children, isLoading, isError, refetch } = useMyChildren();
  const firstName = user?.name?.split(' ')[0] || 'Hurmatli ota-ona';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 sm:gap-6">
      <DashboardGreeting
        title={`Salom, ${firstName}!`}
        subtitle="Farzandlaringizning test natijalari va faolligini shu yerda kuzatasiz"
      />

      {!user?.telegramId && (
        <Link
          href="/profile"
          className="flex items-center gap-3.5 rounded-[20px] bg-primary-soft p-4 transition-colors hover:bg-primary-soft/70"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Send className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Telegramni ulang</span>
            <span className="block text-sm text-secondary-foreground">
              Farzandingiz test topshirishi bilan natija va har yakshanba haftalik hisobot
              Telegramga keladi
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-primary" />
        </Link>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse rounded-[20px] bg-muted" />
              ))}
            </div>
          ) : children && children.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {children.map((item) => (
                <ChildCard key={item.linkId} item={item} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-[20px] border border-dashed border-input bg-card px-5 py-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                <HeartHandshake className="size-7" />
              </span>
              <p className="font-bold">Hali farzand ulanmagan</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Farzandingizdan profilidagi ota-ona kodini so&apos;rang va uni yon tomondagi
                maydonga kiriting.
              </p>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Suspense>
            <LinkChildCard compact={!!children?.length} />
          </Suspense>
          <RecentNotifications />
        </div>
      </div>
    </div>
  );
}
