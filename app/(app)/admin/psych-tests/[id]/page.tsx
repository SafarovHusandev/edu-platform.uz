import { ManagePsychTest } from '@/components/psych-tests/manage-detail';

export default async function PsychTestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ManagePsychTest id={id} />;
}
