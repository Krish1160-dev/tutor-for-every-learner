"use client";

import { useRef, useState } from "react";
import type { ConfidenceEntry, Question, StudyConfig } from "@/lib/types";
import { configSubtitle, configTitle } from "@/lib/types";
import { ntaBreakdown, ntaMarks, ntaMaxMarks } from "@/lib/neet";
import { OverconfidenceMap } from "./Confidence";

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  config: StudyConfig;
  beforeScore: number;
  afterScore: number;
  total: number;
  fixed: string[];
  stillWorking: string[];
  diagnostic: Question[];
  diagAnswers: number[];
  proof: Question[];
  proofAnswers: number[];
  proofConfidence: ConfidenceEntry[];
  onRestart: () => void;
  onReplay: () => void;
};

export function ResultsScreen({
  config,
  beforeScore,
  afterScore,
  total,
  fixed,
  stillWorking,
  diagnostic,
  diagAnswers,
  proof,
  proofAnswers,
  proofConfidence,
  onRestart,
  onReplay,
}: Props) {
  const nta =
    config.neet?.mode === "mock" || config.jee?.mode === "mock";
  const beforeMarks = nta ? ntaMarks(diagAnswers, diagnostic) : beforeScore;
  const afterMarks = nta ? ntaMarks(proofAnswers, proof) : afterScore;
  const beforeMax = nta ? ntaMaxMarks(diagnostic.length) : total;
  const afterMax = nta ? ntaMaxMarks(proof.length) : total;
  const mockBreakdown = nta ? ntaBreakdown(diagAnswers, diagnostic) : null;
  const scoredDelta = afterMarks - beforeMarks;
  const improved = scoredDelta > 0;
  const same = scoredDelta === 0;
  const scoreUnit = nta ? "marks" : "correct";
  const hasSolutions =
    proof.some((q) => q.solution) || diagnostic.some((q) => q.solution);

  const proofReviewRef = useRef<HTMLDetailsElement>(null);
  const [hiddenOnly, setHiddenOnly] = useState(false);

  const confidenceByQuestion = new Map(
    proofConfidence.map((entry) => [entry.questionId, entry])
  );
  const calibration: ConfidenceEntry[] = proof.map((q, i) => {
    const recorded = confidenceByQuestion.get(q.id) ?? proofConfidence[i];
    return (
      recorded ?? {
        questionId: q.id,
        isCorrect: proofAnswers[i] === q.correct,
        confidence: "sure",
      }
    );
  });
  const hiddenIndexes = calibration
    .map((entry, i) =>
      entry.confidence === "sure" && !entry.isCorrect ? i : -1
    )
    .filter((i) => i >= 0);

  const reviewHidden = () => {
    setHiddenOnly(true);
    const el = proofReviewRef.current;
    if (el) el.open = true;
    requestAnimationFrame(() => {
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const checklist = diagnostic.map((q, i) => {
    const concept =
      q.keyConcept ||
      Object.values(q.tags)[0] ||
      `The idea behind question ${i + 1}`;
    const diag = diagAnswers[i];
    const retest = proof[i] ? proofAnswers[i] : undefined;

    if (typeof diag !== "number" || diag < 0) {
      return {
        concept,
        icon: "⏭️",
        label: "Not tested",
        className: "bg-slate-100 text-slate-600 ring-slate-200",
      };
    }
    if (diag === q.correct) {
      const answeredRetest =
        proof[i] && typeof retest === "number" && retest >= 0;
      if (answeredRetest && retest !== proof[i].correct) {
        return {
          concept,
          icon: "⚠️",
          label: "Recheck",
          className: "bg-amber-50 text-amber-800 ring-amber-200",
        };
      }
      return {
        concept,
        icon: "✅",
        label: "Already secure",
        className: "bg-mint-500/15 text-mint-700 ring-mint-500/30",
      };
    }
    if (proof[i] && (typeof retest !== "number" || retest < 0)) {
      return {
        concept,
        icon: "⏭️",
        label: "Not retested",
        className: "bg-slate-100 text-slate-600 ring-slate-200",
      };
    }
    if (proof[i] && retest === proof[i].correct) {
      return {
        concept,
        icon: "✅",
        label: "Mastered",
        className: "bg-mint-500/15 text-mint-700 ring-mint-500/30",
      };
    }
    return {
      concept,
      icon: "⏳",
      label: "Still working",
      className: "bg-amber-50 text-amber-800 ring-amber-200",
    };
  });

  return (
    <div className="animate-fade-up space-y-4">
      {proof.length > 0 && (
        <OverconfidenceMap
          entries={calibration}
          total={proof.length}
          onReviewHidden={reviewHidden}
        />
      )}

      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">
            Proof of learning
          </p>
          <h2 className="mt-1 text-2xl font-extrabold">
            {configTitle(config)}
          </h2>
          <p className="text-sm text-white/70">{configSubtitle(config)}</p>

          <div className="mt-5 flex items-end justify-center gap-5">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
                Before
              </p>
              <p className="text-5xl font-extrabold">
                {beforeMarks}
                <span className="text-xl text-white/50">/{beforeMax}</span>
              </p>
            </div>
            <div className="pb-3 text-2xl text-white/50">→</div>
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
                After
              </p>
              <p className="text-5xl font-extrabold text-mint-300">
                {afterMarks}
                <span className="text-xl text-white/50">/{afterMax}</span>
              </p>
            </div>
          </div>

          <p className="mt-4 text-center text-sm font-semibold">
            {improved
              ? `+${scoredDelta} ${scoreUnit} — real improvement.`
              : same
              ? "No change this time — that's honest data."
              : `${Math.abs(
                  scoredDelta
                )} fewer ${scoreUnit} this time — honest data. Review the breakdown and run it again.`}
          </p>
          {nta && (
            <p className="mt-1 text-center text-[10px] font-semibold text-white/60">
              NTA marking · +4 correct · −1 wrong · 0 unattempted
            </p>
          )}
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {nta && mockBreakdown && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Mock score card
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <ScoreStat
                  value={mockBreakdown.correct}
                  label="Correct"
                  className="bg-mint-500/10 text-mint-700 ring-mint-500/30"
                />
                <ScoreStat
                  value={mockBreakdown.wrong}
                  label="Wrong"
                  className="bg-rose-50 text-rose-700 ring-rose-200"
                />
                <ScoreStat
                  value={mockBreakdown.skipped}
                  label="Skipped"
                  className="bg-slate-100 text-slate-600 ring-slate-200"
                />
              </div>
              <p className="mt-1.5 text-[10px] text-slate-400">
                Timed mock: {beforeMarks}/{beforeMax} marks ·{" "}
                {mockBreakdown.correct * 4 - mockBreakdown.wrong} from +4/−1
                scoring
              </p>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Concepts mastered · Q1–Q{diagnostic.length}
            </p>
            <ul className="mt-2 space-y-1.5">
              {checklist.map((row, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-xl bg-slate-50 px-2.5 py-2 text-sm ring-1 ring-black/5"
                >
                  <span className="mt-0.5 shrink-0 text-xs font-bold text-slate-400">
                    Q{i + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-slate-700">
                    {row.concept}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${row.className}`}
                  >
                    {row.icon} {row.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Gaps you fixed
            </p>
            {fixed.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {fixed.map((f, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-slate-700"
                  >
                    <span className="mt-0.5 text-mint-500">✓</span>{" "}
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">
                No gaps fixed yet. That&apos;s okay — try another explanation or
                topic.
              </p>
            )}
          </div>

          {stillWorking.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Still working on
              </p>
              <ul className="mt-2 space-y-1.5">
                {stillWorking.map((f, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-slate-700"
                  >
                    <span className="mt-0.5 text-amber-500">•</span>{" "}
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
            <strong className="text-slate-700">Why this counts:</strong> the
            retest used different questions on the same concepts. A higher score
            can&apos;t come from memorising the first set — it comes from
            understanding.
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button onClick={onReplay} className="btn-primary">
              Run it again
            </button>
            <button onClick={onRestart} className="btn-ghost">
              {config.neet
                ? "Choose another NEET set"
                : config.jee
                ? "Choose another JEE set"
                : config.pyq
                ? "Choose another paper"
                : "Choose another chapter"}
            </button>
          </div>
        </div>
      </div>

      {proof.length > 0 && (
        <details
          ref={proofReviewRef}
          id="proof-review"
          className="card group p-4 sm:p-5"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-bold text-ink">
                📝 Proof question review
              </span>
              <span className="block text-xs text-slate-500">
                {hiddenOnly
                  ? `${hiddenIndexes.length} hidden misconception${
                      hiddenIndexes.length === 1 ? "" : "s"
                    } highlighted.`
                  : `Your answers, correct answers${
                      hasSolutions ? " and step-by-step solutions" : ""
                    }.`}
              </span>
            </span>
            <span className="text-xs text-slate-400 transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="mt-4 space-y-4">
            {hiddenOnly && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[11px] text-rose-700 ring-1 ring-rose-200">
                <span className="font-semibold">
                  Showing hidden misconceptions only
                </span>
                <button
                  onClick={() => setHiddenOnly(false)}
                  className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
                >
                  Show all proof questions →
                </button>
              </div>
            )}
            {hiddenOnly && hiddenIndexes.length === 0 ? (
              <p className="rounded-xl bg-mint-500/10 px-3 py-3 text-center text-xs font-medium text-mint-600 ring-1 ring-mint-500/30">
                No hidden misconceptions in this run.
              </p>
            ) : (
              <ReviewList
                questions={proof}
                answers={proofAnswers}
                showSolution
                onlyIndexes={hiddenOnly ? hiddenIndexes : undefined}
                confidence={calibration}
              />
            )}
          </div>
        </details>
      )}

      {diagnostic.length > 0 && (
        <details className="card group p-4 sm:p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-bold text-ink">
                🔍 Diagnostic review
              </span>
              <span className="block text-xs text-slate-500">
                See the starting questions and the exact ideas behind them.
              </span>
            </span>
            <span className="text-xs text-slate-400 transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="mt-4 space-y-4">
            <ReviewList
              questions={diagnostic}
              answers={diagAnswers}
              showSolution
            />
          </div>
        </details>
      )}
    </div>
  );
}

function ScoreStat({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  return (
    <div className={`rounded-xl px-2.5 py-2 text-center ring-1 ${className}`}>
      <p className="text-lg font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide opacity-70">
        {label}
      </p>
    </div>
  );
}

function ReviewList({
  questions,
  answers,
  showSolution,
  onlyIndexes,
  confidence,
}: {
  questions: Question[];
  answers: number[];
  showSolution?: boolean;
  onlyIndexes?: number[];
  confidence?: ConfidenceEntry[];
}) {
  return (
    <div className="space-y-3">
      {questions.map((q, i) => {
        if (onlyIndexes && !onlyIndexes.includes(i)) return null;
        const chosen = answers[i];
        const answered = typeof chosen === "number" && chosen >= 0;
        const correct = answered && chosen === q.correct;
        const record = confidence?.[i];
        return (
          <div
            key={i}
            className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-black/5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-sm font-semibold leading-snug text-ink">
                {i + 1}. {q.question}
              </p>
              {record && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ring-1 ${
                    record.confidence === "sure"
                      ? "bg-mint-500/10 text-mint-600 ring-mint-500/30"
                      : "bg-amber-50 text-amber-700 ring-amber-200"
                  }`}
                >
                  {record.confidence === "sure" ? "✓ Sure" : "🤔 Guess"}
                </span>
              )}
            </div>

            <div className="mt-2 space-y-1 text-xs">
              <p
                className={
                  correct
                    ? "text-mint-700"
                    : answered
                    ? "text-rose-700"
                    : "text-slate-500"
                }
              >
                <span className="font-semibold">Your answer:</span>{" "}
                {answered
                  ? `${LETTERS[chosen] ?? ""} ${q.options[chosen] ?? ""}`
                  : "Skipped — not attempted"}
                {answered && (correct ? " ✓" : " ✗")}
              </p>
              {!correct && (
                <p className="text-slate-700">
                  <span className="font-semibold">Correct answer:</span>{" "}
                  {LETTERS[q.correct]} {q.options[q.correct]}
                </p>
              )}
            </div>

            {q.explanation && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-700">Why:</span>{" "}
                {q.explanation}
              </p>
            )}

            {showSolution && q.solution && (
              <div className="mt-2 rounded-xl bg-white p-2.5 text-xs leading-relaxed text-slate-600 ring-1 ring-black/5">
                <p className="mb-1 font-semibold text-slate-700">
                  Step-by-step solution
                </p>
                <p className="whitespace-pre-wrap">{q.solution}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
