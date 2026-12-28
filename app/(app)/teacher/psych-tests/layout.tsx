'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';

// proxy.ts faqat rolni biladi, sub-rol esa shu yerda tekshiriladi (backend ham tekshiradi)
export default function PsychologistLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isPsychologist = useAuthStore((s) => s.user?.subRole === 'psychologist');

  useEffect(() => {
    if (!isPsychologist) router.replace('/teacher');
  }, [isPsychologist, router]);

  return isPsychologist ? children : null;
}
