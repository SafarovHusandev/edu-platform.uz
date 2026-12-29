'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Copy, Crown, Download, Dumbbell, Ellipsis, Loader2, Pencil, Play, Plus, Presentation, Search, Share2, Sparkles, Trash2 } from 'lucide-react';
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
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LessonBackdrop } from '@/components/board-lesson/slide-view';
import {
  useBoardLessons,
  useDeleteBoardLesson,
  useDownloadBoardLesson,
  useDuplicateBoardLesson,
} from '@/hooks/use-board-lessons';
import { useToolUsage } from '@/hooks/use-tool-usage';
import { ShareBoardItemDialog } from '@/components/super-teacher/board-shares';
import { useAuthStore } from '@/store/auth-store';
import { lessonTheme } from '@/lib/board-lesson';
import { toServerUrl } from '@/lib/live-quiz';
import { formatDate } from '@/lib/format';
import { notifyPremiumRequired } from '@/lib/notify-premium';
import { isPremiumActive } from '@/lib/premium';
import type { BoardLessonSummary } from '@/types/board-lesson';

const PAGE_SIZE = 12;

function LessonCard({
  lesson,
  onDelete,
  onDuplicate,
  duplicating,
  canDownload,
}: {
  lesson: BoardLessonSummary;
  onDelete: (lesson: BoardLessonSummary) => void;
  onDuplicate: (lesson: BoardLessonSummary) => void;
  duplicating: boolean;
  // Yuklab olish — faqat Premium (va admin): aks holda oylik doska limiti chetlab o'tilardi
  canDownload: boolean;
}) {
  const download = useDownloadBoardLesson();
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const isBlank = !lesson.slideCount && !lesson.exerciseCount;
  const theme = lessonTheme(lesson.theme);
  const cover = toServerUrl(lesson.coverImage);
  const meta = [lesson.subject, lesson.grade ? `${lesson.grade}-sinf` : null].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-card">
      <LessonBackdrop theme={lesson.theme} className="flex aspect-[16/7] flex-col justify-end gap-1 p-4">
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
            <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          </>
        )}
        <span
          className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: theme.accent }}
        >
          <BookOpen className="size-6 text-[#1B1B3A]" />
        </span>
        {meta && <span className="text-sm font-semibold text-white/85">{meta}</span>}
        <span className="line-clamp-2 font-heading text-xl font-bold leading-tight">{lesson.title}</span>
      </LessonBackdrop>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Presentation className="size-3.5" /> {lesson.slideCount} slayd
            </span>
            <span className="flex items-center gap-1">
              <Dumbbell className="size-3.5" /> {lesson.exerciseCount} mashq
            </span>
            <span>{formatDate(lesson.updatedAt)}</span>
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" className="-my-2 -mr-2" aria-label="Boshqa amallar" title="Boshqa amallar" />}
              disabled={duplicating}
            >
              {duplicating ? <Loader2 className="size-5 animate-spin" /> : <Ellipsis className="size-5" />}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
              <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2.5" onClick={() => onDuplicate(lesson)}>
                <Copy /> Nusxalash
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2.5" onClick={() => setShareOpen(true)}>
                <Share2 /> O&apos;qituvchiga ulashish
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="gap-2.5 rounded-lg px-2.5 py-2.5"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 /> O&apos;chirish
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Button
          size="lg"
          className="mt-auto h-12 w-full text-base"
          disabled={isBlank}
          render={<Link href={`/super-teacher/board/lesson/${lesson._id}`} />}
        >
          <Play className="size-5" /> Doskada boshlash
        </Button>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
          <Button variant="outline" className="px-2" render={<Link href={`/super-teacher/lessons/${lesson._id}/edit`} />}>
            <Pencil /> Tahrirlash
          </Button>
          <Button
            variant="outline"
            className="px-2"
            aria-label="PowerPoint yuklab olish"
            title="PowerPoint yuklab olish"
            disabled={download.isPending || isBlank}
            onClick={() =>
              canDownload
                ? download.mutate(lesson._id)
                : notifyPremiumRequired("Darsni PowerPoint'da yuklab olish Premium tarifda ochiladi")
            }
          >
            {download.isPending ? (
              <Loader2 className="animate-spin" />
            ) : canDownload ? (
              <Download />
            ) : (
              <Crown className="text-gold-foreground" aria-label="Premium" />
            )}
            PowerPoint
          </Button>
        </div>
      </div>
      <ShareBoardItemDialog kind="board-lesson" item={lesson} open={shareOpen} onOpenChange={setShareOpen} />
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Darsni o&apos;chirasizmi?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{lesson.title}&quot; o&apos;chiriladi. Bu amalni bekor qilib bo&apos;lmaydi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onDelete(lesson)}>
              O&apos;chirish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function BoardLessonListPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const { data: usage } = useToolUsage();
  const canDownload = usage?.unlimited ?? (isAdmin || (!!user && isPremiumActive(user)));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isError, refetch } = useBoardLessons({
    search,
    page,
    limit: PAGE_SIZE,
    all: isAdmin && showAll,
  });
  const deleteLesson = useDeleteBoardLesson();
  const duplicateLesson = useDuplicateBoardLesson();

  const onSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const items = data?.items ?? [];
  const isEmpty = !isLoading && !isError && items.length === 0 && !search;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Interaktiv dars"
        description="Mavzuni doskada rangli slaydlar bilan tushuntiring, keyin mashq bilan mustahkamlang"
        backHref={'/super-teacher'}
        breadcrumbs={[{ label: 'Super-ustoz', href: '/super-teacher' }, { label: 'Interaktiv dars' }]}
        className="mb-0"
        actions={
          <>
            <Button size="lg" variant="outline" render={<Link href="/super-teacher/lessons/new?ai=1" />}>
              <Sparkles className="size-4 text-primary" /> AI bilan yaratish
            </Button>
            <Button size="lg" render={<Link href="/super-teacher/lessons/new" />}>
              <Plus className="size-4" /> Yangi dars
            </Button>
          </>
        }
      />

      {isEmpty ? (
        <EmptyState
          icon={BookOpen}
          title="Hali dars yo'q"
          description="Birinchi darsingizni yarating: mavzu slaydlari va mustahkamlash mashqlari"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" render={<Link href="/super-teacher/lessons/new?ai=1" />}>
                <Sparkles className="size-4 text-primary" /> AI bilan yaratish
              </Button>
              <Button render={<Link href="/super-teacher/lessons/new" />}>
                <Plus className="size-4" /> Yaratish
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <DebouncedSearch
              initial={search}
              onSearch={onSearch}
              delay={400}
              placeholder="Mavzu bo'yicha qidirish..."
              label="Darslarni qidirish"
              className="flex-1"
            />
            {isAdmin && (
              <div className="flex items-center gap-2.5">
                <Switch
                  id="lessons-all"
                  checked={showAll}
                  onCheckedChange={(v) => {
                    setShowAll(v);
                    setPage(1);
                  }}
                />
                <Label htmlFor="lessons-all">Barcha o&apos;qituvchilarniki</Label>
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
              {items.map((lesson) => (
                <LessonCard
                  key={lesson._id}
                  lesson={lesson}
                  onDelete={(l) => deleteLesson.mutate(l._id)}
                  onDuplicate={(l) =>
                    duplicateLesson.mutate(l._id, {
                      onSuccess: (copy) => router.push(`/super-teacher/lessons/${copy._id}/edit`),
                    })
                  }
                  canDownload={canDownload}
                  duplicating={duplicateLesson.isPending && duplicateLesson.variables === lesson._id}
                />
              ))}
            </div>
          )}

          {data && (
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              itemLabel="dars"
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
