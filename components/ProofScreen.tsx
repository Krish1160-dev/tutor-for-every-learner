"use client";

import { useEffect, useState } from "react";
import type { Confidence, Question, StudyConfig } from "@/lib/types";
import { configTitle } from "@/lib/types";
import { ConfidencePills } from "./Confidence";
import { ErrorBox, LoadingCard } from "./ui";

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  config: StudyConfig;
  questions: Question[];
  index: number;
  loading: boolean;
  error: string | null;
  onAnswer: (choice: number, confidence: Confidence) => void;
  onSkip: () => void;
  onRetry: () => void;
};

export function ProofScreen({
  config,
  questions,
  index,
  loading,
  error,
  onAnswer,
  onSkip,
  onRetry,
}: Props) {
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [index, questions[index]?.id]);

  if (loading && questions.length === 0) {
    return (
      <LoadingCard
        label={`Building retest questions on ${configTitle(config)}…`}
      />
    );
  }

  if (error && questions.length === 0) {
    return <ErrorBox message={error} onRetry={onRetry} />;
  }

  if (questions.length === 0) {
    return <ErrorBox message="No retest questions loaded." onRetry={onRetry} />;
  }

  const q = questions[index];
  const progress = ((index + 1) / questions.length) * 100;

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>Proof · {configTitle(config)}</span>
        <span>
          {index + 1} of {questions.length}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-black/5">
        <div
          className="h-full rounded-full bg-mint-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div key={q.id} className="card animate-pop p-5 sm:p-6">
        <p className="text-lg font-bold leading-snug text-ink">{q.question}</p>
        <div className="mt-4 grid gap-2.5">
          {q.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => setSelected(i)}
              className={`option ${selected === i ? "option-selected" : ""}`}
              disabled={loading}
              aria-pressed={selected === i}
            >
              <span className="option-letter">{LETTERS[i]}</span>
              <span className="flex-1">{opt}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {selected !== null ? (
            <ConfidencePills
              onPick={(confidence) => onAnswer(selected, confidence)}
              disabled={loading}
            />
          ) : (
            <span className="text-[11px] text-slate-400">
              Pick an option, then say how sure you are.
            </span>
          )}
          <button
            onClick={onSkip}
            disabled={loading}
            aria-label="Skip this question"
            className="min-h-[36px] rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200 disabled:opacity-60"
          >
            Skip →
          </button>
        </div>
      </div>
      <p className="text-center text-xs text-slate-400">
        New questions, same concepts — so this measures learning, not memory.
      </p>
    </div>
  );
}
