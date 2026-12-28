'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarClock, Lightbulb, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useCreateQuiz } from '@/hooks/use-quizzes';
import { useCourses } from '@/hooks/use-courses';
import { useCourseLessons } from '@/hooks/use-lessons';
import { useAuthStore } from '@/store/auth-store';
import { tashkentLocalToIso } from '@/lib/format';
import {
  ALL_LETTERS_VALUE,
  TargetGradesEditor,
  type TargetGradeEntry,
} from '@/components/quizzes/target-grades-editor';
import {
  TargetTeachersEditor,
  type TargetTeacher,
} from '@/components/quizzes/target-teachers-editor';
import { AntiCheatSettings } from '@/components/quizzes/anti-cheat-settings';
import { NumberPresets } from '@/components/quizzes/number-presets';
import { useUnsavedChangesWarning } from '@/hooks/use-unsaved-changes';
import { DEFAULT_ANTI_CHEAT } from '@/lib/quiz-rules';
import type { QuizAntiCheat, QuizAudience } from '@/types';

const schema = z
  .object({
    title: z.string().min(3, { error: 'Kamida 3 ta belgi' }),
    description: z.string().optional(),
    targetType: z.enum(['standalone', 'course', 'lesson']),
    course: z.string().optional(),
    lesson: z.string().optional(),
    passingScore: z.coerce
      .number({ error: '0 dan 100 gacha son kiriting' })
      .min(0, { error: '0 dan 100 gacha son kiriting' })
      .max(100, { error: '0 dan 100 gacha son kiriting' }),
    maxAttempts: z.coerce
      .number({ error: 'Kamida 1 ta urinish kiriting' })
      .int({ error: 'Butun son kiriting' })
      .min(1, { error: 'Kamida 1 ta urinish kiriting' }),
    timeLimit: z.coerce
      .number({ error: 'Test necha daqiqa davom etishini kiriting' })
      .min(1, { error: 'Test necha daqiqa davom etishini kiriting' }),
    availableFrom: z.string().optional(),
    availableUntil: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.targetType === 'course' && !data.course) {
      ctx.addIssue({ code: 'custom', path: ['course'], message: 'Kursni tanlang' });
    }
    if (data.targetType === 'lesson' && !data.lesson) {
      ctx.addIssue({ code: 'custom', path: ['lesson'], message: 'Darsni tanlang' });
    }
  });

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

const TARGET_TYPES = [
  {
    value: 'standalone',
    label: 'Mustaqil',
    hint: "Test alohida turadi — tanlangan sinflar uni testlar ro'yxatida ko'radi.",
  },
  { value: 'course', label: 'Kursga', hint: "Test tanlangan kursga bog'lanadi." },
  { value: 'lesson', label: 'Darsga', hint: "Test kursning tanlangan darsiga bog'lanadi." },
] as const;

const AUDIENCES: { value: QuizAudience; label: string }[] = [
  { value: 'students', label: "O'quvchilar" },
  { value: 'teachers', label: "O'qituvchilar" },
];

const choiceClass = (active: boolean) =>
  active
    ? 'h-11 rounded-xl border border-primary bg-primary-soft px-4 font-semibold text-primary'
    : 'h-11 rounded-xl border border-input bg-card px-4 font-semibold hover:bg-muted';

const PASSING_PRESETS = [50, 60, 70, 80] as const;
const ATTEMPT_PRESETS = [1, 2, 3, 5] as const;
const TIME_PRESETS = [15, 30, 45, 60] as const;

export default function NewQuizPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isPremium = user?.tarif === 'premium';
  const createQuiz = useCreateQuiz();
  const { data: courses } = useCourses({ page: 1, limit: 100 });

  const myCourses = courses?.items.filter((course) => {
    const teacherId = typeof course.teacher === 'object' ? course.teacher?._id : course.teacher;
    return teacherId === user?._id;
  });

  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      targetType: 'standalone',
      course: '',
      lesson: '',
      passingScore: 60,
      maxAttempts: 3,
      timeLimit: undefined,
      availableFrom: '',
      availableUntil: '',
    },
  });

  const targetType = form.watch('targetType');
  const courseForLessons = targetType === 'lesson' ? form.watch('course') : undefined;
  const { data: courseLessons } = useCourseLessons(courseForLessons);
  const [limitAvailability, setLimitAvailability] = useState(false);
  const [targetGrades, setTargetGrades] = useState<TargetGradeEntry[]>([]);
  const [audience, setAudience] = useState<QuizAudience>('students');
  const [targetTeachers, setTargetTeachers] = useState<TargetTeacher[]>([]);
  const [allTeachers, setAllTeachers] = useState(false);
  // Sinf yoki o'qituvchi tanlanmaganda
  const [targetError, setTargetError] = useState<string | null>(null);
  const [antiCheat, setAntiCheat] = useState<QuizAntiCheat>({ ...DEFAULT_ANTI_CHEAT });

  const forTeachers = audience === 'teachers';
  const gradesRef = useRef<HTMLElement>(null);

  useUnsavedChangesWarning(
    (form.formState.isDirty ||
      targetGrades.length > 0 ||
      targetTeachers.length > 0 ||
      allTeachers) &&
      !createQuiz.isSuccess
  );

  // Sinf/o'qituvchi forma sxemasidan tashqarida — boshqa maydonlardagi xatolar bilan birga ko'rsatiladi
  function checkTargets() {
    const ok =
      (forTeachers && allTeachers) || (forTeachers ? targetTeachers : targetGrades).length > 0;
    setTargetError(ok ? null : `Kamida bitta ${forTeachers ? "o'qituvchi" : 'sinf'} tanlang`);
    return ok;
  }

  function changeAudience(next: QuizAudience) {
    setAudience(next);
    setTargetError(null);
    // O'qituvchilar testi kurs yoki darsga bog'lanmaydi
    if (next === 'teachers') {
      form.setValue('targetType', 'standalone');
      form.setValue('course', '');
      form.setValue('lesson', '');
    }
  }

  function onSubmit(values: FormValues) {
    if (!checkTargets()) {
      gradesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const targetId =
      values.targetType === 'course'
        ? values.course
        : values.targetType === 'lesson'
          ? values.lesson
          : undefined;

    if (limitAvailability) {
      if (!values.availableFrom || !values.availableUntil) {
        if (!values.availableFrom)
          form.setError(
            'availableFrom',
            { message: 'Boshlanish vaqtini kiriting' },
            { shouldFocus: true }
          );
        if (!values.availableUntil)
          form.setError('availableUntil', { message: 'Tugash vaqtini kiriting' });
        return;
      }
      if (values.availableUntil <= values.availableFrom) {
        form.setError('availableUntil', {
          message: "Tugash vaqti boshlanish vaqtidan keyin bo'lishi kerak",
        });
        return;
      }
    }

    createQuiz.mutate(
      {
        title: values.title,
        description: values.description,
        targetType: values.targetType,
        targetId,
        passingScore: values.passingScore,
        maxAttempts: values.maxAttempts,
        timeLimit: values.timeLimit,
        ...(forTeachers
          ? {
              audience,
              ...(allTeachers
                ? { allTeachers }
                : { targetTeachers: targetTeachers.map((t) => t._id) }),
            }
          : {
              targetGrades: targetGrades.map((entry) => ({
                number: Number(entry.number),
                letter: entry.letter === ALL_LETTERS_VALUE ? undefined : entry.letter,
                availableFrom: entry.availableFrom
                  ? tashkentLocalToIso(entry.availableFrom)
                  : undefined,
                availableUntil: entry.availableUntil
                  ? tashkentLocalToIso(entry.availableUntil)
                  : undefined,
                maxAttempts: entry.maxAttempts ? Number(entry.maxAttempts) : undefined,
                timeLimit: entry.timeLimit ? Number(entry.timeLimit) : undefined,
              })),
            }),
        availableFrom: limitAvailability ? tashkentLocalToIso(values.availableFrom!) : undefined,
        availableUntil: limitAvailability ? tashkentLocalToIso(values.availableUntil!) : undefined,
        antiCheat,
      },
      { onSuccess: (quiz) => router.push(`/teacher/quizzes/${quiz._id}`) }
    );
  }
  return (
    <div className="mx-auto w-full max-w-5xl xl:max-w-7xl">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, checkTargets)} className="flex flex-col gap-4">
          <div>
            <nav aria-label="Yo'l" className="text-sm text-muted-foreground">
              <Link href="/teacher/quizzes" className="hover:text-foreground">
                Testlarim
              </Link>{' '}
              / Yangi test
            </nav>
            <h1 className="mt-1 font-heading text-2xl font-semibold sm:text-[26px]">Yangi test</h1>
            <p className="mt-1 text-muted-foreground">
              Avval sozlamalarni saqlaysiz, keyingi sahifada savollarni qo&apos;lda yoki Word
              fayldan qo&apos;shasiz.
            </p>
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4">
              <section className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5">
                <h2 className="font-bold">1. Asosiy sozlamalar</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem className="content-start space-y-1">
                        <FormLabel className="font-semibold">Test nomi</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Masalan: Kasrlar, 1-chorak"
                            {...field}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div
                    role="group"
                    aria-labelledby="audience-label"
                    className="flex flex-col gap-2"
                  >
                    <span id="audience-label" className="text-sm leading-none font-semibold">
                      Kimlar ishlaydi?
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {AUDIENCES.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={audience === option.value}
                          onClick={() => changeAudience(option.value)}
                          className={choiceClass(audience === option.value)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {!forTeachers && (
                    <FormField
                      control={form.control}
                      name="targetType"
                      render={({ field }) => (
                        <FormItem className="content-start space-y-1">
                          <FormLabel className="font-semibold">Test qayerga tegishli?</FormLabel>
                          <div className="flex flex-wrap gap-2">
                            {TARGET_TYPES.map((option) => (
                              <button
                                key={option.value}
                                type="button"
                                aria-pressed={field.value === option.value}
                                onClick={() => {
                                  field.onChange(option.value);
                                  form.setValue('course', '');
                                  form.setValue('lesson', '');
                                }}
                                className={choiceClass(field.value === option.value)}
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                          <p className="text-[13px] text-muted-foreground">
                            {TARGET_TYPES.find((option) => option.value === field.value)?.hint}
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="font-semibold">Tavsif (ixtiyoriy)</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Test boshlashdan oldin ko'rinadi"
                          rows={1}
                          className="min-h-11"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {(targetType === 'course' || targetType === 'lesson') && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="course"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="font-semibold">Kurs</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={(v) => {
                              field.onChange(v);
                              form.setValue('lesson', '');
                            }}
                            items={
                              myCourses?.map((course) => ({
                                value: course._id,
                                label: course.title,
                              })) ?? []
                            }
                          >
                            <FormControl>
                              <SelectTrigger className="h-11 w-full">
                                <SelectValue placeholder="Kursni tanlang" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {myCourses?.map((course) => (
                                <SelectItem key={course._id} value={course._id}>
                                  {course.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {myCourses?.length === 0 && (
                            <p className="text-[13px] text-muted-foreground">
                              Sizda hali kurs yo&apos;q.{' '}
                              <Link
                                href="/teacher/courses/new"
                                className="font-semibold text-primary hover:underline"
                              >
                                Kurs yaratish
                              </Link>
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {targetType === 'lesson' && courseForLessons && (
                      <FormField
                        control={form.control}
                        name="lesson"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="font-semibold">Dars</FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                              items={
                                courseLessons?.map((lesson) => ({
                                  value: lesson._id,
                                  label: lesson.title,
                                })) ?? []
                              }
                            >
                              <FormControl>
                                <SelectTrigger className="h-11 w-full">
                                  <SelectValue placeholder="Darsni tanlang" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {courseLessons?.map((lesson) => (
                                  <SelectItem key={lesson._id} value={lesson._id}>
                                    {lesson.title}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {courseLessons?.length === 0 && (
                              <p className="text-[13px] text-muted-foreground">
                                Bu kursda hali dars yo&apos;q
                              </p>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </div>
                )}
              </section>

              <section className="@container flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5">
                <h2 className="font-bold">2. Vaqt va baholash</h2>
                <FormField
                  control={form.control}
                  name="timeLimit"
                  render={({ field }) => (
                    <FormItem className="gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <FormLabel className="w-full font-semibold @lg:w-auto @lg:flex-1">
                          Test davomiyligi
                        </FormLabel>
                        <NumberPresets
                          label="Test davomiyligi: tayyor qiymatlar"
                          value={Number(field.value)}
                          options={TIME_PRESETS}
                          onSelect={(n) =>
                            form.setValue('timeLimit', n, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                        />
                        <div className="relative w-28">
                          <FormControl>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              placeholder="—"
                              {...field}
                              value={(field.value as number | undefined) ?? ''}
                              className="pr-15 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </FormControl>
                          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                            daqiqa
                          </span>
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="passingScore"
                  render={({ field }) => (
                    <FormItem className="gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <FormLabel className="w-full font-semibold @lg:w-auto @lg:flex-1">
                          O&apos;tish balli
                        </FormLabel>
                        <NumberPresets
                          label="O'tish balli: tayyor qiymatlar"
                          value={Number(field.value)}
                          options={PASSING_PRESETS}
                          suffix="%"
                          onSelect={(n) =>
                            form.setValue('passingScore', n, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                        />
                        <div className="relative w-20 @lg:w-28">
                          <FormControl>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={100}
                              {...field}
                              value={(field.value as number | undefined) ?? ''}
                              className="pr-8 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </FormControl>
                          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                            %
                          </span>
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxAttempts"
                  render={({ field }) => (
                    <FormItem className="gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <FormLabel className="w-full font-semibold @lg:w-auto @lg:flex-1">
                          Urinishlar soni
                        </FormLabel>
                        <NumberPresets
                          label="Urinishlar soni: tayyor qiymatlar"
                          value={Number(field.value)}
                          options={ATTEMPT_PRESETS}
                          onSelect={(n) =>
                            form.setValue('maxAttempts', n, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                        />
                        <div className="relative w-28">
                          <FormControl>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              {...field}
                              value={(field.value as number | undefined) ?? ''}
                              className="pr-15 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </FormControl>
                          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                            marta
                          </span>
                        </div>
                      </div>
                      <FormMessage />
                      {!isPremium && Number(field.value) > 1 && (
                        <p className="flex items-start gap-1.5 text-[13px] text-gold-foreground">
                          <Lightbulb className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            1 tadan ko&apos;p urinish Premium bilan ishlaydi —{' '}
                            <Link
                              href="/premium"
                              className="font-medium underline underline-offset-2"
                            >
                              batafsil
                            </Link>
                          </span>
                        </p>
                      )}
                    </FormItem>
                  )}
                />
              </section>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <section
                ref={gradesRef}
                className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5"
              >
                <h2 className="font-bold">
                  3. Qaysi {forTeachers ? "o'qituvchilar" : 'sinflar'} ishlaydi?
                </h2>
                <p className="text-sm text-muted-foreground">
                  {forTeachers
                    ? "Hammasini yoki kerakli o'qituvchilarni tanlang."
                    : 'Sinf raqamini, keyin guruhini bosing.'}
                </p>
                <div>
                  {forTeachers ? (
                    <TargetTeachersEditor
                      value={targetTeachers}
                      all={allTeachers}
                      onAllChange={(next) => {
                        setAllTeachers(next);
                        setTargetError(null);
                      }}
                      onChange={(next) => {
                        setTargetTeachers(next);
                        if (next.length > 0) setTargetError(null);
                      }}
                    />
                  ) : (
                    <TargetGradesEditor
                      value={targetGrades}
                      onChange={(next) => {
                        setTargetGrades(next);
                        if (next.length > 0) setTargetError(null);
                      }}
                      isPremium={isPremium}
                    />
                  )}
                </div>
                {targetError && (
                  <p role="alert" className="font-medium text-destructive">
                    {targetError}
                  </p>
                )}
              </section>

              <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
                <h2 className="font-bold">4. Qachon ochiq bo&apos;ladi?</h2>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="limit-availability"
                    checked={limitAvailability}
                    onCheckedChange={(checked) => setLimitAvailability(checked === true)}
                  />
                  <Label
                    htmlFor="limit-availability"
                    className="cursor-pointer text-[15px] leading-snug font-normal"
                  >
                    Boshlanish va tugash vaqtini belgilash (aks holda doim ochiq)
                  </Label>
                </div>
                {limitAvailability && (
                  <div className="@container space-y-3">
                    <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="availableFrom"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="font-semibold">Boshlanish vaqti</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input type="datetime-local" className="h-11 pl-9" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="availableUntil"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="font-semibold">Tugash vaqti</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input type="datetime-local" className="h-11 pl-9" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Vaqtlar Toshkent vaqti (GMT+5) bo&apos;yicha kiritiladi
                    </p>
                  </div>
                )}
              </section>

              <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
                <h2 className="font-bold">5. Nazorat</h2>
                <AntiCheatSettings value={antiCheat} onChange={setAntiCheat} />
              </section>

              <Button
                type="submit"
                size="lg"
                className="h-12 w-full text-base sm:w-auto sm:self-end"
                disabled={createQuiz.isPending}
              >
                {createQuiz.isPending && <Loader2 className="size-4 animate-spin" />}
                Saqlash va savollarga o&apos;tish
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
