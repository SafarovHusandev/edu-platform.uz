'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Brain, Check, Inbox, Loader2, Presentation, Share2, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ShareToTeacherDialog } from '@/components/teachers/share-to-teacher-dialog';
import { SHARE_STATUS_META, shareDateTime } from '@/components/quizzes/quiz-share-dialogs';
import {
  useAcceptBoardShare,
  useBoardShares,
  useRejectBoardShare,
  useShareBoardItem,
} from '@/hooks/use-board-shares';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';
import type { QuizShareStatus } from '@/types';
import type { BoardShare, BoardShareKind } from '@/types/board-share';

export const BOARD_SHARE_KINDS: Record<
  BoardShareKind,
  { label: string; icon: typeof Brain; editHref: (id: string) => string }
> = {
  'board-lesson': {
    label: 'Interaktiv dars',
    icon: Presentation,
    editHref: (id) => `/super-teacher/lessons/${id}/edit`,
  },
  zakovat: {
    label: 'Zakovat',
    icon: Brain,
    editHref: (id) => `/super-teacher/zakovat/${id}/edit`,
  },
  'live-quiz': {
    label: 'Jonli viktorina',
    icon: Trophy,
    editHref: (id) => `/super-teacher/live-quiz/${id}/edit`,
  },
};

type ShareBoardItemProps = {
  kind: BoardShareKind;
  item: { _id: string; title: string };
};

// Ulashish oynasi — ochilishini chaqiruvchi boshqaradi (masalan, menyu ichidan)
export function ShareBoardItemDialog({
  kind,
  item,
  open,
  onOpenChange,
}: ShareBoardItemProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const share = useShareBoardItem();
  const label = BOARD_SHARE_KINDS[kind].label.toLowerCase();
  return (
    <ShareToTeacherDialog
      open={open}
      onOpenChange={onOpenChange}
      title="O'qituvchiga ulashish"
      description={
        <>
          &quot;{item.title}&quot; ({label}) nusxasi o&apos;qituvchiga yuboriladi. U qabul qilsa,
          o&apos;zining ro&apos;yxatida paydo bo&apos;ladi — sizning materialingiz o&apos;zgarmaydi.
        </>
      }
      pending={share.isPending}
      onShare={(teacher) =>
        share.mutate(
          { kind, itemId: item._id, toTeacherPhone: teacher.phone },
          { onSuccess: () => onOpenChange(false) }
        )
      }
    />
  );
}

// Kartochkadagi "Ulashish" tugmasi — o'z oynasi bilan
export function ShareBoardItemButton({ kind, item }: ShareBoardItemProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="O'qituvchiga ulashish"
        title="O'qituvchiga ulashish"
        onClick={() => setOpen(true)}
      >
        <Share2 className="size-4" />
      </Button>
      <ShareBoardItemDialog kind={kind} item={item} open={open} onOpenChange={setOpen} />
    </>
  );
}

// Hub sahifasidagi "Ulashilganlar" havolasi (kutilayotganlar soni bilan)
export function BoardSharesLink() {
  const isTeacher = useAuthStore((s) => s.user?.role === 'teacher');
  const { data } = useBoardShares('incoming', { status: 'pending' }, { enabled: isTeacher });
  const pending = data?.length ?? 0;
  return (
    <Button variant="outline" size="lg" render={<Link href="/super-teacher/shares" />}>
      <Inbox className="size-4" /> Ulashilganlar
      {pending > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
          {pending}
        </span>
      )}
    </Button>
  );
}

function teacherLabel(teacher: BoardShare['fromTeacher']) {
  if (!teacher || typeof teacher !== 'object') return '—';
  return teacher.phone ? `${teacher.name} · +${teacher.phone}` : teacher.name;
}

const KIND_FILTERS: { value: BoardShareKind | 'all'; label: string }[] = [
  { value: 'all', label: 'Hammasi' },
  { value: 'board-lesson', label: 'Darslar' },
  { value: 'zakovat', label: 'Zakovat' },
  { value: 'live-quiz', label: 'Viktorinalar' },
];

export function BoardSharesPanel() {
  const router = useRouter();
  const [direction, setDirection] = useState<'incoming' | 'outgoing'>('incoming');
  const [kind, setKind] = useState<BoardShareKind | 'all'>('all');
  const { data, isLoading, isError, refetch } = useBoardShares(direction, {
    kind: kind === 'all' ? undefined : kind,
  });
  const { data: pendingIncoming } = useBoardShares('incoming', { status: 'pending' });
  const accept = useAcceptBoardShare();
  const reject = useRejectBoardShare();
  const pendingCount = pendingIncoming?.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 rounded-xl bg-muted p-1">
          {(
            [
              {
                value: 'incoming',
                label: `Menga ulashilganlar${pendingCount > 0 ? ` · ${pendingCount}` : ''}`,
              },
              { value: 'outgoing', label: 'Men ulashganlar' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={direction === tab.value}
              onClick={() => setDirection(tab.value)}
              className={cn(
                'rounded-[9px] px-4 py-2.5 font-semibold transition-colors',
                direction === tab.value
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KIND_FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={kind === f.value ? 'default' : 'outline'}
              onClick={() => setKind(f.value)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-[18px] bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={direction === 'incoming' ? 'Sizga hali material ulashilmagan' : 'Siz hali material ulashmagansiz'}
          description={
            direction === 'outgoing'
              ? "Dars, Zakovat yoki viktorina kartochkasidagi «Ulashish» belgisini bosing"
              : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {data.map((share) => {
            const meta = SHARE_STATUS_META[share.status as QuizShareStatus];
            const StatusIcon = meta.icon;
            const kindMeta = BOARD_SHARE_KINDS[share.kind];
            const KindIcon = kindMeta.icon;
            const accepting = accept.isPending && accept.variables?._id === share._id;
            const rejecting = reject.isPending && reject.variables === share._id;
            return (
              <article
                key={share._id}
                className="flex flex-wrap items-center gap-3.5 rounded-[18px] border border-border bg-card px-4 py-4 sm:px-[18px]"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <KindIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-[1_1_260px]">
                  <div className="font-bold wrap-break-word">{share.title}</div>
                  <div className="text-sm text-muted-foreground">
                    {kindMeta.label} · {direction === 'incoming' ? 'Kimdan: ' : 'Kimga: '}
                    {teacherLabel(direction === 'incoming' ? share.fromTeacher : share.toTeacher)}
                    {share.createdAt && ` · ${shareDateTime(share.createdAt)}`}
                  </div>
                </div>
                {direction === 'incoming' && share.status === 'pending' ? (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="border-destructive/35 text-destructive hover:bg-destructive-soft hover:text-destructive"
                      onClick={() => reject.mutate(share._id)}
                      disabled={accepting || rejecting}
                    >
                      {rejecting ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
                      Rad etish
                    </Button>
                    <Button
                      className="bg-success text-success-foreground hover:bg-success/90"
                      onClick={() =>
                        accept.mutate(share, {
                          onSuccess: (clone) => router.push(kindMeta.editHref(clone._id)),
                        })
                      }
                      disabled={accepting || rejecting}
                    >
                      {accepting ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                      Qabul qilish
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {direction === 'incoming' && share.clonedItem && (
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={kindMeta.editHref(share.clonedItem)} />}
                      >
                        Ochish
                      </Button>
                    )}
                    <Badge className={cn('gap-1 px-3 py-1.5 text-[13px]', meta.className)}>
                      <StatusIcon className="size-3.5" /> {meta.label}
                    </Badge>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
