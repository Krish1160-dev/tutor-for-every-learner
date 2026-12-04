"use client";

import type { ReactNode } from "react";
import { AuthButton } from "./AuthButton";
import { BackButton } from "./BackButton";

const STEPS = [
  { short: "Start", long: "Start" },
  { short: "Learn", long: "Learn & Explain" },
  { short: "Diagnose", long: "Diagnose" },
  { short: "Review", long: "Question Review & Tutor" },
  { short: "Proof", long: "Proof" },
];

export function Shell({
  step,
  onReset,
  onBack,
  dense = false,
  children,
}: {
  step: number;
  onReset?: () => void;
  onBack?: () => void;
  /** Tighten the chrome for screens that must fit without scrolling. */
  dense?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 sm:px-6 sm:pb-10 ${
        dense ? "pb-4 pt-3" : "pb-28 pt-5"
      }`}
    >
      {onBack && (
        <div className="mb-3 flex">
          <BackButton onBack={onBack} />
        </div>
      )}

      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-600 text-lg text-white shadow-soft">
            🎓
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight text-ink">
              A Tutor for Every Learner
            </p>
            <p className="text-xs text-slate-500">
              Learn it · Diagnose it · Prove it
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AuthButton />
          {onReset && (
            <button
              onClick={onReset}
              className="min-h-[44px] rounded-full px-3.5 py-2 text-xs font-medium text-slate-500 ring-1 ring-black/5 transition hover:bg-white sm:min-h-0 sm:px-3 sm:py-1.5"
            >
              Start over
            </button>
          )}
        </div>
      </header>

      <nav
        className={`flex items-center gap-1.5 ${dense ? "mt-3" : "mt-5"}`}
        aria-label="Progress"
      >
        {STEPS.map((meta, i) => {
          const n = i + 1;
          const active = n === step;
          const done = n < step;
          return (
            <div key={meta.short} className="flex flex-1 items-center gap-1.5">
              <div
                aria-current={active ? "step" : undefined}
                aria-label={`Step ${n}: ${meta.long}${
                  done ? " (done)" : active ? " (current)" : ""
                }`}
                title={meta.long}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  active
                    ? "bg-brand-600 text-white"
                    : done
                    ? "bg-mint-500/15 text-mint-600"
                    : "bg-white text-slate-400 ring-1 ring-black/5"
                }`}
              >
                <span
                  className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${
                    active
                      ? "bg-white/20"
                      : done
                      ? "bg-mint-500 text-white"
                      : "bg-slate-100"
                  }`}
                >
                  {done ? "✓" : n}
                </span>
                <span className="hidden md:inline">{meta.long}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`h-px flex-1 ${done ? "bg-mint-400" : "bg-slate-200"}`}
                />
              )}
            </div>
          );
        })}
      </nav>

      <main className={`flex-1 ${dense ? "mt-3" : "mt-6"}`}>{children}</main>

      {!dense && (
        <footer className="mt-8 text-center text-[11px] text-slate-400">
          Built for the C3 hackathon · No streaks, no badges — just proof of
          learning.
        </footer>
      )}
    </div>
  );
}
