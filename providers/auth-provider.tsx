'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError, setUnauthorizedHandler } from '@/lib/api-client';
import { getTokenCookie, clearAuthCookies, setTokenCookie, setRoleCookie } from '@/lib/cookies';
import { useAuthStore } from '@/store/auth-store';
import type { User } from '@/types';

// Bu yo'llar autentifikatsiyasiz ham ochiq. Eski/yaroqsiz token cookie tufayli
// fon rejimidagi "/auth/me" so'rovi 401 qaytarsa, shu sahifalarda foydalanuvchini
// majburan /login'ga uzatmaymiz (aks holda, masalan, /register'ni hech qachon
// ochib bo'lmay qolardi — ro'yxatdan o'tishga ulgurmasdan loginga otilib ketardi).
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/courses',
  '/books',
  '/certificates/verify',
  '/rewards',
  '/donate',
  '/oferta',
  '/maxfiylik-siyosati',
  // Jonli viktorina ishtirokchisi — akkaunt shart emas
  '/live',
  // Tez yoz bahsi ishtirokchisi — akkaunt shart emas
  '/typing',
  // Telegram Mini App: sessiya yo'qolsa /login'ga emas, TgShell'ning o'z
  // "qayta kirish" ekraniga tushadi (initData orqali)
  '/tg',
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

// Tarmoq uzilishi, 429 yoki server xatosi (5xx) — token yaroqsiz degani emas
function isTransientError(error: unknown) {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const setSession = useAuthStore((s) => s.setSession);
  const clear = useAuthStore((s) => s.clear);
  const checked = useRef(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clear();
      clearAuthCookies();
      // Umumiy kompyuterda keyingi kirgan odam avvalgisining keshini ko'rmasin. Ochiq
      // sahifada faqat ishlatilmayotgan kesh o'chiriladi: clear() ketayotgan so'rovni ham
      // bekor qiladi va sahifa yuklanish holatida qotib qolardi
      if (isPublicPath(pathnameRef.current)) {
        queryClient.removeQueries({ type: 'inactive' });
      } else {
        queryClient.clear();
        router.push('/login');
      }
    });
  }, [clear, router, queryClient]);

  useEffect(() => {
    if (!isHydrated || checked.current) return;
    checked.current = true;

    const token = getTokenCookie();
    if (!token) {
      clear();
      clearAuthCookies();
      return;
    }

    api
      .get<{ user: User }>('/auth/me')
      .then(({ user }) => {
        setSession(user, token);
        setTokenCookie(token);
        setRoleCookie(user.role);
      })
      .catch((error) => {
        // Internet bir lahza uzilsa foydalanuvchi tizimdan chiqib ketmasin: saqlangan
        // sessiya bilan davom etadi, token haqiqatan yaroqsiz bo'lsa keyingi so'rov 401 beradi
        if (isTransientError(error) && useAuthStore.getState().user) return;
        clear();
        clearAuthCookies();
      });
  }, [isHydrated, clear, setSession]);

  return <>{children}</>;
}
