import { PsychResultView } from '@/components/psych-tests/result-view';

export default async function PsychTestResultPage({
  params,
}: {
  params: Promise<{ id: string; resultId: string }>;
}) {
  const { id, resultId } = await params;
  return <PsychResultView testId={id} resultId={resultId} forManager />;
}
