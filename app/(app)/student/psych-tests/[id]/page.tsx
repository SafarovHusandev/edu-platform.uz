import { TakePsychTest } from '@/components/psych-tests/take-psych-test';

export default async function StudentPsychTestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TakePsychTest id={id} />;
}
