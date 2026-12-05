"use client";

import type { Confidence, ConfidenceEntry } from "@/lib/types";

/** Two compact pills shown after an option is selected. Tapping one submits. */
export function ConfidencePills({
  onPick,
  disabled,
}: {
  onPick: (confidence: Confidence) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:inline">
        How sure?
      </span>
      <button
        type="button"
        onClick={() => onPick("sure")}
        disabled={disabled}
        aria-label="I am sure about this answer"
        className="min-h-[34px] rounded-full bg-mint-500/10 px-3 py-1 text-[11px] font-bold text-mint-600 ring-1 ring-mint-500/30 transition hover:bg-mint-500/20 disabled:opacity-60"
      >
        ✓ Sure
      </button>
      <button
        type="button"
        onClick={() => onPick("guess")}
        disabled={disabled}
        aria-label="I guessed this answer"
        className="min-h-[34px] rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100 disabled:opacity-60"
      >
        🤔 Guess
      </button>
    </div>
  );
}

type QuadrantKey = "mastered" | "lucky" | "gap" | "hidden";

const QUADRANTS: Record<
  QuadrantKey,
  { label: string; hint: string; className: string; bar: string }
> = {
  mastered: {
    label: "Mastered",
    hint: "Sure + right",
    className: "bg-mint-500/10 text-mint-600 ring-mint-500/30",
    bar: "bg-mint-500",
  },
  lucky: {
    label: "Lucky",
    hint: "Guess + right",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
    bar: "bg-amber-400",
  },
  gap: {
    label: "Knowledge Gap",
    hint: "Guess + wrong",
    className: "bg-blue-50 text-blue-700 ring-blue-200",
    bar: "bg-blue-400",
  },
  hidden: {
    label: "Hidden Misconception",
    hint: "Sure + wrong",
    className: "bg-rose-50 text-rose-700 ring-rose-200",
    bar: "bg-rose-500",
  },
};

/**
 * 2x2 calibration grid. Counts come from the confidence records, so a skipped
 * question (recorded as "sure") still lands in a quadrant instead of vanishing.
 */
export function OverconfidenceMap({
  entries,
  total,
  onReviewHidden,
}: {
  entries: ConfidenceEntry[];
  total?: number;
  onReviewHidden?: () => void;
}) {
  const counts: Record<QuadrantKey, number> = {
    mastered: 0,
    lucky: 0,
    gap: 0,
    hidden: 0,
  };

  for (const entry of entries) {
    if (entry.isCorrect) {
      counts[entry.confidence === "sure" ? "mastered" : "lucky"] += 1;
    } else {
      counts[entry.confidence === "guess" ? "gap" : "hidden"] += 1;
    }
  }

  const denominator = total ?? entries.length;
  const order: QuadrantKey[] = ["mastered", "lucky", "gap", "hidden"];

  return (
    <section className="rounded-2xl bg-white p-2.5 ring-1 ring-black/5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Overconfidence Map
        </p>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">
          n = {denominator}
        </span>
      </div>

      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        {order.map((key) => {
          const meta = QUADRANTS[key];
          const count = counts[key];
          const pct =
            denominator > 0 ? Math.round((count / denominator) * 100) : 0;
          return (
            <div
              key={key}
              className={`rounded-xl px-2.5 py-1.5 ring-1 ${meta.className}`}
            >
              <div className="flex items-baseline gap-1.5">
                <p className="text-lg font-extrabold leading-none">{count}</p>
                <p className="text-[10px] font-bold opacity-70">{pct}%</p>
              </div>
              <p className="mt-1 text-[10px] font-bold leading-tight">
                {meta.label}
              </p>
              <p className="text-[9px] leading-tight opacity-70">{meta.hint}</p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/60">
                <div
                  className={`h-full rounded-full ${meta.bar}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {counts.hidden > 0 && onReviewHidden ? (
        <button
          type="button"
          onClick={onReviewHidden}
          className="mt-2 w-full rounded-xl bg-rose-600 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-rose-700"
        >
          Review Hidden Misconceptions ({counts.hidden}) →
        </button>
      ) : (
        <p className="mt-2 text-center text-[10px] font-medium text-slate-400">
          {counts.hidden === 0
            ? "No hidden misconceptions — your calibration is strong."
            : "Finish the proof test to review hidden misconceptions."}
        </p>
      )}
    </section>
  );
}
