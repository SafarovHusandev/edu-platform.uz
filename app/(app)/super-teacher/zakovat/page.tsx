'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Brain, Copy, HelpCircle, Pencil, Play, Plus, Search, Timer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { DebouncedSearch } from '@/components/ui/debounced-search';
import { SkeletonCardGrid } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useDeleteZakovatSet, useDuplicateZakovatSet, useZakovatSets } from '@/hooks/use-zakovat';
import { ShareBoardItemButton } from '@/components/super-teacher/board-shares';
import { useAuthStore } from '@/store/auth-store';
import { formatDate } from '@/lib/format';
import type { ZakovatSetSummary } from '@/types/zakovat';

const PAGE_SIZE = 12;

function SetCard({
  set,
  onDelete,
  onDuplicate,
  duplicating,
}: {
  set: ZakovatSetSummary;
  onDelete: (set: ZakovatSetSummary) => void;
  onDuplicate: (set: ZakovatSetSummary) => void;
  duplicating: boolean;
}) {
  const meta = [set.subject, set.grade ? `${set.grade}-sinf` : null].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-card">
      <div className="relative isolate flex aspect-[16/7] flex-col justify-end gap-1 overflow-hidden bg-linear-to-br from-[#1C1A86] via-[#3B2FCB] to-[#864CBF] p-4 text-white">
        {/* G'ildirak sektorlari bezagi */}
        <span
          aria-hidden
          className="absolute -top-16 -right-16 -z-10 size-56 rounded-full bg-[repeating-conic-gradient(rgb(255_255_255/0.14)_0deg_15deg,transparent_15deg_30deg)]"
        />
        <span className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-xl bg-[#FFD45C]">
          <Brain className="size-6 text-[#1B1B3A]" />
        </span>
        {meta && <span className="text-sm font-semibold text-white/85">{meta}</span>}
        <span className="line-clamp-2 font-heading text-xl leading-tight font-bold">{set.title}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <HelpCircle className="size-3.5" /> {set.questionCount} savol
          </span>
          <span className="flex items-center gap-1">
            <Timer className="size-3.5" /> {set.seconds} s
          </span>
          <span>{formatDate(set.updatedAt)}</span>
        </p>
        <Button
          size="lg"
          className="mt-auto h-12 w-full text-base"
          disabled={!set.questionCount}
          render={<Link href={`/super-teacher/board/zakovat/${set._id}`} />}
        >
          <Play className="size-5" /> Doskada boshlash
        </Button>
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            render={<Link href={`/super-teacher/zakovat/${set._id}/edit`} />}
          >
            <Pencil /> Tahrirlash
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Nusxalash"
            title="Nusxalash"
            disabled={duplicating}
            onClick={() => onDuplicate(set)}
          >
            <Copy className="size-4" />
          </Button>
          <ShareBoardItemButton kind="zakovat" item={set} />
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="O'chirish" />}>
              <Trash2 className="size-4" />
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>To&apos;plamni o&apos;chirasizmi?</AlertDialogTitle>
                <AlertDialogDescription>
                  &quot;{set.title}&quot; va undagi barcha savollar o&apos;chiriladi. Bu amalni bekor qilib
                  bo&apos;lmaydi.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => onDelete(set)}>
                  O&apos;chirish
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  );
}

export default function ZakovatListPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'admin' || role === 'superadmin';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isError, refetch } = useZakovatSets({
    search,
    page,
    limit: PAGE_SIZE,
    all: isAdmin && showAll,
  });
  const deleteSet = useDeleteZakovatSet();
  const duplicateSet = useDuplicateZakovatSet();

  const onSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const items = data?.items ?? [];
  const isEmpty = !isLoading && !isError && items.length === 0 && !search;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Zakovat"
        description="Jamoalar bahsi: g'ildirak savolni tanlaydi, jamoalar vaqt ichida javob beradi"
        backHref={'/super-teacher'}
        breadcrumbs={[{ label: 'Super-ustoz', href: '/super-teacher' }, { label: 'Zakovat' }]}
        className="mb-0"
        actions={
          <Button size="lg" render={<Link href="/super-teacher/zakovat/new" />}>
            <Plus className="size-4" /> Yangi to&apos;plam
          </Button>
        }
      />

      {isEmpty ? (
        <EmptyState
          icon={Brain}
          title="Hali savollar to'plami yo'q"
          description="Birinchi to'plamni yarating: savollar, to'g'ri javoblar va izohlar"
          action={
            <Button render={<Link href="/super-teacher/zakovat/new" />}>
              <Plus className="size-4" /> Yaratish
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <DebouncedSearch
              initial={search}
              onSearch={onSearch}
              delay={400}
              placeholder="Nomi bo'yicha qidirish..."
              label="To'plamlarni qidirish"
              className="flex-1"
            />
            {isAdmin && (
              <div className="flex items-center gap-2.5">
                <Switch
                  id="zakovat-all"
                  checked={showAll}
                  onCheckedChange={(v) => {
                    setShowAll(v);
                    setPage(1);
                  }}
                />
                <Label htmlFor="zakovat-all">Barcha o&apos;qituvchilarniki</Label>
              </div>
            )}
          </div>

          {isLoading ? (
            <SkeletonCardGrid />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Hech narsa topilmadi"
              description="Boshqa kalit so'z bilan qayta urinib ko'ring"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((set) => (
                <SetCard
                  key={set._id}
                  set={set}
                  onDelete={(s) => deleteSet.mutate(s._id)}
                  onDuplicate={(s) =>
                    duplicateSet.mutate(s._id, {
                      onSuccess: (copy) => router.push(`/super-teacher/zakovat/${copy._id}/edit`),
                    })
                  }
                  duplicating={duplicateSet.isPending && duplicateSet.variables === set._id}
                />
              ))}
            </div>
          )}

          {data && (
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              itemLabel="to'plam"
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
