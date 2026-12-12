'use client';

import { Copy, HeartHandshake, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useMyParentCode, useMyParents, useRegenerateParentCode } from '@/hooks/use-parents';
import { formatDate } from '@/lib/format';

// O'quvchi profilida: ota-onaga beriladigan bir martalik kod va ulangan ota-onalar ro'yxati
export function StudentParentCodeCard() {
  const { data: code, isLoading } = useMyParentCode();
  const { data: parents } = useMyParents();
  const regenerate = useRegenerateParentCode();

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.code);
      toast.success('Kod nusxalandi');
    } catch {
      toast.error("Nusxalab bo'lmadi");
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <HeartHandshake className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-bold">Ota-ona kodi</h2>
          <p className="text-sm text-muted-foreground">
            Ota-onangiz shu kod bilan natijalaringizni kuzatadi
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      ) : code ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={copy}
            className="flex items-center justify-center gap-3 rounded-xl border border-dashed border-primary/50 bg-primary-soft py-3 font-mono text-2xl font-bold tracking-[0.3em] text-primary transition-colors hover:bg-primary-soft/70"
            aria-label="Kodni nusxalash"
          >
            {code.code}
            <Copy className="size-4" />
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Bir martalik · {formatDate(code.expiresAt)} gacha amal qiladi
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Kod yarating va uni ota-onangizga bering. U bir marta ishlatiladi.
        </p>
      )}

      <Button
        variant={code ? 'outline' : 'default'}
        className="w-full"
        onClick={() => regenerate.mutate()}
        disabled={regenerate.isPending}
      >
        {regenerate.isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <RefreshCw className="size-4" />
        )}
        {code ? 'Yangi kod' : 'Kod yaratish'}
      </Button>

      {parents && parents.length > 0 && (
        <div className="border-t border-border pt-3">
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Ulangan ota-onalar</p>
          <ul className="flex flex-col gap-1">
            {parents.map((p) => (
              <li key={p._id} className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold wrap-break-word">{p.parent.name}</span>
                <span className="shrink-0 text-muted-foreground">+{p.parent.phone}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
