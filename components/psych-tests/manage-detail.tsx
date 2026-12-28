'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  Eye,
  EyeOff,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  Settings2,
  Tags,
  Timer,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { SectionCard, StatusPill } from '@/components/dashboard/dashboard-ui';
import { ConfirmDelete } from '@/components/psych-tests/confirm-delete';
import { ImportPsychQuestionsDialog } from '@/components/psych-tests/import-questions-dialog';
import { PsychQuestionFormDialog } from '@/components/psych-tests/question-form-dialog';
import { PsychScheduleDialog } from '@/components/psych-tests/schedule-form-dialog';
import { PsychTestFormDialog } from '@/components/psych-tests/test-form-dialog';
import { PsychTypesDialog } from '@/components/psych-tests/types-form-dialog';
import { usePsychBase } from '@/components/psych-tests/use-psych-base';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonTable } from '@/components/ui/skeleton';
import {
  useDeletePsychQuestion,
  useManagePsychTest,
  useSavePsychTest,
  type PsychOption,
  type PsychQuestion,
} from '@/hooks/use-psych-tests';
import {
  psychGradeLabel,
  psychGradesLabel,
  psychLimitLabels,
  psychWindowLabel,
} from '@/lib/psych-schedule';
import { cn } from '@/lib/utils';

function OptionCell({ option }: { option: PsychOption }) {
  return (
    <td className="px-3 py-3">
      <span className="flex items-center gap-2">
        <StatusPill tone="primary">{option.typeCode}</StatusPill>
        <span className="font-semibold wrap-anywhere">{option.label}</span>
      </span>
    </td>
  );
}

function Fact({
  icon: Icon,
  label,
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('relative min-h-11 min-w-0 pl-14', className)}>
      <dt className="text-muted-foreground">
        <span className="absolute top-0 left-0 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        {label}
      </dt>
      {children}
    </div>
  );
}

const factValue = 'mt-0.5 text-[15px] font-semibold wrap-anywhere';

export function ManagePsychTest({ id }: { id: string }) {
  const { base, canEdit } = usePsychBase();
  const { data, isLoading, isError, refetch } = useManagePsychTest(id);
  const deleteQuestion = useDeletePsychQuestion(id);
  const saveTest = useSavePsychTest(id);
  const [dialog, setDialog] = useState<
    'test' | 'schedule' | 'types' | 'import' | 'create' | PsychQuestion | null
  >(null);
  const close = () => setDialog(null);

  if (isLoading) return <SkeletonTable rows={8} />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const { test, questions } = data;
  const editable = canEdit(test);
  // Fayldan olingan tipning nomi hali kodi bilan bir xil
  const hasUnnamedTypes = test.types.some((type) => type.name === type.code);
  const ownSettings = (test.targetGrades ?? [])
    .filter(
      (grade) =>
        grade.availableFrom || grade.availableUntil || grade.maxAttempts || grade.timeLimit
    )
    // Bo'sh qolgani o'rniga testning umumiy sozlamasi ishlaydi
    .map((grade) => ({
      ...grade,
      availableFrom: grade.availableFrom ?? test.availableFrom,
      availableUntil: grade.availableUntil ?? test.availableUntil,
      maxAttempts: grade.maxAttempts ?? test.maxAttempts,
      timeLimit: grade.timeLimit ?? test.timeLimit,
    }));
  const nextOrder = Math.max(0, ...questions.map((q) => q.order)) + 1;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        className="mb-0"
        title={test.title}
        description={test.description}
        backHref={base}
        actions={
          <>
            <Button variant="outline" render={<Link href={`${base}/${id}/stats`} />}>
              <BarChart3 className="size-4" /> Statistika
            </Button>
            {editable && (
              <Button variant="outline" onClick={() => setDialog('test')}>
                <Pencil className="size-4" /> Tahrirlash
              </Button>
            )}
          </>
        }
      />
      {!editable && (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          Bu testni {test.createdBy?.name ?? 'boshqa foydalanuvchi'} yaratgan. Siz uni
          ko&apos;ra olasiz, lekin o&apos;zgartira olmaysiz.
        </p>
      )}

      {editable && questions.length > 0 && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm',
            test.isActive ? 'bg-success-soft' : 'bg-muted'
          )}
        >
          <p>
            {test.isActive
              ? `Test yoqilgan. Kimlarga: ${psychGradesLabel(test.targetGrades)}.`
              : hasUnnamedTypes
                ? "Test hozircha o'quvchilarga ko'rinmaydi. Avval tiplarga nom bering: o'quvchi natijasida shu nomlar chiqadi."
                : "Test hozircha o'quvchilarga ko'rinmaydi. Hammasi tayyor bo'lsa, testni yoqing."}
          </p>
          {(test.isActive || !hasUnnamedTypes) && (
            <Button
              variant={test.isActive ? 'outline' : 'default'}
              disabled={saveTest.isPending}
              onClick={() => saveTest.mutate({ isActive: !test.isActive })}
            >
              {test.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {test.isActive ? 'Testni yashirish' : 'Testni yoqish'}
            </Button>
          )}
        </div>
      )}

      <SectionCard
        title="Sinf va vaqt"
        action={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setDialog('schedule')}>
              <CalendarClock className="size-3.5" /> Sinf va vaqtni belgilash
            </Button>
          )
        }
      >
        <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Fact icon={Users} label="Kimlarga">
            <dd className={factValue}>{psychGradesLabel(test.targetGrades)}</dd>
          </Fact>
          <Fact icon={CalendarDays} label="Vaqti (Toshkent)">
            <dd className={factValue}>{psychWindowLabel(test) ?? 'Cheklanmagan'}</dd>
          </Fact>
          <Fact icon={Repeat} label="Urinishlar soni">
            <dd className={factValue}>
              {test.maxAttempts ? `${test.maxAttempts} ta` : 'Cheklanmagan'}
            </dd>
          </Fact>
          <Fact icon={Timer} label="Ishlash vaqti">
            <dd className={factValue}>
              {test.timeLimit ? `${test.timeLimit} daqiqa` : 'Cheklanmagan'}
            </dd>
          </Fact>
          {ownSettings.length > 0 && (
            <Fact
              icon={Settings2}
              label="Alohida sozlamasi bor sinflar"
              className="sm:col-span-2 lg:col-span-4"
            >
              {ownSettings.map((grade) => (
                <dd key={psychGradeLabel(grade)} className={factValue}>
                  {psychGradeLabel(grade)}:{' '}
                  {[psychWindowLabel(grade), ...psychLimitLabels(grade)].filter(Boolean).join(' · ')}
                </dd>
              ))}
            </Fact>
          )}
        </dl>
      </SectionCard>

      {(editable || test.types.length > 0) && (
        <SectionCard
          title={`Tiplar · ${test.types.length}`}
          action={
            editable && (
              <Button
                size="sm"
                variant={hasUnnamedTypes ? 'default' : 'outline'}
                onClick={() => setDialog('types')}
              >
                <Tags className="size-3.5" />{' '}
                {test.types.length ? 'Tiplarga nom berish' : "Tip qo'shish"}
              </Button>
            )
          }
        >
          {test.types.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Hali tip yo&apos;q. Savollar fayli yuklanganda tiplar undan o&apos;zi olinadi.
            </p>
          )}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {test.types.map((type) => (
              <li key={type.code} className="rounded-xl bg-muted/50 p-3.5 text-[15px]">
                <p className="flex items-center gap-2 text-base font-semibold">
                  <StatusPill tone="primary">{type.code}</StatusPill> {type.name}
                </p>
                {type.description && <p className="mt-1.5">{type.description}</p>}
                {!!type.professions?.length && (
                  <p className="mt-1 text-muted-foreground">{type.professions.join(', ')}</p>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard
        flush
        title={`Savollar · ${questions.length}`}
        action={
          editable && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDialog('import')}>
                <Upload className="size-3.5" /> Excel&apos;dan yuklash
              </Button>
              {test.types.length > 0 && (
                <Button size="sm" onClick={() => setDialog('create')}>
                  <Plus className="size-3.5" /> Savol
                </Button>
              )}
            </div>
          )
        }
      >
        {questions.length === 0 ? (
          <EmptyState
            className="m-5"
            icon={ListChecks}
            title="Hali savol yo'q"
            description={
              editable && test.types.length === 0
                ? "Excel faylni yuklang, tiplar undan o'zi olinadi. Savollarni qo'lda yozmoqchi bo'lsangiz, avval \"Tip qo'shish\"ni bosing."
                : "Savol qo'shilmaguncha test o'quvchilarga ko'rinmaydi."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead>
                <tr className="bg-muted/50 text-left text-[13px] text-muted-foreground">
                  <th className="w-14 px-5 py-3 font-semibold">№</th>
                  <th className="px-3 py-3 font-semibold">A varianti</th>
                  <th className="px-3 py-3 font-semibold">B varianti</th>
                  {editable && <th className="px-5 py-3" />}
                </tr>
              </thead>
              <tbody>
                {questions.map((question) => (
                  <tr key={question._id} className="border-t border-muted">
                    <td className="px-5 py-3 tabular-nums">{question.order}</td>
                    <OptionCell option={question.optionA} />
                    <OptionCell option={question.optionB} />
                    {editable && (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`${question.order}-savolni tahrirlash`}
                            onClick={() => setDialog(question)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <ConfirmDelete
                            label={`${question.order}-savolni o'chirish`}
                            title={`${question.order}-savolni o'chirasizmi?`}
                            description={`"${question.optionA.label}" yoki "${question.optionB.label}". Oldingi natijalar o'zgarmaydi.`}
                            onConfirm={() => deleteQuestion.mutate(question._id)}
                          />
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {dialog === 'test' && <PsychTestFormDialog test={test} onClose={close} />}
      {dialog === 'schedule' && <PsychScheduleDialog test={test} onClose={close} />}
      {dialog === 'types' && <PsychTypesDialog test={test} onClose={close} />}
      {dialog === 'import' && (
        <ImportPsychQuestionsDialog
          testId={id}
          types={test.types}
          nextOrder={nextOrder}
          onClose={close}
        />
      )}
      {(dialog === 'create' || (dialog && typeof dialog === 'object')) && (
        <PsychQuestionFormDialog
          testId={id}
          types={test.types}
          question={typeof dialog === 'object' ? dialog : undefined}
          nextOrder={nextOrder}
          onClose={close}
        />
      )}
    </div>
  );
}
