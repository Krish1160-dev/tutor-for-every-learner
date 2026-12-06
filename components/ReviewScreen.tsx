"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type {
  JudgeResult,
  Question,
  StudyConfig,
  TutorTurn,
} from "@/lib/types";
import { ErrorBox, Spinner } from "./ui";

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  config: StudyConfig;
  questions: Question[];
  answers: number[];
  beforeScore: number;
  weakest: string;
  isStretch: boolean;
  tutor: TutorTurn | null;
  attempt: number;
  judge: JudgeResult | null;
  tutorLoading: boolean;
  tutorError: string | null;
  onSubmitReply: (text: string) => void;
  onRetryExplanation: () => void;
  onRetryTutor: () => void;
  onSkipToProof: () => void;
};

type Status = "correct" | "wrong" | "skipped";

type Filter = "all" | "review" | "correct";

export function ReviewScreen({
  config,
  questions,
  answers,
  beforeScore,
  weakest,
  isStretch,
  tutor,
  attempt,
  judge,
  tutorLoading,
  tutorError,
  onSubmitReply,
  onRetryExplanation,
  onRetryTutor,
  onSkipToProof,
}: Props) {
  const total = questions.length;
  const pct = total > 0 ? Math.round((beforeScore / total) * 100) : 0;
  const [filter, setFilter] = useState<Filter>("all");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);

  const statuses = questions.map((q, i) => statusOf(q, answers[i]));
  const needsReview = statuses.filter((s) => s !== "correct").length;
  const correctCount = statuses.filter((s) => s === "correct").length;

  const visible = questions
    .map((_, i) => i)
    .filter((i) =>
      filter === "all"
        ? true
        : filter === "review"
        ? statuses[i] !== "correct"
        : statuses[i] === "correct"
    );

  const openPos = openIndex === null ? -1 : visible.indexOf(openIndex);
  const openQuestion = openIndex === null ? null : questions[openIndex];
  const isLast = openPos === visible.length - 1;

  const goTo = (delta: number) => {
    if (openPos < 0) return;
    const next = visible[openPos + delta];
    if (typeof next === "number") setOpenIndex(next);
  };

  const startProof = () => {
    setOpenIndex(null);
    setTutorOpen(false);
    onSkipToProof();
  };

  return (
    <div className="animate-fade-up space-y-1.5">
      <section className="rounded-xl bg-gradient-to-r from-brand-600 to-brand-800 px-3 py-1.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/70">
            Before score
            <span className="text-base font-extrabold leading-none text-white">
              {beforeScore}
              <span className="text-[10px] font-semibold text-white/50">
                /{total}
              </span>
            </span>
            <span className="text-[9px] font-semibold text-white/60">
              {pct}%
            </span>
          </p>
          <button
            onClick={() => setTutorOpen(true)}
            className="min-h-[30px] shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/25"
          >
            🧑‍🏫 Tutor check
          </button>
        </div>
        <div className="mt-1 h-0.5 w-full overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full animate-bar rounded-full bg-mint-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-white p-0.5 ring-1 ring-black/5">
        {(
          [
            ["all", `All (${total})`],
            ["review", `Needs Review (${needsReview})`],
            ["correct", `Correct (${correctCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`min-h-[30px] rounded-md px-1 py-0.5 text-[10px] font-bold transition ${
              filter === key
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {visible.map((i) => (
          <QuestionRow
            key={i}
            question={questions[i]}
            index={i}
            chosen={answers[i]}
            onOpen={() => setOpenIndex(i)}
          />
        ))}
        {visible.length === 0 && (
          <p className="rounded-xl bg-white px-3 py-4 text-center text-xs text-slate-500 ring-1 ring-black/5">
            Nothing in this filter.
          </p>
        )}
      </div>

      <button
        onClick={startProof}
        className="btn-primary w-full py-2 text-sm"
      >
        Continue to Proof →
      </button>

      {openQuestion && openIndex !== null && (
        <SolutionView
          question={openQuestion}
          index={openIndex}
          chosen={answers[openIndex]}
          position={Math.max(openPos, 0)}
          total={visible.length}
          isLast={isLast}
          onClose={() => setOpenIndex(null)}
          onPrev={() => goTo(-1)}
          onNext={() => goTo(1)}
          onStartProof={startProof}
        />
      )}

      {tutorOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex flex-col bg-slate-50">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
              <button
                onClick={() => setTutorOpen(false)}
                className="flex min-h-[44px] items-center gap-2 rounded-full px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                ← Back to all {total} questions
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              <TutorCheck
                config={config}
                weakest={weakest}
                isStretch={isStretch}
                tutor={tutor}
                attempt={attempt}
                judge={judge}
                loading={tutorLoading}
                error={tutorError}
                onSubmitReply={onSubmitReply}
                onRetryExplanation={onRetryExplanation}
                onRetryTutor={onRetryTutor}
                onSkipToProof={startProof}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// One question, fully explained
// ---------------------------------------------------------------------------

const STATUS_ICON: Record<Status, string> = {
  correct: "✅",
  wrong: "❌",
  skipped: "⏭️",
};

const STATUS_LABEL: Record<Status, string> = {
  correct: "Correct",
  wrong: "Wrong",
  skipped: "Skipped",
};

function statusOf(q: Question, chosen: number | undefined): Status {
  if (typeof chosen !== "number" || chosen < 0) return "skipped";
  return chosen === q.correct ? "correct" : "wrong";
}

function solutionFor(q: Question): string {
  if (q.solution) return q.solution;
  return [
    `Step 1: Identify the idea being tested${
      q.keyConcept ? `: ${q.keyConcept}` : "."
    }`,
    `Step 2: ${q.explanation || "Apply the rule carefully to the given values."}`,
    `Step 3: Therefore the correct answer is ${LETTERS[q.correct]} ${
      q.options[q.correct]
    }.`,
  ].join("\n");
}

function statusBadgeClass(status: Status): string {
  if (status === "correct") {
    return "bg-mint-500/15 text-mint-700 ring-mint-500/30";
  }
  if (status === "wrong") {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function whyFor(q: Question, chosen: number | undefined): string {
  if (typeof chosen !== "number" || chosen < 0) {
    return q.keyConcept
      ? `You skipped this one. It tests ${q.keyConcept}.`
      : "You skipped this one. Read the first step below to see how it starts.";
  }
  if (chosen === q.correct) {
    return q.keyConcept
      ? `You applied ${q.keyConcept} correctly.`
      : "Your reasoning matched the rule being tested.";
  }
  const tag = q.tags[String(chosen)];
  return tag
    ? `Your pick points to this misconception: ${tag}.`
    : "Your pick does not satisfy the rule this question tests.";
}

function stepsFor(q: Question): string[] {
  const lines = solutionFor(q)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^step\s*\d+\s*[:.)-]\s*/i, "").trim());
  return lines.length > 0 ? lines : [solutionFor(q)];
}

/** One compact row: badge, status, truncated title, answer tag, action. */
function QuestionRow({
  question,
  index,
  chosen,
  onOpen,
}: {
  question: Question;
  index: number;
  chosen: number | undefined;
  onOpen: () => void;
}) {
  const status = statusOf(question, chosen);
  const chosenIndex =
    typeof chosen === "number" && chosen >= 0 ? chosen : null;
  const pick =
    chosenIndex !== null
      ? `${LETTERS[chosenIndex]} · ${question.options[chosenIndex]}`
      : "Skipped";
  const needsWork = status !== "correct";

  return (
    <article className="flex max-h-[60px] items-center gap-2 rounded-xl bg-white px-2 py-0.5 ring-1 ring-black/5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-[10px] font-extrabold text-slate-700">
        Q{index + 1}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ring-1 ${statusBadgeClass(
              status
            )}`}
          >
            {STATUS_ICON[status]} {STATUS_LABEL[status]}
          </span>
          <p className="truncate text-[12px] font-bold leading-tight text-ink">
            {question.question}
          </p>
        </div>
        <p className="mt-0.5 truncate text-[10px] leading-tight text-slate-500">
          <span
            className={
              status === "wrong"
                ? "font-semibold text-rose-600"
                : status === "correct"
                ? "font-semibold text-mint-700"
                : "font-semibold text-slate-500"
            }
          >
            Your pick: {pick}
          </span>
          <span className="mx-1 text-slate-300">vs</span>
          <span className="font-semibold text-mint-700">
            Ans: {LETTERS[question.correct]}
          </span>
        </p>
      </div>

      <button
        onClick={onOpen}
        className={`min-h-[36px] shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
          needsWork
            ? "bg-brand-600 text-white hover:bg-brand-700"
            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200"
        }`}
      >
        See Solution →
      </button>
    </article>
  );
}

/** Focused full-screen view for exactly one question. */
function SolutionView({
  question,
  index,
  chosen,
  position,
  total,
  isLast,
  onClose,
  onPrev,
  onNext,
  onStartProof,
}: {
  question: Question;
  index: number;
  chosen: number | undefined;
  position: number;
  total: number;
  isLast: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onStartProof: () => void;
}) {
  const status = statusOf(question, chosen);
  const chosenIndex =
    typeof chosen === "number" && chosen >= 0 ? chosen : null;
  const steps = stepsFor(question);
  const rule =
    question.examTip ||
    (question.keyConcept
      ? `For this question type, start from ${question.keyConcept} and check the final answer against the rule.`
      : "Always re-read the question, apply the exact rule, and check the answer against the given values.");

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Solution for question ${index + 1}`}
      className="fixed inset-0 z-[70] flex flex-col bg-slate-50"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5">
        <button
          onClick={onClose}
          className="flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          ← Back to All 5 Questions
        </button>
        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
          {position + 1} / {total}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        <div className="mx-auto w-full max-w-xl space-y-2.5">
          <section className="rounded-2xl bg-white p-3.5 ring-1 ring-black/5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-[11px] font-extrabold text-brand-700">
                Q{index + 1}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${statusBadgeClass(
                  status
                )}`}
              >
                {STATUS_ICON[status]} {STATUS_LABEL[status]}
              </span>
            </div>
            <p className="mt-2 text-sm font-bold leading-snug text-ink">
              {question.question}
            </p>

            <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
              <div
                className={`rounded-xl px-3 py-2 text-[11px] ring-1 ${
                  status === "correct"
                    ? "bg-mint-500/10 text-mint-700 ring-mint-500/30"
                    : status === "wrong"
                    ? "bg-rose-50 text-rose-700 ring-rose-200"
                    : "bg-slate-50 text-slate-600 ring-slate-200"
                }`}
              >
                <p className="text-[9px] font-bold uppercase tracking-wide opacity-70">
                  Your answer
                </p>
                <p className="mt-0.5 font-semibold">
                  {chosenIndex !== null
                    ? `${LETTERS[chosenIndex]} · ${question.options[chosenIndex]}`
                    : "Skipped — not attempted"}
                </p>
              </div>
              <div className="rounded-xl bg-mint-500/10 px-3 py-2 text-[11px] text-mint-700 ring-1 ring-mint-500/30">
                <p className="text-[9px] font-bold uppercase tracking-wide opacity-70">
                  Correct answer
                </p>
                <p className="mt-0.5 font-semibold">
                  {LETTERS[question.correct]} · {question.options[question.correct]}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white p-3.5 ring-1 ring-black/5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              {status === "correct" ? "Why it worked" : "Why it went wrong"}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-slate-700">
              {whyFor(question, chosen)}
            </p>
          </section>

          <section className="rounded-2xl bg-white p-3.5 ring-1 ring-black/5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              Step-by-step solution
            </p>
            <ol className="mt-2 space-y-2">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">
                    {i + 1}
                  </span>
                  <span className="min-w-0 text-[12px] leading-relaxed text-slate-700">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200">
            <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">
              Exam rule / shortcut
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-amber-900">
              {rule}
            </p>
          </section>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-white px-3 pb-[calc(0.6rem_+_env(safe-area-inset-bottom))] pt-2.5">
        <div className="mx-auto flex w-full max-w-xl items-center gap-2">
          <button
            onClick={onPrev}
            disabled={position <= 0}
            className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
          >
            ← Previous Question
          </button>
          {isLast ? (
            <button
              onClick={onStartProof}
              className="min-h-[42px] flex-1 rounded-xl bg-brand-600 px-2 py-2 text-[11px] font-bold text-white transition hover:bg-brand-700"
            >
              Start Proof Test →
            </button>
          ) : (
            <button
              onClick={onNext}
              className="min-h-[42px] flex-1 rounded-xl bg-brand-600 px-2 py-2 text-[11px] font-bold text-white transition hover:bg-brand-700"
            >
              Next Question →
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // The review screen animates with a transform, which would trap a fixed
  // overlay inside it; portal to <body> so the solution really is full-screen.
  if (typeof document === "undefined") return overlay;
  return createPortal(overlay, document.body);
}

// ---------------------------------------------------------------------------
// Optional interactive tutor check (kept from the original tutor step)
// ---------------------------------------------------------------------------

function TutorCheck({
  config,
  weakest,
  isStretch,
  tutor,
  attempt,
  judge,
  loading,
  error,
  onSubmitReply,
  onRetryExplanation,
  onRetryTutor,
  onSkipToProof,
}: {
  config: StudyConfig;
  weakest: string;
  isStretch: boolean;
  tutor: TutorTurn | null;
  attempt: number;
  judge: JudgeResult | null;
  loading: boolean;
  error: string | null;
  onSubmitReply: (text: string) => void;
  onRetryExplanation: () => void;
  onRetryTutor: () => void;
  onSkipToProof: () => void;
}) {
  const [text, setText] = useState("");

  useEffect(() => {
    setText("");
  }, [tutor?.checkQuestion]);

  const understood = judge?.understood === true;
  const canRetry = !understood && attempt < 3;

  return (
    <section className="card border-brand-100 bg-brand-50/30 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-sm ring-1 ring-brand-100">
          🧑‍🏫
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">
            Optional: check your understanding
          </p>
          <p className="text-xs text-slate-500">
            {isStretch ? "Stretch idea" : "Your weakest idea"}: {weakest}
          </p>
        </div>
      </div>

      {error && !tutor && (
        <div className="mt-3">
          <ErrorBox message={error} onRetry={onRetryTutor} />
          <SkipToProof onSkip={onSkipToProof} />
        </div>
      )}

      {!tutor && !error && (
        <div className="mt-4">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="text-brand-600" />
            {loading
              ? "Preparing a quick check question…"
              : "Getting your tutor ready…"}
          </div>
          <SkipToProof onSkip={onSkipToProof} disabled={loading} />
        </div>
      )}

      {tutor && (
        <>
          <details className="group mt-3 rounded-2xl bg-white p-3.5 ring-1 ring-black/5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-slate-600">
              <span>See the tutor&apos;s mini-lesson</span>
              <span className="text-slate-400 transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {tutor.explanation}
            </p>
          </details>

          <div className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-brand-100">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
              Check your understanding
            </p>
            <p className="mt-1.5 text-base font-semibold leading-snug text-ink">
              {tutor.checkQuestion}
            </p>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder={`Type your answer in ${config.language}…`}
              className="mt-3 w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />

            {!judge && (
              <button
                onClick={() => onSubmitReply(text.trim())}
                disabled={text.trim().length < 2 || loading}
                className="btn-primary mt-3 w-full"
              >
                {loading ? (
                  <>
                    <Spinner /> Checking…
                  </>
                ) : (
                  "Check my answer"
                )}
              </button>
            )}

            {judge && (
              <div
                className={`mt-3 rounded-2xl px-4 py-3 text-sm ${
                  understood
                    ? "bg-mint-500/10 text-mint-700 ring-1 ring-mint-500/30"
                    : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                }`}
              >
                <p className="font-bold">
                  {understood ? "✅ You've got it!" : "🌱 Not quite yet"}
                </p>
                {judge.reason && <p className="mt-1">{judge.reason}</p>}
              </div>
            )}
          </div>

          {judge && understood && (
            <button onClick={onSkipToProof} className="btn-mint mt-3 w-full">
              Continue to the proof →
            </button>
          )}

          {judge && !understood && canRetry && (
            <button
              onClick={() => {
                setText("");
                onRetryExplanation();
              }}
              disabled={loading}
              className="btn-primary mt-3 w-full"
            >
              {loading ? (
                <>
                  <Spinner /> Thinking of another way…
                </>
              ) : (
                "Explain it a different way"
              )}
            </button>
          )}

          {judge && !understood && !canRetry && (
            <p className="mt-3 text-center text-xs text-slate-500">
              That&apos;s 3 tries — move on and see what sticks.
            </p>
          )}

          <SkipToProof onSkip={onSkipToProof} disabled={loading} />
        </>
      )}
    </section>
  );
}

/**
 * Low-emphasis escape hatch: half the width of the primary action, neutral
 * colours, so the tutor check stays the obvious choice.
 */
function SkipToProof({
  onSkip,
  disabled,
}: {
  onSkip: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onSkip}
      disabled={disabled}
      className="mt-2 min-h-[44px] w-1/2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 disabled:opacity-60 sm:min-h-0 sm:py-2"
    >
      Skip to proof →
    </button>
  );
}
