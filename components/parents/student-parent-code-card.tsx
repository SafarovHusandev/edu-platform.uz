'use client';

import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  HeartHandshake,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useMyParentCode, useMyParents, useRegenerateParentCode } from '@/hooks/use-parents';
import { TELEGRAM_BOT_USERNAME } from '@/lib/config';
import { formatDate } from '@/lib/format';

// Asosiy yo'l — Telegram bot: ota-ona havolani bosadi (yoki QR'ni skanerlaydi), botda
// ro'yxatdan o'tadi va farzand avtomatik ulanadi (hisob tasdiqlanishi bilan)
function parentBotUrl(code: string) {
  return `https://t.me/${TELEGRAM_BOT_USERNAME}?start=p_${encodeURIComponent(code)}`;
}

// Saytda hisobi bor ota-ona uchun: kod maydoni avtomatik to'ldiriladi
function parentSiteUrl(code: string) {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/parent?code=${encodeURIComponent(code)}`;
}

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

  // Telefon ulashish menyusi (Android/iOS) bormi — faqat brauzerda aniqlanadi
  // (menyu faqat ochilganda, brauzerda chiziladi — hydration muammosi yo'q)
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const shareUrl = code ? parentBotUrl(code.code) : '';
  const shareText = code
    ? `Natijalarimni Telegram orqali kuzatish uchun havolani oching (kod: ${code.code})`
    : '';

  async function copyLink() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(
        `${shareText}\n${shareUrl}\n\nSaytda hisobingiz bo'lsa: ${parentSiteUrl(code.code)}`
      );
      toast.success('Havola nusxalandi');
    } catch {
      toast.error("Nusxalab bo'lmadi");
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: 'Ota-ona kodi', text: shareText, url: shareUrl });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      toast.error("Ulashib bo'lmadi — havolani nusxalab yuboring");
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
          {/* Asosiy yo'l: ota-ona QR'ni skanerlaydi */}
          <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-4">
            <QRCodeSVG value={parentBotUrl(code.code)} size={184} level="M" />
            <p className="text-center text-xs text-neutral-600">
              Ota-onangiz telefon kamerasi bilan skanerlasin — Telegram bot ochiladi va siz
              avtomatik ulanasiz
            </p>
          </div>

          {/* Zaxira: kodni qo'lda kiritish */}
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">yoki kod:</span>
            <button
              type="button"
              onClick={copy}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary-soft py-2 font-mono text-lg font-bold tracking-[0.25em] text-primary transition-colors hover:bg-primary-soft/70"
              aria-label="Kodni nusxalash"
            >
              {code.code}
              <Copy className="size-3.5" />
            </button>
          </div>

          <div>
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ className: 'w-full' })}>
                <Share2 className="size-4" />
                Ulashish
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" sideOffset={6} className="w-56 p-1.5">
                <DropdownMenuItem
                  render={
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="gap-2.5 px-2 py-2"
                >
                  <Send className="size-4" />
                  Telegram orqali
                </DropdownMenuItem>
                <DropdownMenuItem onClick={copyLink} className="gap-2.5 px-2 py-2">
                  <Link2 className="size-4" />
                  Havolani nusxalash
                </DropdownMenuItem>
                {canNativeShare && (
                  <DropdownMenuItem onClick={nativeShare} className="gap-2.5 px-2 py-2">
                    <Smartphone className="size-4" />
                    Boshqa ilovalar
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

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
        variant={code ? 'ghost' : 'default'}
        size={code ? 'sm' : 'default'}
        className={code ? 'self-center text-muted-foreground' : 'w-full'}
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
