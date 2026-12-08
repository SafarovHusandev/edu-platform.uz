import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { BoardSharesPanel } from '@/components/super-teacher/board-shares';

export const metadata: Metadata = { title: 'Ulashilgan materiallar' };

export default function BoardSharesPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <PageHeader
        title="Ulashilgan materiallar"
        description="Darslar, Zakovat to'plamlari va viktorinalarni o'qituvchilar bilan almashing"
        backHref={'/super-teacher'}
        breadcrumbs={[{ label: 'Super-ustoz', href: '/super-teacher' }, { label: 'Ulashilganlar' }]}
        className="mb-0"
      />
      <BoardSharesPanel />
    </div>
  );
}
