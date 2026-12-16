'use client';

import { Suspense, useState } from 'react';
import { Check, CheckCheck, FileDown, Gift, Loader2, PackageCheck, SearchX, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { FilterPills } from '@/components/ui/filter-pills';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import { useUrlSearch } from '@/hooks/use-url-search';
import { DiamondIcon } from '@/components/icons/diamond-icon';
import { StatusPill } from '@/components/dashboard/dashboard-ui';
import {
  useAllRedemptions,
  useBulkRedemptions,
  useGroupedRedemptions,
  useApproveRedemption,
  useRejectRedemption,
  useDeliverRedemption,
} from '@/hooks/use-rewards';
import { formatNumber, formatTashkentDateTime } from '@/lib/format';
import { ApiError, downloadFile } from '@/lib/api-client';
import { resolveAssetUrl } from '@/lib/config';
import { cn } from '@/lib/utils';
import type { Redemption, RedemptionActor } from '@/types';

// Bir sahifada nechta o'quvchi (har birining barcha sovg'alari bilan)
const PAGE_SIZE = 10;

type Stage = 'pending' | 'approved' | 'archive';
type ArchiveStatus = 'all' | 'delivered' | 'rejected';

function actorName(actor: RedemptionActor | string | null | undefined) {
  return actor && typeof actor === 'object' ? actor.name : null;
}

function statusLine(redemption: Redemption) {
  switch (redemption.status) {
    case 'pending':
      return 'Olmos yechildi · kutilmoqda';
    case 'approved':
      return `Tasdiqlandi${actorName(redemption.approvedBy) ? ` · ${actorName(redemption.approvedBy)}` : ''} · topshirish kutilmoqda`;
    case 'delivered':
      return `Topshirildi${actorName(redemption.deliveredBy) ? ` · ${actorName(redemption.deliveredBy)}` : ''}${redemption.deliveredAt ? ` · ${formatTashkentDateTime(redemption.deliveredAt)}` : ''}${redemption.deliveryNote ? ` · «${redemption.deliveryNote}»` : ''}`;
    case 'rejected':
      return `Rad etildi${actorName(redemption.rejectedBy) ? ` · ${actorName(redemption.rejectedBy)}` : ''}${redemption.rejectReason ? ` · «${redemption.rejectReason}»` : ''} · olmos qaytarildi`;
  }
}

function AdminRedemptionsPageContent() {
  const [stage, setStage] = useState<Stage>('pending');
  const [archiveStatus, setArchiveStatus] = useState<ArchiveStatus>('all');
  const [page, setPage] = useState(1);
  // Tab almashganda qidiruv saqlanadi (foydalanuvchilar sahifasidagi kabi)
  const [search, setSearch] = useUrlSearch(() => setPage(1));
  // Arxiv "Barchasi": backend bir nechta holatni vergul bilan qabul qiladi
  const status =
    stage === 'archive'
      ? archiveStatus === 'all'
        ? ('delivered,rejected' as const)
        : archiveStatus
      : stage;

  const { data, isLoading, isError, refetch } = useGroupedRedemptions({
    status,
    search: search || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const { data: pendingCount } = useAllRedemptions({ status: 'pending', page: 1, limit: 1 });
  const { data: approvedCount } = useAllRedemptions({ status: 'approved', page: 1, limit: 1 });
  const { data: deliveredCount } = useAllRedemptions({ status: 'delivered', page: 1, limit: 1 });
  const { data: rejectedCount } = useAllRedemptions({ status: 'rejected', page: 1, limit: 1 });

  const approveRedemption = useApproveRedemption();
  const rejectRedemption = useRejectRedemption();
  const deliverRedemption = useDeliverRedemption();
  const bulkRedemptions = useBulkRedemptions();

  const [rejecting, setRejecting] = useState<Redemption | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [delivering, setDelivering] = useState<Redemption | null>(null);
  // Bir o'quvchining tasdiqlangan barcha sovg'alarini birdaniga topshirish
  const [bulkDelivering, setBulkDelivering] = useState<{ name: string; ids: string[] } | null>(
    null
  );
  const [deliveryNote, setDeliveryNote] = useState('');
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);

  const stages: { value: Stage; caption: string; label: string; count: number }[] = [
    {
      value: 'pending',
      caption: '1-bosqich',
      label: 'Kutilmoqda',
      count: pendingCount?.total ?? 0,
    },
    {
      value: 'approved',
      caption: '2-bosqich',
      label: 'Tasdiqlangan',
      count: approvedCount?.total ?? 0,
    },
    {
      value: 'archive',
      caption: 'Arxiv',
      label: 'Tarix',
      count: (deliveredCount?.total ?? 0) + (rejectedCount?.total ?? 0),
    },
  ];

  const [exporting, setExporting] = useState(false);

  async function handleExportPdf() {
    setExporting(true);
    try {
      if (data?.total === 0) {
        toast.info("Yuklab olish uchun so'rovlar yo'q");
        return;
      }
      await downloadFile(
        '/rewards/redemptions/export',
        { status, search: search || undefined },
        `mukofot-sorovlari-${stage}.pdf`
      );
      toast.success('PDF yuklab olindi');
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'PDF tayyorlashda xatolik yuz berdi');
    } finally {
      setExporting(false);
    }
  }

  function handleReject() {
    if (!rejecting) return;
    rejectRedemption.mutate(
      { id: rejecting._id, reason: rejectReason.trim() || undefined },
      { onSuccess: () => setRejecting(null) }
    );
  }

  function handleDeliver() {
    if (bulkDelivering) {
      bulkRedemptions.mutate(
        { action: 'deliver', ids: bulkDelivering.ids, note: deliveryNote.trim() || undefined },
        { onSuccess: () => setBulkDelivering(null) }
      );
      return;
    }
    if (!delivering) return;
    deliverRedemption.mutate(
      { id: delivering._id, note: deliveryNote.trim() || undefined },
      { onSuccess: () => setDelivering(null) }
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Mukofot so'rovlari"
        actions={
          <Button variant="outline" onClick={handleExportPdf} disabled={exporting}>
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileDown className="size-4" />
            )}
            PDF yuklab olish
          </Button>
        }
      />

      <div role="tablist" className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-3">
        {stages.map((item) => {
          const active = stage === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStage(item.value);
                setPage(1);
              }}
              className={cn(
                'rounded-2xl px-3.5 py-3 text-left transition-colors sm:px-4',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card hover:border-primary/40'
              )}
            >
              <span className="block text-xs font-semibold opacity-80 sm:text-[13px]">
                {item.caption}
              </span>
              <span className="mt-1 flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-bold sm:text-[17px]">{item.label}</span>
                <span className="font-heading text-lg font-bold sm:text-[22px]">
                  {formatNumber(item.count)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {stage === 'archive' && (
          <FilterPills
            value={archiveStatus}
            onChange={(v) => {
              setArchiveStatus(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Barchasi' },
              { value: 'delivered', label: 'Topshirilgan', count: deliveredCount?.total },
              { value: 'rejected', label: 'Rad etilgan', count: rejectedCount?.total },
            ]}
          />
        )}
        <DebouncedSearch
          initial={search}
          onSearch={setSearch}
          delay={400}
          placeholder="Student ismi, telefoni yoki sovg'a nomi..."
          label="So'rovlarni qidirish"
          className="w-full sm:ml-auto sm:w-96"
          inputClassName="h-11 rounded-xl"
        />
      </div>

      {isLoading ? (
        <div className="h-72 animate-pulse rounded-[20px] bg-muted" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (!data || data.items.length === 0) && search ? (
        <EmptyState
          icon={SearchX}
          title="Hech narsa topilmadi"
          description={`Bu bo'limda "${search}" bo'yicha so'rov topilmadi. Boshqa bo'limni tanlang yoki boshqa so'z bilan qidiring.`}
          action={
            <Button variant="outline" onClick={() => setSearch('')}>
              Qidiruvni tozalash
            </Button>
          }
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState icon={PackageCheck} title="Bu bo'limda so'rovlar yo'q" />
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((group) => {
              const student = group.student;
              const pendingIds = group.redemptions
                .filter((r) => r.status === 'pending')
                .map((r) => r._id);
              const approvedIds = group.redemptions
                .filter((r) => r.status === 'approved')
                .map((r) => r._id);
              const groupBusy =
                bulkRedemptions.isPending &&
                group.redemptions.some((r) => bulkRedemptions.variables?.ids.includes(r._id));
              const name = student?.name ?? 'Foydalanuvchi';
              return (
                <section
                  key={student?._id ?? group.redemptions[0]?._id}
                  className="overflow-hidden rounded-[20px] border border-border bg-card"
                >
                  <header className="flex flex-wrap items-center gap-3 border-b border-border bg-muted/50 px-5 py-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-heading font-bold text-primary">
                      {name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-[1_1_200px]">
                      <div className="truncate font-bold">{name}</div>
                      <div className="text-sm text-muted-foreground">
                        {[
                          student?.grade?.number
                            ? `${student.grade.number}-${student.grade.letter ?? ''} sinf`
                            : null,
                          student?.phone,
                          student?.tarif === 'premium' ? 'Premium' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {group.count} ta sovg&apos;a
                        </span>
                        ·
                        <DiamondIcon className="size-3.5 text-gold-foreground" />
                        <span className="font-heading font-semibold text-gold-foreground">
                          {formatNumber(group.totalDiamonds)}
                        </span>
                      </span>
                      {pendingIds.length > 1 && (
                        <Button
                          className="bg-success text-success-foreground hover:bg-success/90"
                          disabled={groupBusy}
                          onClick={() =>
                            bulkRedemptions.mutate({ action: 'approve', ids: pendingIds })
                          }
                        >
                          {groupBusy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <CheckCheck className="size-4" />
                          )}
                          Hammasini tasdiqlash ({pendingIds.length})
                        </Button>
                      )}
                      {approvedIds.length > 1 && (
                        <Button
                          disabled={groupBusy}
                          onClick={() => {
                            setBulkDelivering({ name, ids: approvedIds });
                            setDeliveryNote('');
                          }}
                        >
                          <PackageCheck className="size-4" />
                          Hammasini topshirish ({approvedIds.length})
                        </Button>
                      )}
                    </div>
                  </header>
                  {group.redemptions.map((redemption) => {
                    const reward = typeof redemption.reward === 'object' ? redemption.reward : null;
                    const rewardImage = resolveAssetUrl(reward?.image);
                    const approving =
                      approveRedemption.isPending && approveRedemption.variables === redemption._id;
                    return (
                      <div
                        key={redemption._id}
                        className="flex flex-wrap items-center gap-4 border-b border-muted px-5 py-4 last:border-0"
                      >
                        {rewardImage ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({ src: rewardImage, title: reward?.title ?? 'Mukofot' })
                            }
                            aria-label="Rasmni kattalashtirish"
                            className="size-14 shrink-0 cursor-zoom-in overflow-hidden rounded-[14px] bg-muted"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={rewardImage} alt="" className="size-full object-cover" />
                          </button>
                        ) : (
                          <span className="flex size-14 shrink-0 items-center justify-center rounded-[14px] bg-muted text-muted-foreground">
                            <Gift className="size-5" />
                          </span>
                        )}
                        <div className="min-w-0 flex-[1_1_220px]">
                          <div className="flex flex-wrap items-center gap-x-2 font-bold">
                            {reward?.title ?? 'Mukofot'}
                            <span className="flex items-center gap-1 font-heading text-[13px] font-semibold text-gold-foreground">
                              <DiamondIcon className="size-3.5" />
                              {formatNumber(redemption.diamondsSpent)}
                            </span>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {formatTashkentDateTime(redemption.createdAt)}
                          </div>
                          <div
                            className={cn(
                              'mt-0.5 text-[13px]',
                              redemption.status === 'rejected'
                                ? 'text-destructive'
                                : 'text-muted-foreground'
                            )}
                          >
                            {statusLine(redemption)}
                          </div>
                        </div>

                        {redemption.status === 'pending' || redemption.status === 'approved' ? (
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              className="border-destructive/35 text-destructive hover:bg-destructive-soft hover:text-destructive"
                              onClick={() => {
                                setRejecting(redemption);
                                setRejectReason('');
                              }}
                            >
                              <X className="size-4" /> Rad etish
                            </Button>
                            {redemption.status === 'pending' ? (
                              <Button
                                className="bg-success text-success-foreground hover:bg-success/90"
                                disabled={approving}
                                onClick={() => approveRedemption.mutate(redemption._id)}
                              >
                                {approving ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <Check className="size-4" />
                                )}
                                Tasdiqlash
                              </Button>
                            ) : (
                              <Button
                                onClick={() => {
                                  setDelivering(redemption);
                                  setDeliveryNote('');
                                }}
                              >
                                <PackageCheck className="size-4" /> Topshirildi
                              </Button>
                            )}
                          </div>
                        ) : (
                          <StatusPill tone={redemption.status === 'delivered' ? 'success' : 'danger'}>
                            {redemption.status === 'delivered' ? 'Topshirildi' : 'Rad etildi'}
                          </StatusPill>
                        )}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
          <PaginationBar
            page={page}
            totalPages={data.totalPages}
            total={data.total}
            itemLabel="o'quvchi"
            onPageChange={setPage}
          />
        </>
      )}

      <Dialog open={!!rejecting} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>So&apos;rovni rad etish</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {formatNumber(rejecting?.diamondsSpent ?? 0)} olmos o&apos;quvchiga qaytariladi.
          </p>
          <Textarea
            placeholder="Rad etish sababi (o'quvchiga ko'rinadi)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            maxLength={500}
          />
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={rejectRedemption.isPending}
            >
              {rejectRedemption.isPending && <Loader2 className="size-4 animate-spin" />}
              Rad etish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!delivering || !!bulkDelivering}
        onOpenChange={(open) => {
          if (open) return;
          setDelivering(null);
          setBulkDelivering(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bulkDelivering
                ? `${bulkDelivering.name}: ${bulkDelivering.ids.length} ta mukofot topshirildi`
                : 'Mukofot topshirildi deb belgilash'}
            </DialogTitle>
          </DialogHeader>
          {bulkDelivering && (
            <p className="text-sm text-muted-foreground">
              O&apos;quvchining tasdiqlangan barcha sovg&apos;alari topshirildi deb belgilanadi.
              O&apos;quvchiga bitta umumiy bildirishnoma boradi.
            </p>
          )}
          <Textarea
            placeholder="Topshirish haqida izoh (ixtiyoriy)"
            value={deliveryNote}
            onChange={(e) => setDeliveryNote(e.target.value)}
            maxLength={500}
          />
          <DialogFooter>
            <Button
              onClick={handleDeliver}
              disabled={deliverRedemption.isPending || bulkRedemptions.isPending}
            >
              {(deliverRedemption.isPending || bulkRedemptions.isPending) && (
                <Loader2 className="size-4 animate-spin" />
              )}
              Topshirildi deb belgilash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-lg p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">{previewImage?.title}</DialogTitle>
          {previewImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewImage.src}
              alt={previewImage.title}
              className="max-h-[80vh] w-full rounded-xl object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminRedemptionsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
      <AdminRedemptionsPageContent />
    </Suspense>
  );
}
