"use client";

import type { Question, StudyConfig } from "@/lib/types";
import { configSubtitle, configTitle } from "@/lib/types";
import { ErrorBox, LoadingCard } from "./ui";

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  config: StudyConfig;
  questions: Question[];
  index: number;
  beforeScore: number | null;
  loading: boolean;
  error: string | null;
  onAnswer: (choice: number) => void;
  onSkip: () => void;
  onReview: () => void;
  onRetry: () => void;
};

export function DiagnosticScreen({
  config,
  questions,
  index,
  beforeScore,
  loading,
  error,
  onAnswer,
  onSkip,
  onReview,
  onRetry,
}: Props) {
  if (loading && questions.length === 0) {
    return (
      <LoadingCard
        label={`Building 5 diagnostic questions on ${configTitle(config)}…`}
      />
    );
  }

  if (error && questions.length === 0) {
    return <ErrorBox message={error} onRetry={onRetry} />;
  }

  if (questions.length === 0) {
    return <ErrorBox message="No questions loaded." onRetry={onRetry} />;
  }

  // Reached only when the learner navigates back from the review screen.
  // The full breakdown lives in step 4; this is a clean doorway back to it.
  if (beforeScore !== null) {
    return (
      <div className="animate-pop space-y-4">
        <div className="card p-6 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Diagnostic complete
          </p>
          <p className="mt-2 text-6xl font-extrabold text-ink">
            {beforeScore}
            <span className="text-2xl text-slate-400">/{questions.length}</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">{configTitle(config)}</p>
          <p className="text-xs text-slate-400">{configSubtitle(config)}</p>
          <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
            Your answers are saved. Step 4 breaks down every question — what
            happened, why, and how to solve that type.
          </p>
        </div>

        <button onClick={onReview} className="btn-primary w-full">
          See the question-by-question review →
        </button>
      </div>
    );
  }

  const q = questions[index];
  const progress = ((index + 1) / questions.length) * 100;

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>Diagnose · {configTitle(config)}</span>
        <span>
          {index + 1} of {questions.length}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-black/5">
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div key={q.id} className="card animate-pop p-5 sm:p-6">
        <p className="text-lg font-bold leading-snug text-ink">{q.question}</p>
        <div className="mt-4 grid gap-2.5">
          {q.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => onAnswer(i)}
              className="option"
              disabled={loading}
            >
              <span className="option-letter">{LETTERS[i]}</span>
              <span className="flex-1">{opt}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex justify-end">
          <button
            onClick={onSkip}
            disabled={loading}
            className="min-h-[44px] rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-200 disabled:opacity-60 sm:min-h-0 sm:px-3.5 sm:py-1.5 sm:text-xs"
          >
            Skip this question →
          </button>
        </div>
      </div>
      <p className="text-center text-xs text-slate-400">
        No feedback yet — this is your honest starting point.
      </p>
    </div>
  );
}
