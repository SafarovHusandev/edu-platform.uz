'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Brain, Plus } from 'lucide-react';
import { StatusPill } from '@/components/dashboard/dashboard-ui';
import { ConfirmDelete } from '@/components/psych-tests/confirm-delete';
import { ImportPsychQuestionsDialog } from '@/components/psych-tests/import-questions-dialog';
import { PsychTestFormDialog } from '@/components/psych-tests/test-form-dialog';
import { usePsychBase } from '@/components/psych-tests/use-psych-base';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonTable } from '@/components/ui/skeleton';
import {
  useDeletePsychTest,
  useManagePsychTests,
  type PsychTest,
} from '@/hooks/use-psych-tests';
import { formatNumber } from '@/lib/format';
import { psychGradesLabel, psychWindowLabel } from '@/lib/psych-schedule';

export function ManagePsychTests() {
  const router = useRouter();
  const { base, canEdit } = usePsychBase();
  const { data: tests, isLoading, isError, refetch } = useManagePsychTests();
  const deleteTest = useDeletePsychTest();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<PsychTest | null>(null);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Psixologik testlar"
        description="Kasbga yo'naltirish va boshqa A/B juftlik testlari"
        actions={
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Test yaratish
          </Button>
        }
      />

      {isLoading ? (
        <SkeletonTable rows={4} />
      ) : isError || !tests ? (
        <ErrorState onRetry={() => refetch()} />
      ) : tests.length === 0 ? (
        <EmptyState
          icon={Brain}
          title="Hali test yo'q"
          description="Birinchi testni yarating, so'ng savollarini qo'shing yoki Excel'dan yuklang."
        />
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-border bg-card">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="bg-muted/50 text-left text-[13px] text-muted-foreground">
                <th className="px-5 py-3.5 font-semibold">Test</th>
                <th className="px-3 py-3.5 font-semibold">Holati</th>
                <th className="px-3 py-3.5 font-semibold">Savollar</th>
                <th className="px-3 py-3.5 font-semibold">Topshirgan</th>
                <th className="px-3 py-3.5 font-semibold">Yaratgan</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody>
              {tests.map((test) => (
                <tr key={test._id} className="border-t border-muted">
                  <td className="px-5 py-3">
                    <Link
                      href={`${base}/${test._id}`}
                      className="text-[15px] font-semibold hover:text-primary"
                    >
                      {test.title}
                    </Link>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {[psychGradesLabel(test.targetGrades), psychWindowLabel(test)]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    {!test.isActive ? (
                      <StatusPill tone="neutral">Nofaol</StatusPill>
                    ) : test.questionCount === 0 ? (
                      <StatusPill tone="warning">Savol yo&apos;q</StatusPill>
                    ) : (
                      <StatusPill tone="success">Faol</StatusPill>
                    )}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{formatNumber(test.questionCount)}</td>
                  <td className="px-3 py-3 tabular-nums">{formatNumber(test.participants)}</td>
                  <td className="px-3 py-3">{test.createdBy?.name ?? '—'}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`${base}/${test._id}/stats`} />}
                      >
                        <BarChart3 className="size-3.5" /> Statistika
                      </Button>
                      {canEdit(test) && (
                        <ConfirmDelete
                          label={`${test.title} — o'chirish`}
                          title={`"${test.title}" testini o'chirasizmi?`}
                          description="Test savollari va statistikasi bilan o'chadi. O'quvchilarning saqlangan natijalari qoladi. Bu amalni bekor qilib bo'lmaydi."
                          onConfirm={() => deleteTest.mutate(test._id)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating && (
        <PsychTestFormDialog onClose={() => setCreating(false)} onSaved={setCreated} />
      )}
      {/* Yangi testga darhol savol yuklash. Yuklansa ham, yopilsa ham test sahifasiga o'tadi */}
      {created && (
        <ImportPsychQuestionsDialog
          testId={created._id}
          types={created.types}
          nextOrder={1}
          onClose={() => {
            setCreated(null);
            router.push(`${base}/${created._id}`);
          }}
        />
      )}
    </div>
  );
}
