'use client';

// QR orqali kirish (Telegram Web'dagi kabi). Backend: POST /auth/qr, POST /auth/qr/status.
//  1. Sessiya yaratiladi — QR ichida bot havolasi: https://t.me/<bot>?start=qr_<token>
//  2. Telefonda skanerlanadi, botda "✅ Tasdiqlash" bosiladi
//  3. Shu sahifa long-polling bilan holatni kutadi (server javobni ~25 soniya ushlab turadi —
//     maktabda butun sinf bitta IP'dan chiqadi, tez-tez so'rash umumiy limitni tugatardi)
//     va tasdiqlangach JWT'ni oladi. pollSecret faqat shu brauzerda turadi.

import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api-client';
import { completeQrLogin } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

interface QrSession {
  token: string;
  pollSecret: string;
  botUrl: string;
  expiresAt: string;
}

type QrStatusResponse =
  | { status: 'pending' | 'scanned' | 'rejected' | 'expired' }
  | { status: 'approved'; user: User; token: string };

type ViewState =
  | { kind: 'loading' }
  | { kind: 'pending' | 'scanned'; session: QrSession; deadline: number }
  | { kind: 'expired' | 'rejected'; session: QrSession | null }
  | { kind: 'error'; message: string };

// Backenddagi QR_LOGIN_TTL_MS bilan bir xil bo'lishi kerak. Sanoq session.expiresAt'dan emas,
// QR kelgan paytdan yuritiladi: kompyuter soati noto'g'ri bo'lsa ham qolgan vaqt to'g'ri chiqadi
const QR_TTL_SECONDS = 2 * 60;
const QR_EXPIRING_SECONDS = 15;

// Sahifa ochiq qolib ketsa QR cheksiz yangilanavermasligi uchun (har biri 2 daqiqa)
const MAX_AUTO_REFRESHES = 4;
const POLL_REQUEST_TIMEOUT_MS = 40_000;
const RETRY_DELAY_MS = 3_000;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// QR kod muddati tugashigacha qolgan vaqt: 2:00 → 0:00
function QrCountdown({ deadline }: { deadline: number }) {
  const [left, setLeft] = useState(QR_TTL_SECONDS);

  useEffect(() => {
    // Har safar deadline'dan hisoblanadi — brauzer fon tabda taymerni sekinlatsa ham adashmaydi
    const timer = setInterval(() => {
      setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  const expiring = left <= QR_EXPIRING_SECONDS;

  return (
    <div role="timer" className="flex w-full flex-col items-center gap-2 text-sm">
      <p className="text-muted-foreground">
        {left > 0 ? (
          <>
            QR kod amal qiladi:{' '}
            <span
              className={cn(
                'font-semibold tabular-nums',
                expiring ? 'text-destructive' : 'text-foreground'
              )}
            >
              {formatTime(left)}
            </span>
          </>
        ) : (
          'QR kod muddati tugadi…'
        )}
      </p>
    </div>
  );
}

export function TelegramQrLogin({ onSuccess }: { onSuccess: () => void }) {
  const [state, setState] = useState<ViewState>({ kind: 'loading' });
  const [sessionKey, setSessionKey] = useState(0);
  const autoRefreshes = useRef(0);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function run() {
      setState({ kind: 'loading' });

      let session: QrSession;
      try {
        session = await api.post<QrSession>('/auth/qr', undefined, { skipAuth: true, signal });
      } catch (error) {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof ApiError ? error.message : 'QR kodni yaratib bo‘lmadi',
        });
        return;
      }
      if (signal.aborted) return;

      const deadline = Date.now() + QR_TTL_SECONDS * 1000;
      let known: 'pending' | 'scanned' = 'pending';
      setState({ kind: 'pending', session, deadline });

      while (!signal.aborted) {
        try {
          const res: QrStatusResponse = await api.post<QrStatusResponse>(
            '/auth/qr/status',
            { token: session.token, pollSecret: session.pollSecret, knownStatus: known },
            { skipAuth: true, signal, timeout: POLL_REQUEST_TIMEOUT_MS }
          );
          if (signal.aborted) return;

          if (res.status === 'approved') {
            completeQrLogin({ user: res.user, token: res.token });
            onSuccessRef.current();
            return;
          }
          if (res.status === 'pending' || res.status === 'scanned') {
            known = res.status;
            setState({ kind: res.status, session, deadline });
            continue;
          }
          if (res.status === 'expired' && autoRefreshes.current < MAX_AUTO_REFRESHES) {
            autoRefreshes.current += 1;
            setSessionKey((key) => key + 1);
            return;
          }
          setState({ kind: res.status, session });
          return;
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof ApiError) {
            // 404/410 — sessiya yo'q yoki ishlatilgan; 403 — hisob bloklangan/tasdiqlanmagan
            if (error.status === 404 || error.status === 410) {
              setState({ kind: 'expired', session });
              return;
            }
            if (error.status === 403) {
              setState({ kind: 'error', message: error.message });
              return;
            }
          }
          // Tarmoq uzilishi/taymaut/429 — biroz kutib qayta so'raymiz
          await sleep(RETRY_DELAY_MS, signal);
        }
      }
    }

    run();
    return () => controller.abort();
  }, [sessionKey]);

  const refresh = useCallback(() => {
    autoRefreshes.current = 0;
    setSessionKey((key) => key + 1);
  }, []);

  const session = 'session' in state ? state.session : null;
  const isStale = state.kind === 'expired' || state.kind === 'rejected' || state.kind === 'error';

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <div className="flex size-[220px] items-center justify-center rounded-[18px] border border-border bg-white p-3">
          {session ? (
            <QRCodeSVG
              value={session.botUrl}
              size={192}
              level="M"
              className={isStale || state.kind === 'scanned' ? 'opacity-15 blur-[2px]' : undefined}
            />
          ) : (
            state.kind === 'loading' && (
              <Loader2 className="size-8 animate-spin text-muted-foreground" />
            )
          )}
        </div>

        {state.kind === 'scanned' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <CheckCircle2 className="size-10 text-success" />
            <p className="font-semibold text-slate-900">Skanerlandi</p>
            <p className="text-sm text-slate-600">
              Telegram&apos;da «✅ Tasdiqlash» tugmasini bosing
            </p>
          </div>
        )}

        {isStale && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
            {state.kind === 'rejected' && <XCircle className="size-8 text-destructive" />}
            <p className="text-sm font-medium text-slate-700">
              {state.kind === 'expired' && 'QR kod eskirdi'}
              {state.kind === 'rejected' && 'Kirish rad etildi'}
              {state.kind === 'error' && state.message}
            </p>
            <Button type="button" size="sm" onClick={refresh}>
              <RefreshCw className="size-4" /> Yangilash
            </Button>
          </div>
        )}
      </div>

      {/* Joyi doim band — QR yangilanganda pastdagi qism sakramaydi */}
      <div className="h-3 w-[220px]">
        {'deadline' in state && <QrCountdown key={state.deadline} deadline={state.deadline} />}
      </div>

      <ol className="flex w-full flex-col gap-2.5 rounded-[18px] border border-border bg-card p-4 text-[15px]">
        {[
          'Telefon kamerasi yoki Telegram bilan QR kodni skanerlang',
          'Botda «✅ Tasdiqlash» tugmasini bosing',
          'Sayt avtomatik ochiladi',
        ].map((text, index) => (
          <li key={text} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
              {index + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>

      {/* Telegram shu qurilmaning o'zida bo'lsa (telefonda sayt yoki desktop Telegram) */}
      {session && !isStale ? (
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          render={<a href={session.botUrl} target="_blank" rel="noopener noreferrer" />}
        >
          <ExternalLink className="size-4" /> Telegram&apos;da ochish
        </Button>
      ) : (
        <Button type="button" variant="outline" size="lg" className="w-full" disabled>
          <ExternalLink className="size-4" /> Telegram&apos;da ochish
        </Button>
      )}
    </div>
  );
}
