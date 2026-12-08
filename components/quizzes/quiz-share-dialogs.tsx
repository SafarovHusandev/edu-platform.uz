'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, CheckCircle2, Clock, Inbox, Loader2, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import {
  useAcceptQuizShare,
  useQuizShares,
  useRejectQuizShare,
  useShareQuiz,
} from '@/hooks/use-quizzes';
import { ShareToTeacherDialog } from '@/components/teachers/share-to-teacher-dialog';
import { cn } from '@/lib/utils';
import type { Quiz, QuizShare, QuizShareStatus } from '@/types';

export const SHARE_STATUS_META: Record<
  QuizShareStatus,
  { label: string; className: string; icon: typeof Clock }
> = {
  pending: {
    label: 'Kutilmoqda',
    className: 'bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/20 dark:text-amber-400',
    icon: Clock,
  },
  accepted: {
    label: 'Qabul qilingan',
    className: 'bg-success/10 text-success ring-1 ring-success/20',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    className: 'bg-destructive/10 text-destructive ring-1 ring-destructive/20',
    icon: XCircle,
  },
};

function quizTitle(share: QuizShare) {
  if (share.quiz && typeof share.quiz === 'object') return share.quiz.title;
  return 'Test';
}

function teacherLabel(teacher: QuizShare['fromTeacher']) {
  if (!teacher || typeof teacher !== 'object') return '—';
  return teacher.phone ? `${teacher.name} · +${teacher.phone}` : teacher.name;
}

interface ShareQuizDialogProps {
  quiz: Pick<Quiz, '_id' | 'title'> | null;
  onOpenChange: (open: boolean) => void;
}

// Faqat standalone testlar ulashiladi — qabul qiluvchi o'qituvchiga testning
// nusxasi yaratiladi, asl test esa o'zgarmaydi.
export function ShareQuizDialog({ quiz, onOpenChange }: ShareQuizDialogProps) {
  const shareQuiz = useShareQuiz();
  return (
    <ShareToTeacherDialog
      open={!!quiz}
      onOpenChange={onOpenChange}
      title="Testni ulashish"
      description={
        <>
          &quot;{quiz?.title}&quot; testining nusxasi o&apos;qituvchiga yuboriladi. U qabul qilsa,
          test uning testlari ro&apos;yxatida paydo bo&apos;ladi — sizning testingiz
          o&apos;zgarmaydi.
        </>
      }
      pending={shareQuiz.isPending}
      onShare={(teacher) => {
        if (!quiz) return;
        shareQuiz.mutate(
          { quizId: quiz._id, toTeacherPhone: teacher.phone },
          { onSuccess: () => onOpenChange(false) }
        );
      }}
    />
  );
}

export function shareDateTime(value?: string) {
  if (!value) return null;
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "Ulashilgan testlar" sahifasi (edu-platform-dizayn: QuizShares)
export function QuizSharesPanel() {
  const router = useRouter();
  const [direction, setDirection] = useState<'incoming' | 'outgoing'>('incoming');
  const [status, setStatus] = useState<QuizShareStatus | 'all'>('all');
  const { data, isLoading, isError, refetch } = useQuizShares(
    direction,
    status === 'all' ? undefined : status
  );
  const { data: pendingIncoming } = useQuizShares('incoming', 'pending');
  const acceptShare = useAcceptQuizShare();
  const rejectShare = useRejectQuizShare();
  const pendingCount = pendingIncoming?.length ?? 0;

  function handleAccept(shareId: string) {
    acceptShare.mutate(shareId, {
      // Nusxa nofaol va eski sinflar bilan keladi — o'qituvchi darhol o'z
      // sinfini tanlashi kerak, aks holda test boshqa sinf uchun qolib ketadi.
      onSuccess: (clonedQuiz) => router.push(`/teacher/quizzes/${clonedQuiz._id}?shared=1`),
    });
  }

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
        <Select
          value={status}
          onValueChange={(v) => setStatus((v as QuizShareStatus | 'all') ?? 'all')}
          items={{
            all: 'Barcha holatlar',
            pending: 'Kutilmoqda',
            accepted: 'Qabul qilingan',
            rejected: 'Rad etilgan',
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Holati" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha holatlar</SelectItem>
            <SelectItem value="pending">Kutilmoqda</SelectItem>
            <SelectItem value="accepted">Qabul qilingan</SelectItem>
            <SelectItem value="rejected">Rad etilgan</SelectItem>
          </SelectContent>
        </Select>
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
          title={
            direction === 'incoming'
              ? 'Sizga hali test ulashilmagan'
              : 'Siz hali test ulashmagansiz'
          }
          description={
            direction === 'outgoing'
              ? 'Testlarim sahifasida mustaqil test yonidagi «Ulashish» tugmasini bosing'
              : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {data.map((share) => {
            const meta = SHARE_STATUS_META[share.status];
            const StatusIcon = meta.icon;
            const accepting = acceptShare.isPending && acceptShare.variables === share._id;
            const rejecting = rejectShare.isPending && rejectShare.variables === share._id;
            const cloned =
              share.clonedQuiz && typeof share.clonedQuiz === 'object' ? share.clonedQuiz : null;
            return (
              <article
                key={share._id}
                className="flex flex-wrap items-center gap-3.5 rounded-[18px] border border-border bg-card px-4 py-4 sm:px-[18px]"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft font-heading font-bold text-primary">
                  T
                </span>
                <div className="min-w-0 flex-[1_1_260px]">
                  <div className="font-bold wrap-break-word">{quizTitle(share)}</div>
                  <div className="text-sm text-muted-foreground">
                    {direction === 'incoming' ? 'Kimdan: ' : 'Kimga: '}
                    {teacherLabel(direction === 'incoming' ? share.fromTeacher : share.toTeacher)}
                    {share.createdAt && ` · ${shareDateTime(share.createdAt)}`}
                  </div>
                </div>
                {direction === 'incoming' && share.status === 'pending' ? (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="border-destructive/35 text-destructive hover:bg-destructive-soft hover:text-destructive"
                      onClick={() => rejectShare.mutate(share._id)}
                      disabled={accepting || rejecting}
                    >
                      {rejecting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <X className="size-4" />
                      )}
                      Rad etish
                    </Button>
                    <Button
                      className="bg-success text-success-foreground hover:bg-success/90"
                      onClick={() => handleAccept(share._id)}
                      disabled={accepting || rejecting}
                    >
                      {accepting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Check className="size-4" />
                      )}
                      Qabul qilish
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {direction === 'incoming' && cloned && (
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`/teacher/quizzes/${cloned._id}`} />}
                      >
                        Testni ochish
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
