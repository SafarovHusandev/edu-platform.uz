'use client';

import { useState } from 'react';
import { Gift } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SectionCard, StatusPill, type StatusPillTone } from '@/components/dashboard/dashboard-ui';
import { DiamondIcon } from '@/components/icons/diamond-icon';
import { useChildDiamonds, useChildRewards } from '@/hooks/use-parents';
import { resolveAssetUrl } from '@/lib/config';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ChildDiamondSource, ChildRedemption } from '@/types/parent';

// Ota-onaga tushunarli bo'lishi uchun "nima uchun" ko'rinishida
const SOURCE_LABELS: Record<ChildDiamondSource, string> = {
  quiz: 'Test uchun',
  lesson: 'Dars tugatgani uchun',
  spin: 'Kunlik savol',
  live_quiz: 'Jonli test',
  reward: "Sovg'a oldi",
  reward_refund: "Sovg'a qaytarildi",
  attempt_revoked: 'Test bekor qilindi',
  admin_adjust: 'Maktab tomonidan',
};

const REDEMPTION_PILL: Record<ChildRedemption['status'], { label: string; tone: StatusPillTone }> = {
  pending: { label: "Ko'rib chiqilmoqda", tone: 'warning' },
  approved: { label: 'Tasdiqlandi', tone: 'primary' },
  delivered: { label: 'Qo\'liga berildi', tone: 'success' },
  rejected: { label: 'Rad etildi', tone: 'danger' },
};

function ListSkeleton() {
  return <div className="m-5 h-40 animate-pulse rounded-xl bg-muted" />;
}

export function ChildDiamondsSection({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useChildDiamonds(studentId, page);

  return (
    <SectionCard
      title="Olmoslar"
      flush
      action={
        data?.summary && (
          <span className="flex items-center gap-3 text-sm tabular-nums">
            <span className="font-semibold text-success">+{formatNumber(data.summary.totalEarned)}</span>
            <span className="font-semibold text-destructive">
              −{formatNumber(data.summary.totalSpent)}
            </span>
          </span>
        )
      }
    >
      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <ListSkeleton />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="Hali olmos to'planmagan"
          description="Test va darslarni tugatgani sari olmos oladi"
          className="m-5 py-10"
        />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {data.items.map((e) => {
              const earn = e.type === 'earn';
              return (
                <li key={e._id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold wrap-break-word">
                      {SOURCE_LABELS[e.source] ?? 'Boshqa'}
                    </p>
                    <p className="text-sm text-muted-foreground wrap-break-word">
                      {[e.title, formatDateTime(e.createdAt)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 font-bold tabular-nums',
                      earn ? 'text-success' : 'text-destructive'
                    )}
                  >
                    {earn ? '+' : '−'}
                    {formatNumber(e.amount)}
                    <DiamondIcon className="size-4" />
                  </span>
                </li>
              );
            })}
          </ul>
          <PaginationBar
            className="mt-0 border-t border-border px-5 py-3"
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="yozuv"
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
}

function RedemptionRow({ r }: { r: ChildRedemption }) {
  const pill = REDEMPTION_PILL[r.status] ?? { label: r.status, tone: 'neutral' as const };
  const image = r.reward?.image ? resolveAssetUrl(r.reward.image) : null;
  const when =
    r.status === 'delivered' && r.deliveredAt
      ? `berildi: ${formatDate(r.deliveredAt)}`
      : `so'radi: ${formatDate(r.createdAt)}`;

  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-full object-cover" />
        ) : (
          <Gift className="size-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold wrap-break-word">
          {r.reward?.title ?? <span className="text-muted-foreground">O&apos;chirilgan sovg&apos;a</span>}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <DiamondIcon className="size-3.5" />
            {formatNumber(r.diamondsSpent)}
          </span>
          <span>· {when}</span>
        </p>
        {r.status === 'rejected' && r.rejectReason && (
          <p className="mt-0.5 text-xs text-destructive wrap-break-word">Sabab: {r.rejectReason}</p>
        )}
      </div>
      <StatusPill tone={pill.tone} className="shrink-0">
        {pill.label}
      </StatusPill>
    </li>
  );
}

export function ChildRewardsSection({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useChildRewards(studentId, page);

  return (
    <SectionCard title="Sovg'alar" flush>
      {isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <ListSkeleton />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="Hali sovg'a so'ramagan"
          description="Olmoslarini sovg'alar do'konida almashtirishi mumkin"
          className="m-5 py-10"
        />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {data.items.map((r) => (
              <RedemptionRow key={r._id} r={r} />
            ))}
          </ul>
          <PaginationBar
            className="mt-0 border-t border-border px-5 py-3"
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="sovg'a"
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
}
