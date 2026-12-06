"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Confidence, Question, StudyConfig } from "@/lib/types";
import { configTitle } from "@/lib/types";
import { MockTimer } from "./MockTimer";

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  config: StudyConfig;
  questions: Question[];
  deadline: number;
  onSubmit: (answers: number[], confidences: Confidence[]) => void;
};

/**
 * Exam-style timed mock. Unlike the sequential diagnostic, a mock lets the
 * learner move between questions, mark items for review, clear an answer, and
 * submit early. The palette mirrors the NTA Answered / Marked / Skipped view.
 */
export function MockExamScreen({ config, questions, deadline, onSubmit }: Props) {
  const total = questions.length;
  const [answers, setAnswers] = useState<number[]>(() =>
    Array(total).fill(-1)
  );
  const [marked, setMarked] = useState<boolean[]>(() =>
    Array(total).fill(false)
  );
  const [confidence, setConfidence] = useState<Confidence[]>(() =>
    Array(total).fill("sure")
  );
  const [current, setCurrent] = useState(0);
  const submitted = useRef(false);

  useEffect(() => {
    setAnswers(Array(total).fill(-1));
    setMarked(Array(total).fill(false));
    setConfidence(Array(total).fill("sure"));
    setCurrent(0);
    submitted.current = false;
  }, [total]);

  const answeredCount = useMemo(
    () => answers.filter((a) => a >= 0).length,
    [answers]
  );
  const markedCount = useMemo(
    () => marked.filter(Boolean).length,
    [marked]
  );

  const q = questions[current];

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    onSubmit(answers, confidence);
  };

  const choose = (option: number) =>
    setAnswers((prev) => {
      const next = [...prev];
      next[current] = option;
      return next;
    });

  const clear = () =>
    setAnswers((prev) => {
      const next = [...prev];
      next[current] = -1;
      return next;
    });

  const toggleMark = () =>
    setMarked((prev) => {
      const next = [...prev];
      next[current] = !next[current];
      return next;
    });

  const go = (index: number) => {
    if (index < 0 || index >= total) return;
    setCurrent(index);
  };

  if (!q) return null;

  return (
    <div className="animate-fade-up space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
        <span className="min-w-0 truncate">
          Mock · {configTitle(config)}
        </span>
        <span className="shrink-0">
          {current + 1} of {total}
        </span>
      </div>

      <MockTimer
        deadline={deadline}
        total={total}
        answered={answeredCount}
        onExpire={submit}
      />

      <Palette
        answers={answers}
        marked={marked}
        current={current}
        onJump={go}
      />

      <div key={q.id} className="card animate-pop p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <p className="text-lg font-bold leading-snug text-ink">
            {q.question}
          </p>
          {marked[current] && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
              Marked
            </span>
          )}
        </div>
        <div className="mt-4 grid gap-2.5">
          {q.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => choose(i)}
              className={`option ${
                answers[current] === i ? "option-selected" : ""
              }`}
              aria-pressed={answers[current] === i}
            >
              <span className="option-letter">{LETTERS[i]}</span>
              <span className="flex-1">{opt}</span>
            </button>
          ))}
        </div>

        {answers[current] >= 0 && (
          <div className="mt-3 flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              How sure?
            </span>
            <ConfidenceToggle
              value={confidence[current]}
              onChange={(value) =>
                setConfidence((prev) => {
                  const next = [...prev];
                  next[current] = value;
                  return next;
                })
              }
            />
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            onClick={() => go(current - 1)}
            disabled={current === 0}
            className="btn-ghost min-h-[40px] text-xs disabled:opacity-40"
          >
            ← Previous
          </button>
          <button
            onClick={clear}
            disabled={answers[current] < 0}
            className="btn-ghost min-h-[40px] text-xs disabled:opacity-40"
          >
            Clear
          </button>
          <button
            onClick={toggleMark}
            className={`min-h-[40px] rounded-xl px-3 py-2 text-xs font-bold ring-1 transition ${
              marked[current]
                ? "bg-amber-100 text-amber-800 ring-amber-300"
                : "bg-white text-amber-700 ring-amber-200 hover:bg-amber-50"
            }`}
          >
            {marked[current] ? "Unmark" : "Mark for Review"}
          </button>
          {current === total - 1 ? (
            <button
              onClick={submit}
              className="min-h-[40px] rounded-xl bg-mint-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-mint-600"
            >
              Submit test ✓
            </button>
          ) : (
            <button
              onClick={() => go(current + 1)}
              className="min-h-[40px] rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              Save & Next →
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-black/5">
        <p className="text-[11px] font-medium text-slate-500">
          {answeredCount} answered · {total - answeredCount} skipped ·{" "}
          {markedCount} marked
        </p>
        <button
          onClick={submit}
          className="min-h-[36px] shrink-0 rounded-full bg-mint-500 px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-mint-600"
        >
          Submit test
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-400">
        NTA marking: +4 correct · −1 wrong · 0 unattempted. The timer
        auto-submits at 0:00.
      </p>
    </div>
  );
}

function Palette({
  answers,
  marked,
  current,
  onJump,
}: {
  answers: number[];
  marked: boolean[];
  current: number;
  onJump: (index: number) => void;
}) {
  return (
    <div className="rounded-2xl bg-white p-2.5 ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Question palette
        </p>
        <div className="flex flex-wrap items-center gap-2 text-[9px] font-semibold text-slate-500">
          <Legend className="bg-brand-600" label="Answered" />
          <Legend className="bg-amber-400" label="Marked" />
          <Legend className="bg-slate-200" label="Skipped" />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-6 gap-1.5 sm:grid-cols-10">
        {answers.map((answer, i) => {
          const isCurrent = i === current;
          const isAnswered = answer >= 0;
          const isMarked = marked[i];
          const base = isMarked
            ? "bg-amber-400 text-white"
            : isAnswered
            ? "bg-brand-600 text-white"
            : "bg-slate-100 text-slate-500";
          return (
            <button
              key={i}
              onClick={() => onJump(i)}
              aria-label={`Go to question ${i + 1}`}
              className={`grid h-8 place-items-center rounded-lg text-[11px] font-bold transition ${base} ${
                isCurrent ? "ring-2 ring-ink ring-offset-1" : ""
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`h-2 w-2 rounded-sm ${className}`} />
      {label}
    </span>
  );
}

function ConfidenceToggle({
  value,
  onChange,
}: {
  value: Confidence;
  onChange: (value: Confidence) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange("sure")}
        className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-bold ring-1 transition ${
          value === "sure"
            ? "bg-mint-500/15 text-mint-600 ring-mint-500/40"
            : "bg-white text-slate-500 ring-black/5 hover:bg-slate-50"
        }`}
      >
        ✓ Sure
      </button>
      <button
        type="button"
        onClick={() => onChange("guess")}
        className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-bold ring-1 transition ${
          value === "guess"
            ? "bg-amber-100 text-amber-700 ring-amber-300"
            : "bg-white text-slate-500 ring-black/5 hover:bg-slate-50"
        }`}
      >
        🤔 Guess
      </button>
    </div>
  );
}
