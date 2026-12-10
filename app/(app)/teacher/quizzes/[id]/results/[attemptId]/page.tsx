"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  Clock,
  Hourglass,
  Loader2,
  Minus,
  PenLine,
  ShieldAlert,
  TimerOff,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { StatusPill } from "@/components/dashboard/dashboard-ui";
import { ScoreRing } from "@/components/quizzes/attempt-result-view";
import { VIOLATION_KIND_LABELS } from "@/hooks/use-quiz-proctoring";
import {
  useDeleteAttempt,
  useQuizWithAnswers,
  useQuizResults,
} from "@/hooks/use-quizzes";
import { useAuthStore } from "@/store/auth-store";
import { getAttemptQuestions } from "@/lib/quiz-rules";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatDuration,
  formatTashkentDateTime,
  initials,
} from "@/lib/format";
import type { Attempt, EvaluatedAnswer, Question } from "@/types";

interface PageProps {
  params: Promise<{ id: string; attemptId: string }>;
}

const TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Ko'p tanlovli",
  true_false: "To'g'ri / Noto'g'ri",
  open_ended: "Ochiq savol",
};

type QuestionStatus = "correct" | "wrong" | "skipped" | "pending";
type Filter = "all" | QuestionStatus;

const STATUS_STYLES: Record<QuestionStatus, { badge: string; label: string }> =
  {
    correct: { badge: "bg-success-soft text-success", label: "To'g'ri" },
    wrong: {
      badge: "bg-destructive-soft text-destructive",
      label: "Noto'g'ri",
    },
    skipped: { badge: "bg-muted text-muted-foreground", label: "Javobsiz" },
    pending: {
      badge: "bg-gold-soft text-gold-foreground",
      label: "Tekshiruvda",
    },
  };

function isAnswered(answer: EvaluatedAnswer | undefined) {
  const value = answer?.givenAnswer;
  return !(
    value === undefined ||
    value === null ||
    value === "" ||
    value === -1
  );
}

function questionStatus(
  question: Question,
  answer: EvaluatedAnswer | undefined,
  attemptPending: boolean,
): QuestionStatus {
  if (attemptPending && question.type === "open_ended") return "pending";
  if (answer?.isCorrect) return "correct";
  return isAnswered(answer) ? "wrong" : "skipped";
}

function StatusIcon({
  status,
  className,
}: {
  status: QuestionStatus;
  className?: string;
}) {
  if (status === "correct") return <Check className={className} />;
  if (status === "wrong") return <X className={className} />;
  if (status === "pending") return <Hourglass className={className} />;
  return <Minus className={className} />;
}

function studentIdOf(attempt: Attempt) {
  return typeof attempt.student === "object"
    ? attempt.student?._id
    : attempt.student;
}

export default function TeacherAttemptDetailPage({ params }: PageProps) {
  const { id, attemptId } = use(params);
  const {
    data: quiz,
    isLoading: quizLoading,
    isError: quizError,
    refetch: refetchQuiz,
  } = useQuizWithAnswers(id);
  const {
    data: attempts,
    isLoading: attemptsLoading,
    isError: attemptsError,
    refetch: refetchAttempts,
  } = useQuizResults(id);
  const router = useRouter();
  const deleteAttempt = useDeleteAttempt(id);
  const isSuperadmin = useAuthStore((s) => s.user?.role === "superadmin");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  if (quizLoading || attemptsLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <div className="h-5 w-64 animate-pulse rounded bg-muted" />
        <div className="h-56 animate-pulse rounded-[22px] bg-muted" />
        <div className="h-96 animate-pulse rounded-[20px] bg-muted" />
      </div>
    );
  }

  if (quizError || attemptsError) {
    return (
      <ErrorState
        onRetry={() => {
          refetchQuiz();
          refetchAttempts();
        }}
      />
    );
  }

  if (!quiz) {
    return (
      <EmptyState
        title="Test topilmadi"
        action={
          <Button variant="outline" render={<Link href="/teacher/quizzes" />}>
            Testlarga qaytish
          </Button>
        }
      />
    );
  }

  const attempt = attempts?.find((a) => a._id === attemptId);

  if (!attempt) {
    return (
      <EmptyState
        title="Urinish topilmadi"
        action={
          <Button
            variant="outline"
            render={<Link href={`/teacher/quizzes/${id}/results`} />}
          >
            Natijalarga qaytish
          </Button>
        }
      />
    );
  }

  const student = typeof attempt.student === "object" ? attempt.student : null;
  const grade =
    student?.grade?.number != null
      ? `${student.grade.number}${student.grade.letter ? `-${student.grade.letter}` : ""} sinf`
      : null;
  const questions = getAttemptQuestions(quiz.questions, attempt);
  const answerByQuestion = new Map(attempt.answers.map((a) => [a.question, a]));
  const isPending = attempt.status === "submitted";
  const isExpired = attempt.status === "expired";
  const percent = Math.round(attempt.scorePercent ?? 0);
  const ringTone =
    isExpired || isPending ? "muted" : attempt.passed ? "success" : "danger";
  const overTime =
    quiz.timeLimit != null &&
    attempt.durationSeconds != null &&
    attempt.durationSeconds > quiz.timeLimit * 60;

  const rows = questions.map((question, index) => {
    const answer = answerByQuestion.get(question._id);
    return {
      question,
      index,
      answer,
      status: questionStatus(question, answer, isPending),
    };
  });
  const counts: Record<Filter, number> = {
    all: rows.length,
    correct: rows.filter((r) => r.status === "correct").length,
    wrong: rows.filter((r) => r.status === "wrong").length,
    skipped: rows.filter((r) => r.status === "skipped").length,
    pending: rows.filter((r) => r.status === "pending").length,
  };
  const visibleRows =
    filter === "all" ? rows : rows.filter((r) => r.status === filter);

  const studentId = studentIdOf(attempt);
  const studentAttempts = (attempts ?? [])
    .filter((a) => studentIdOf(a) === studentId)
    .sort((a, b) => (a.attemptNumber ?? 0) - (b.attemptNumber ?? 0));

  const violations = attempt.violations ?? [];
  const autoSubmitted = attempt.autoSubmitReason === "violations";

  const statusPill = isExpired ? (
    <StatusPill tone="danger" className="px-3 py-1.5 text-sm">
      <TimerOff className="size-4" /> Vaqt tugadi
    </StatusPill>
  ) : isPending ? (
    <StatusPill tone="warning" className="px-3 py-1.5 text-sm">
      <Hourglass className="size-4" /> Tekshirilmoqda
    </StatusPill>
  ) : attempt.passed ? (
    <StatusPill tone="success" className="px-3 py-1.5 text-sm">
      <Check className="size-4" /> O&apos;tdi
    </StatusPill>
  ) : (
    <StatusPill tone="danger" className="px-3 py-1.5 text-sm">
      <X className="size-4" /> O&apos;tmadi
    </StatusPill>
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/teacher/quizzes" />}>
              Testlar
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={`/teacher/quizzes/${id}`} />}>
              {quiz.title}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink
              render={<Link href={`/teacher/quizzes/${id}/results`} />}
            >
              Natijalar
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{student?.name ?? "O'quvchi"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Asosiy natija */}
      <section className="flex flex-wrap items-center gap-6 rounded-[22px] border border-border bg-card p-5 sm:gap-8 sm:p-7">
        <div className="relative mx-auto size-[140px] shrink-0 sm:mx-0 sm:size-[160px]">
          <ScoreRing percent={isExpired ? 0 : percent} tone={ringTone} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {isExpired ? (
              <TimerOff className="size-10 text-destructive" />
            ) : isPending ? (
              <Hourglass className="size-10 text-muted-foreground" />
            ) : (
              <>
                <span className="font-heading text-4xl font-bold tabular-nums">
                  {percent}%
                </span>
                <span className="text-[13px] text-muted-foreground">
                  o&apos;tish {quiz.passingScore}%
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
          <div className="flex items-center gap-3">
            <Avatar className="size-11">
              <AvatarFallback>{initials(student?.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-xl font-semibold sm:text-2xl">
                {student?.name ?? "—"}
              </h1>
              <p className="truncate text-sm text-muted-foreground">
                {[grade, `${attempt.attemptNumber ?? 1}-urinish`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {statusPill}
            {!isPending && !isExpired && attempt.totalPoints != null && (
              <StatusPill tone="neutral" className="px-3 py-1.5 text-sm">
                {attempt.earnedPoints ?? 0} / {attempt.totalPoints} ball
              </StatusPill>
            )}
            {violations.length > 0 && (
              <StatusPill
                tone={autoSubmitted ? "danger" : "warning"}
                className="px-3 py-1.5 text-sm"
              >
                <ShieldAlert className="size-4" /> {violations.length}{" "}
                qoidabuzarlik
              </StatusPill>
            )}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            <span>
              <strong className="text-success">{counts.correct}</strong>{" "}
              to&apos;g&apos;ri
            </span>
            <span>
              <strong className="text-destructive">{counts.wrong}</strong>{" "}
              noto&apos;g&apos;ri
            </span>
            {counts.skipped > 0 && (
              <span>
                <strong className="text-muted-foreground">
                  {counts.skipped}
                </strong>{" "}
                javobsiz
              </span>
            )}
            {counts.pending > 0 && (
              <span>
                <strong className="text-gold-foreground">
                  {counts.pending}
                </strong>{" "}
                tekshiruvda
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {attempt.startedAt && (
              <span className="flex items-center gap-1">
                <CalendarClock className="size-3.5" />
                Boshlagan: {formatTashkentDateTime(attempt.startedAt)}
              </span>
            )}
            {attempt.submittedAt && !isExpired && (
              <span className="flex items-center gap-1">
                <Check className="size-3.5" />
                Topshirgan: {formatDateTime(attempt.submittedAt)}
              </span>
            )}
            {attempt.durationSeconds != null && !isExpired && (
              <span
                className={cn(
                  "flex items-center gap-1",
                  overTime && "font-medium text-destructive",
                )}
              >
                {overTime ? (
                  <AlertTriangle className="size-3.5" />
                ) : (
                  <Clock className="size-3.5" />
                )}
                {formatDuration(attempt.durationSeconds)}
                {quiz.timeLimit != null && ` / ${quiz.timeLimit} daq`}
              </span>
            )}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:w-auto [&>*]:w-full">
          {isPending && (
            <Button
              size="lg"
              render={
                <Link
                  href={`/teacher/quizzes/${id}/results?attemptId=${attemptId}`}
                />
              }
            >
              <PenLine className="size-4" /> Baholash
            </Button>
          )}
          <Button
            size="lg"
            variant="outline"
            render={<Link href={`/teacher/quizzes/${id}/results`} />}
          >
            <ArrowLeft className="size-4" /> Natijalar
          </Button>
          {isSuperadmin && (
            <Button
              size="lg"
              variant="ghost"
              className="text-destructive hover:bg-destructive-soft hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" /> O&apos;chirish
            </Button>
          )}
        </div>
      </section>

      {/* O'quvchining boshqa urinishlari */}
      {studentAttempts.length > 1 && (
        <nav
          aria-label="Urinishlar"
          className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-border bg-card p-2"
        >
          <span className="shrink-0 px-2 text-sm font-medium text-muted-foreground">
            Urinishlar
          </span>
          {studentAttempts.map((a, idx) => {
            const isActive = a._id === attemptId;
            const num = a.attemptNumber ?? idx + 1;
            const label =
              a.status === "expired"
                ? "vaqt tugadi"
                : a.status === "submitted"
                  ? "tekshiruvda"
                  : `${Math.round(a.scorePercent ?? 0)}%`;
            const tone =
              a.status === "submitted"
                ? "bg-gold-soft text-gold-foreground"
                : a.passed && a.status !== "expired"
                  ? "bg-success-soft text-success"
                  : "bg-destructive-soft text-destructive";
            return (
              <Link
                key={a._id}
                href={`/teacher/quizzes/${id}/results/${a._id}`}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : cn(tone, "hover:opacity-80"),
                )}
              >
                {num}-urinish
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs tabular-nums",
                    isActive ? "bg-primary-foreground/20" : "bg-background/60",
                  )}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Bildirishnomalar */}
      {isExpired && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl bg-destructive-soft px-[18px] py-3.5 text-destructive"
        >
          <TimerOff className="mt-0.5 size-5 shrink-0" />
          <p>
            O&apos;quvchi testni ajratilgan vaqt ichida yakunlamadi — urinish
            bekor qilindi va urinishlar soniga qo&apos;shildi.
          </p>
        </div>
      )}
      {isPending && (
        <div
          role="status"
          className="flex flex-col items-start gap-3 rounded-2xl bg-gold-soft px-[18px] py-3.5 text-gold-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <p>
            <strong>{counts.pending} ta ochiq savol</strong> baholanishini
            kutmoqda. Yakuniy ball baholangach hisoblanadi.
          </p>
        </div>
      )}

      {/* Anti-cheat qaydlari */}
      {(violations.length > 0 || autoSubmitted) && (
        <section
          className={cn(
            "overflow-hidden rounded-[20px] border bg-card",
            autoSubmitted ? "border-destructive/40" : "border-gold/50",
          )}
        >
          <div
            className={cn(
              "flex items-center gap-2 px-5 py-3.5 font-bold",
              autoSubmitted
                ? "bg-destructive-soft text-destructive"
                : "bg-gold-soft text-gold-foreground",
            )}
          >
            <ShieldAlert className="size-5 shrink-0" />
            Test oynasidan {violations.length} marta chiqqan
            {autoSubmitted && (
              <span className="font-medium"> — test avtomatik yakunlandi</span>
            )}
          </div>
          {violations.length > 0 && (
            <ol className="relative flex flex-col gap-3 px-5 py-4">
              {violations.map((v, idx) => (
                <li
                  key={`${v.at}-${idx}`}
                  className="flex items-start gap-3 text-sm"
                >
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium">
                      {VIOLATION_KIND_LABELS[v.kind] ?? v.kind}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {formatTashkentDateTime(v.at)}
                      {v.durationMs != null && v.durationMs > 0 && (
                        <>
                          {" "}
                          ·{" "}
                          {formatDuration(
                            Math.max(1, Math.round(v.durationMs / 1000)),
                          )}
                        </>
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Javoblar tahlili */}
      {questions.length > 0 && (
        <section className="overflow-hidden rounded-[20px] border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-bold">Javoblar tahlili</h2>
            <div role="tablist" className="flex gap-1.5 overflow-x-auto">
              {(
                [
                  ["all", "Hammasi"],
                  ["correct", "To'g'ri"],
                  ["wrong", "Noto'g'ri"],
                  ["skipped", "Javobsiz"],
                  ["pending", "Tekshiruvda"],
                ] as const
              )
                .filter(([key]) => key === "all" || counts[key] > 0)
                .map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    onClick={() => setFilter(key)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                      filter === key
                        ? "bg-foreground text-background"
                        : "bg-muted text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                    <span className="tabular-nums opacity-70">
                      {counts[key]}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* Savollar xaritasi — tez o'tish uchun */}
          <div className="flex flex-wrap gap-1.5 border-b border-border px-5 py-3">
            {rows.map((r) => (
              <a
                key={r.question._id}
                href={`#q-${r.index + 1}`}
                title={`${r.index + 1}-savol — ${STATUS_STYLES[r.status].label}`}
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg text-sm font-bold tabular-nums transition-opacity hover:opacity-75",
                  STATUS_STYLES[r.status].badge,
                )}
              >
                {r.index + 1}
              </a>
            ))}
          </div>

          {visibleRows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              Bu bo&apos;limda savol yo&apos;q
            </p>
          ) : (
            <ol>
              {visibleRows.map(({ question, index, answer, status }) => (
                <li
                  key={question._id}
                  id={`q-${index + 1}`}
                  className="scroll-mt-24 border-b border-muted px-5 py-5 last:border-0 sm:px-6 sm:py-6"
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl",
                        STATUS_STYLES[status].badge,
                      )}
                      aria-label={STATUS_STYLES[status].label}
                    >
                      <StatusIcon status={status} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 pt-1 text-lg font-semibold leading-snug wrap-break-word whitespace-pre-wrap sm:text-xl">
                          {index + 1}. {question.text}
                        </p>
                        <span
                          className={cn(
                            "shrink-0 rounded-lg px-2.5 py-1 text-base font-bold tabular-nums",
                            STATUS_STYLES[status].badge,
                          )}
                        >
                          {status === "pending"
                            ? "?"
                            : (answer?.pointsEarned ?? 0)}
                          /{question.points}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {TYPE_LABELS[question.type]}
                        {status === "skipped" && " · javob berilmagan"}
                      </p>

                      {question.type === "multiple_choice" &&
                        question.options && (
                          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                            {question.options.map((option, optIdx) => (
                              <OptionTile
                                key={option.label}
                                letter={option.label}
                                text={option.text}
                                isCorrect={optIdx === question.correctAnswer}
                                isGiven={optIdx === answer?.givenAnswer}
                              />
                            ))}
                          </ul>
                        )}

                      {question.type === "true_false" && (
                        <ul className="mt-4 grid grid-cols-2 gap-2.5">
                          {[true, false].map((value) => (
                            <OptionTile
                              key={String(value)}
                              text={value ? "To'g'ri" : "Noto'g'ri"}
                              isCorrect={question.correctAnswer === value}
                              isGiven={answer?.givenAnswer === value}
                            />
                          ))}
                        </ul>
                      )}

                      {question.type === "open_ended" && (
                        <div className="mt-4 flex flex-col gap-2.5 text-base">
                          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
                            <p className="mb-0.5 text-xs font-semibold text-muted-foreground">
                              O&apos;quvchi javobi
                            </p>
                            <p className="wrap-break-word whitespace-pre-wrap">
                              {typeof answer?.givenAnswer === "string" &&
                              answer.givenAnswer ? (
                                answer.givenAnswer
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </p>
                          </div>
                          {question.sampleAnswer && (
                            <div className="rounded-xl bg-success-soft px-3.5 py-2.5">
                              <p className="mb-0.5 text-xs font-semibold text-success">
                                Namuna javob
                              </p>
                              <p className="wrap-break-word whitespace-pre-wrap">
                                {question.sampleAnswer}
                              </p>
                            </div>
                          )}
                          {answer?.feedback && (
                            <div className="rounded-xl bg-primary-soft px-3.5 py-2.5">
                              <p className="mb-0.5 text-xs font-semibold text-primary">
                                Sizning izohingiz
                              </p>
                              <p className="wrap-break-word whitespace-pre-wrap">
                                {answer.feedback}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Urinishni o&apos;chirasizmi?</AlertDialogTitle>
            <AlertDialogDescription>
              Urinishda texnik xato bo&apos;lgan bo&apos;lsa o&apos;chiring —
              o&apos;quvchi qayta urina oladi. Bu urinish uchun olmos berilgan
              bo&apos;lsa, u avtomatik qaytarib olinadi. Bu amalni bekor qilib
              bo&apos;lmaydi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteAttempt.isPending}
              onClick={() =>
                deleteAttempt.mutate(attemptId, {
                  onSuccess: () =>
                    router.replace(`/teacher/quizzes/${id}/results`),
                })
              }
            >
              {deleteAttempt.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              O&apos;chirish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OptionTile({
  letter,
  text,
  isCorrect,
  isGiven,
}: {
  letter?: string;
  text: string;
  isCorrect: boolean;
  isGiven: boolean;
}) {
  const wrongPick = isGiven && !isCorrect;
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-base sm:text-lg",
        isCorrect
          ? "border-success/40 bg-success-soft"
          : wrongPick
            ? "border-destructive/40 bg-destructive-soft"
            : "border-border",
      )}
    >
      {letter && (
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold",
            isCorrect
              ? "bg-success text-success-foreground"
              : wrongPick
                ? "bg-destructive text-white"
                : "bg-muted text-muted-foreground",
          )}
        >
          {letter}
        </span>
      )}
      <span className="min-w-0 flex-1 wrap-break-word">
        {text}
        {(isGiven || isCorrect) && (
          <span className="mt-1 flex flex-wrap gap-1">
            {isGiven && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-xs font-semibold",
                  isCorrect
                    ? "bg-success/15 text-success"
                    : "bg-destructive/15 text-destructive",
                )}
              >
                O&apos;quvchi tanlovi
              </span>
            )}
            {isCorrect && (
              <span className="rounded bg-success/15 px-1.5 py-0.5 text-xs font-semibold text-success">
                To&apos;g&apos;ri javob
              </span>
            )}
          </span>
        )}
      </span>
      {isGiven && (
        <span
          className={cn(
            "shrink-0",
            isCorrect ? "text-success" : "text-destructive",
          )}
        >
          {isCorrect ? <Check className="size-5" /> : <X className="size-5" />}
        </span>
      )}
    </li>
  );
}
