'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Check, Loader2, Search, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useTeachersSearch, type TeacherOption } from '@/hooks/use-users';
import { resolveAssetUrl } from '@/lib/config';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ShareToTeacherDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  pending: boolean;
  // Muvaffaqiyatli bo'lsa chaqiruvchi oynani yopadi (onOpenChange(false))
  onShare: (teacher: TeacherOption) => void;
}

// O'qituvchini qidirib tanlash oynasi — test va Super-ustoz materiallarini ulashishda umumiy
export function ShareToTeacherDialog({
  open,
  onOpenChange,
  title,
  description,
  pending,
  onShare,
}: ShareToTeacherDialogProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<TeacherOption | null>(null);
  const teachers = useTeachersSearch(debouncedSearch, open);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSearch('');
      setDebouncedSearch('');
      setSelected(null);
    }
    onOpenChange(next);
  }

  const list = teachers.data ?? [];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="O'qituvchi ismi yoki telefon raqami..."
              className="pl-9"
              aria-label="O'qituvchini qidirish"
              autoFocus
            />
            {teachers.isFetching && (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>

          <div
            role="listbox"
            aria-label="O'qituvchilar"
            className="max-h-64 overflow-y-auto rounded-lg border border-border/70"
          >
            {teachers.isLoading ? (
              <p className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Yuklanmoqda...
              </p>
            ) : teachers.isError ? (
              <p className="p-4 text-center text-sm text-destructive">
                O&apos;qituvchilarni yuklab bo&apos;lmadi
              </p>
            ) : list.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                {debouncedSearch ? 'Hech kim topilmadi' : "O'qituvchilar topilmadi"}
              </p>
            ) : (
              list.map((teacher) => {
                const isSelected = selected?._id === teacher._id;
                return (
                  <button
                    key={teacher._id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => setSelected(teacher)}
                    className={cn(
                      'flex w-full items-center gap-3 border-b border-border/50 px-3 py-2.5 text-left transition-colors last:border-0',
                      isSelected ? 'bg-primary/10' : 'hover:bg-muted/60'
                    )}
                  >
                    <Avatar size="sm">
                      <AvatarImage src={resolveAssetUrl(teacher.avatar)} alt={teacher.name} />
                      <AvatarFallback>{initials(teacher.name)}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{teacher.name}</span>
                      <span className="block text-xs text-muted-foreground">+{teacher.phone}</span>
                    </span>
                    {isSelected && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                );
              })
            )}
          </div>
          {!debouncedSearch && list.length >= 20 && (
            <p className="text-xs text-muted-foreground">
              Ko&apos;pi bilan 20 ta ko&apos;rsatiladi — kerakli o&apos;qituvchini qidiring.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button onClick={() => selected && onShare(selected)} disabled={!selected || pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {selected ? `${selected.name}ga ulashish` : 'Ulashish'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
