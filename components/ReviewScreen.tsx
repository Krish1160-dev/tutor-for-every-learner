"use client";

import { useEffect, useState } from "react";
import type {
  JudgeResult,
  Question,
  StudyConfig,
  TutorTurn,
} from "@/lib/types";
import { configSubtitle, configTitle } from "@/lib/types";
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

  return (
    <div className="animate-fade-up space-y-4">
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-600 to-brand-800 px-5 py-5 text-white sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">
            Your before score
          </p>
          <div className="mt-1 flex items-end gap-3">
            <p className="text-5xl font-extrabold leading-none">
              {beforeScore}
              <span className="text-xl text-white/50">/{total}</span>
            </p>
            <p className="pb-1 text-sm font-semibold text-white/80">
              {configTitle(config)}
            </p>
          </div>
          <p className="mt-1 text-xs text-white/60">{configSubtitle(config)}</p>

          <div className="mx-auto mt-4 h-2 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full animate-bar rounded-full bg-mint-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="mt-4 grid grid-cols-5 gap-1.5">
            {questions.map((q, i) => {
              const status = statusOf(q, answers[i]);
              return (
                <div
                  key={i}
                  className="rounded-xl bg-white/10 px-1 py-1.5 text-center"
                  aria-label={`Question ${i + 1}: ${statusLabel(status)}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/60">
                    Q{i + 1}
                  </p>
                  <p className="text-base leading-tight">{STATUS_ICON[status]}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-center text-xs text-white/70">
            ✅ correct · ❌ wrong · ⏭️ skipped
          </p>
        </div>

        <div className="px-5 py-4 sm:px-6">
          <p className="text-sm leading-relaxed text-slate-600">
            These are the exact questions you answered. We&apos;ll take them one
            by one: what happened, why, and how to handle the same question type
            next time.
          </p>
        </div>
      </section>

      <div className="pt-1">
        <h2 className="text-lg font-extrabold text-ink">
          Question-by-question breakdown
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Five questions, five honest explanations.
        </p>
      </div>

      {questions.map((q, i) => (
        <QuestionCard key={i} question={q} index={i} chosen={answers[i]} />
      ))}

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
        onSkipToProof={onSkipToProof}
      />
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

function statusLabel(status: Status): string {
  return STATUS_LABEL[status];
}

function statusOf(q: Question, chosen: number | undefined): Status {
  if (typeof chosen !== "number" || chosen < 0) return "skipped";
  return chosen === q.correct ? "correct" : "wrong";
}

function reasonFor(q: Question, chosen: number | undefined): string {
  if (typeof chosen !== "number" || chosen < 0) {
    return q.keyConcept
      ? `You skipped this one. To start it, you needed the idea of ${q.keyConcept}. Use the solution below to see how the first step works.`
      : `You skipped this one. The key idea was: ${q.explanation}`;
  }

  if (chosen === q.correct) {
    return q.explanation
      ? `Your reasoning matched the rule being tested. ${q.explanation}`
      : "Your reasoning matched the rule being tested.";
  }

  const tag = q.tags[String(chosen)];
  if (tag) {
    return `Choosing "${q.options[chosen]}" points to this misconception: ${tag}. ${q.explanation}`;
  }
  return `"${q.options[chosen]}" does not satisfy the rule this question tests. ${q.explanation}`;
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

function QuestionCard({
  question,
  index,
  chosen,
}: {
  question: Question;
  index: number;
  chosen: number | undefined;
}) {
  const status = statusOf(question, chosen);
  const chosenIndex =
    typeof chosen === "number" && chosen >= 0 ? chosen : null;
  const answered = chosenIndex !== null;
  const correctOption = question.options[question.correct];
  const chosenOption =
    chosenIndex !== null ? question.options[chosenIndex] : null;

  return (
    <article className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Question {index + 1}
          </p>
          {question.keyConcept && (
            <p className="mt-0.5 text-[11px] font-medium text-brand-600">
              {question.keyConcept}
            </p>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${statusBadgeClass(
            status
          )}`}
        >
          {STATUS_ICON[status]} {STATUS_LABEL[status]}
        </span>
      </div>

      <p className="mt-2 text-base font-bold leading-snug text-ink">
        {question.question}
      </p>

      <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-sm ring-1 ring-black/5">
        <p
          className={
            status === "correct"
              ? "text-mint-700"
              : status === "wrong"
              ? "text-rose-700"
              : "text-slate-500"
          }
        >
          <span className="font-semibold">Your answer:</span>{" "}
          {chosenIndex !== null
            ? `${LETTERS[chosenIndex]} ${chosenOption} ${STATUS_ICON[status]}`
            : "Skipped — not attempted"}
        </p>
        <p className="text-mint-700">
          <span className="font-semibold">Correct answer:</span>{" "}
          {LETTERS[question.correct]} {correctOption}
        </p>
      </div>

      <div className="mt-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          {status === "correct"
            ? "Why your reasoning worked"
            : status === "skipped"
            ? "What you needed to start"
            : "What went wrong"}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          {reasonFor(question, chosen)}
        </p>
      </div>

      <div className="mt-3 rounded-2xl bg-brand-50/60 p-3.5 ring-1 ring-brand-100">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-700">
          How to solve this type
        </p>
        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {solutionFor(question)}
        </p>
      </div>

      {question.examTip && (
        <div className="mt-2 rounded-2xl bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
            How to handle similar questions
          </p>
          <p className="mt-1">{question.examTip}</p>
        </div>
      )}
    </article>
  );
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
