import { PsychTestStats } from '@/components/psych-tests/stats-view';

export default async function PsychTestStatsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PsychTestStats id={id} />;
}
