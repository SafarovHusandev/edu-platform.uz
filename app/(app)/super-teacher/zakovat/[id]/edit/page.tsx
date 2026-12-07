'use client';

import { use } from 'react';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ZakovatEditor } from '@/components/zakovat/zakovat-editor';
import { useZakovatSet } from '@/hooks/use-zakovat';
import { ApiError } from '@/lib/api-client';

export default function EditZakovatSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: set, isLoading, isError, error, refetch } = useZakovatSet(id, { editing: true });

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-56 rounded-[20px]" />
        <Skeleton className="h-48 rounded-[20px]" />
      </div>
    );
  }

  if (isError || !set) {
    const forbidden = error instanceof ApiError && error.status === 403;
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <ErrorState
        className="mx-auto w-full max-w-4xl"
        title={forbidden ? "Ruxsat yo'q" : notFound ? "To'plam topilmadi" : undefined}
        description={forbidden ? "Bu to'plamni faqat egasi yoki administrator tahrirlay oladi" : undefined}
        onRetry={forbidden || notFound ? undefined : () => refetch()}
      />
    );
  }

  // key: boshqa to'plamga o'tilganda muharrir holati yangidan boshlanadi
  return <ZakovatEditor key={set._id} set={set} />;
}
