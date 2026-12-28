'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Brain } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/store/auth-store';

// Faqat psixolog sub-rolidagi o'qituvchi uchun. proxy.ts faqat rolni biladi, sub-rol esa
// shu yerda tekshiriladi.
// TODO: backendda /psych-tests moduli tayyor bo'lgach, shu yerda testlar ro'yxati chiqadi.
export default function PsychTestsPage() {
  const router = useRouter();
  const isPsychologist = useAuthStore((s) => s.user?.subRole === 'psychologist');

  useEffect(() => {
    if (!isPsychologist) router.replace('/teacher');
  }, [isPsychologist, router]);

  if (!isPsychologist) return null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title="Psixologik testlar" />
      <EmptyState
        icon={Brain}
        title="Bo'lim tayyorlanmoqda"
        description="Psixologik testlarni yaratish va natijalarni ko'rish tez orada shu yerda bo'ladi."
      />
    </div>
  );
}
