'use client';

import { useEffect, useId, useState } from 'react';
import { Check, Loader2, Search, X } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useTeachersSearch } from '@/hooks/use-users';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

// Server bir so'rovda shuncha o'qituvchi qaytaradi (GET /users/teachers)
const SEARCH_LIMIT = 20;

export type TargetTeacher = Pick<User, '_id' | 'name' | 'phone'>;

// Test beriladigan o'qituvchilar: hammasi yoki ism/telefon bo'yicha topib tanlanganlari
export function TargetTeachersEditor({
  value,
  onChange,
  all,
  onAllChange,
}: {
  value: TargetTeacher[];
  onChange: (next: TargetTeacher[]) => void;
  // Barcha o'qituvchilarga berish
  all: boolean;
  onAllChange: (next: boolean) => void;
}) {
  const allId = useId();
  // Ro'yxat maydon fokusda turganda ko'rinadi
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const teachers = useTeachersSearch(query, open);

  useEffect(() => {
    const timeout = setTimeout(() => setQuery(search.trim().replace(/^\+/, '')), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  const list = teachers.data ?? [];

  function toggle(teacher: TargetTeacher) {
    onChange(
      value.some((t) => t._id === teacher._id)
        ? value.filter((t) => t._id !== teacher._id)
        : [...value, { _id: teacher._id, name: teacher.name, phone: teacher.phone }]
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Checkbox id={allId} checked={all} onCheckedChange={(c) => onAllChange(c === true)} />
        <Label htmlFor={allId} className="cursor-pointer text-[15px] leading-snug font-normal">
          Barcha o&apos;qituvchilarga berish
        </Label>
      </div>
      {all ? (
        <p className="text-[13px] text-muted-foreground">
          Platformadagi hamma o&apos;qituvchi ko&apos;radi, keyin qo&apos;shilganlari ham.
        </p>
      ) : (
        <>
          <div
            className="relative"
            onFocus={() => setOpen(true)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
          >
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              // Qidiruvda Enter butun formani yubormasin
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              placeholder="Ism yoki telefon raqami"
              aria-label="O'qituvchini qidirish"
              className="h-11 pl-9"
            />
            {teachers.isFetching && (
              <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}

            {open && (
              <div
                role="group"
                aria-label="Topilgan o'qituvchilar"
                // Bosilganda fokus maydonda qoladi — ketma-ket bir nechtasini tanlash mumkin
                onMouseDown={(e) => e.preventDefault()}
                className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
              >
                {teachers.isLoading ? (
                  <p className="p-3 text-sm text-muted-foreground">Yuklanmoqda...</p>
                ) : teachers.isError ? (
                  <p className="p-3 text-sm text-destructive">
                    O&apos;qituvchilarni yuklab bo&apos;lmadi
                  </p>
                ) : list.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">Hech kim topilmadi</p>
                ) : (
                  list.map((teacher) => {
                    const selected = value.some((t) => t._id === teacher._id);
                    return (
                      <button
                        key={teacher._id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggle(teacher)}
                        className={cn(
                          'flex w-full items-center gap-3 border-b border-border/60 px-3 py-2 text-left text-sm last:border-0',
                          selected ? 'bg-primary-soft' : 'hover:bg-muted'
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{teacher.name}</span>
                          <span className="block text-[13px] text-muted-foreground">
                            +{teacher.phone}
                          </span>
                        </span>
                        {selected && <Check className="size-4 shrink-0 text-primary" />}
                      </button>
                    );
                  })
                )}
                {list.length >= SEARCH_LIMIT && (
                  <p className="border-t border-border/60 p-3 text-[13px] text-muted-foreground">
                    Birinchi {SEARCH_LIMIT} tasi ko&apos;rsatildi. Qolganlarini ism yoki telefon
                    bo&apos;yicha qidiring.
                  </p>
                )}
              </div>
            )}
          </div>

          {value.length > 0 && (
            <ul aria-label="Tanlangan o'qituvchilar" className="flex flex-wrap gap-1.5">
              {value.map((teacher) => (
                <li
                  key={teacher._id}
                  title={`+${teacher.phone}`}
                  className="flex h-9 max-w-full items-center rounded-[10px] border border-border bg-background pl-2.5 text-sm font-semibold"
                >
                  <span className="truncate">{teacher.name}</span>
                  <button
                    type="button"
                    onClick={() => toggle(teacher)}
                    aria-label={`${teacher.name}ni olib tashlash`}
                    className="flex h-full w-8 shrink-0 items-center justify-center rounded-r-[10px] text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
