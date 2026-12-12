'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhoneInput } from '@/components/ui/phone-input';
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
import { StatusPill } from '@/components/dashboard/dashboard-ui';
import { useAdminLinkParent, useAdminUnlinkParent, useParentLinks } from '@/hooks/use-parents';
import { formatDate } from '@/lib/format';
import type { User } from '@/types';
import type { ParentLinkRecord } from '@/types/parent';

// Admin foydalanuvchi sahifasida: o'quvchi bo'lsa — uning ota-onalari, ota-ona bo'lsa —
// farzandlari. Qarshi tomonni telefon raqami bo'yicha qo'lda ulash mumkin.
export function AdminParentLinks({ user }: { user: User }) {
  const isStudent = user.role === 'student';
  const { data: links, isLoading } = useParentLinks(
    isStudent ? { student: user._id } : { parent: user._id }
  );
  const link = useAdminLinkParent();
  const unlink = useAdminUnlinkParent();
  const [phone, setPhone] = useState('');
  const [toRemove, setToRemove] = useState<ParentLinkRecord | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phone.length !== 9) return;
    const otherPhone = `998${phone}`;
    link.mutate(
      isStudent
        ? { studentId: user._id, parentPhone: otherPhone }
        : { parentId: user._id, studentPhone: otherPhone },
      { onSuccess: () => setPhone('') }
    );
  }

  const other = (l: ParentLinkRecord) => (isStudent ? l.parent : l.student);

  return (
    <section className="rounded-[20px] border border-border bg-card p-5">
      <h2 className="text-lg font-bold">{isStudent ? 'Ota-onalari' : 'Farzandlari'}</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {isStudent
          ? "Ulangan ota-onalar o'quvchining test natijalari va faolligini ko'radi."
          : "Ota-ona faqat shu yerdagi farzandlarining natijalarini ko'radi."}
      </p>

      {isLoading ? (
        <div className="h-14 animate-pulse rounded-xl bg-muted" />
      ) : links && links.length > 0 ? (
        <ul className="mb-4 divide-y divide-border rounded-xl border border-border">
          {links.map((l) => (
            <li key={l._id} className="flex items-center gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/admin/users/${other(l)._id}`}
                  className="font-semibold wrap-break-word hover:underline"
                >
                  {other(l).name}
                </Link>
                <p className="text-xs text-muted-foreground">
                  +{other(l).phone} · {formatDate(l.createdAt)}
                </p>
              </div>
              <StatusPill tone={l.via === 'admin' ? 'primary' : 'neutral'}>
                {l.via === 'admin' ? 'Admin' : 'Kod'}
              </StatusPill>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Bog'lanishni o'chirish"
                onClick={() => setToRemove(l)}
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
          Hali hech kim ulanmagan.
        </p>
      )}

      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <PhoneInput
            value={phone}
            onChange={setPhone}
            aria-label={isStudent ? 'Ota-ona telefon raqami' : "O'quvchi telefon raqami"}
          />
        </div>
        <Button type="submit" disabled={phone.length !== 9 || link.isPending}>
          {link.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {isStudent ? 'Ota-ona ulash' : 'Farzand ulash'}
        </Button>
      </form>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {isStudent
          ? "Ota-ona avval \"Ota-ona\" roli bilan ro'yxatdan o'tgan bo'lishi kerak."
          : "O'quvchining ro'yxatdan o'tgan telefon raqamini kiriting."}
      </p>

      <AlertDialog open={!!toRemove} onOpenChange={(open) => !open && setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bog&apos;lanishni o&apos;chirasizmi?</AlertDialogTitle>
            <AlertDialogDescription>
              {toRemove &&
                `${toRemove.parent.name} endi ${toRemove.student.name}ning natijalarini ko'ra olmaydi.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => toRemove && unlink.mutate(toRemove._id)}
            >
              O&apos;chirish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
