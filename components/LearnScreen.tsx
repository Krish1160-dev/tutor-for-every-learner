"use client";

import type { Lesson, StudyConfig } from "@/lib/types";
import { configSubtitle, configTitle } from "@/lib/types";
import { ErrorBox, LoadingCard, Spinner } from "./ui";

type Props = {
  config: StudyConfig;
  lesson: Lesson | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onStartDiagnostic: () => void;
  onSkip: () => void;
};

export function LearnScreen({
  config,
  lesson,
  loading,
  error,
  onRetry,
  onStartDiagnostic,
  onSkip,
}: Props) {
  return (
    <div className="animate-fade-up space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
          Step 2 · Learn &amp; Explain
        </p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight text-ink">
          {lesson?.title || `Let's learn ${configTitle(config)} first`}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{configSubtitle(config)}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Read the idea, the rules and two worked examples. The diagnostic comes
          after this, so it measures what you understand — not what you happened
          to memorise.
        </p>
      </div>

      {loading && !lesson && (
        <LoadingCard
          label={`Preparing a ${config.language} lesson on ${configTitle(
            config
          )}…`}
        />
      )}

      {error && !lesson && (
        <ErrorBox message={error} onRetry={onRetry} />
      )}

      {lesson && (
        <>
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-sm">
                💡
              </span>
              <h2 className="text-sm font-bold text-ink">
                Core concept &amp; intuition
              </h2>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-700">
              {lesson.intuition}
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-100 text-sm">
                🧠
              </span>
              <h2 className="text-sm font-bold text-ink">
                Key rules, formulas &amp; shortcuts
              </h2>
            </div>
            <ul className="mt-3 space-y-3">
              {lesson.keyPoints.map((point, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber-50 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {point.title}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                      {point.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint-500/15 text-sm">
                ✏️
              </span>
              <h2 className="text-sm font-bold text-ink">
                Two worked examples
              </h2>
            </div>

            <div className="mt-3 space-y-4">
              {lesson.examples.map((example, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-slate-50 p-4 ring-1 ring-black/5"
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Example {i + 1}
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-snug text-ink">
                    {example.question}
                  </p>
                  <ol className="mt-2.5 space-y-1.5">
                    {example.steps.map((step, j) => (
                      <li
                        key={j}
                        className="flex gap-2 text-sm leading-relaxed text-slate-600"
                      >
                        <span className="mt-0.5 text-[11px] font-bold text-brand-500">
                          {j + 1}
                        </span>
                        <span className="min-w-0">{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-3 rounded-xl bg-mint-500/10 px-3 py-2 text-sm font-semibold text-mint-700 ring-1 ring-mint-500/20">
                    Answer: {example.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="rounded-3xl bg-white/95 p-2 shadow-card ring-1 ring-black/5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            onClick={onStartDiagnostic}
            disabled={!lesson || loading}
            className="btn-primary w-full text-sm sm:flex-1"
          >
            {loading ? (
              <>
                <Spinner />{" "}
                {lesson ? "Preparing the diagnostic…" : "Preparing your lesson…"}
              </>
            ) : lesson ? (
              "I Understand — Start Diagnostic →"
            ) : (
              "Lesson unavailable — retry above"
            )}
          </button>
          <button
            onClick={onSkip}
            disabled={loading && Boolean(lesson)}
            className="mx-auto min-h-[44px] rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-60 sm:mx-0 sm:shrink-0"
          >
            Skip to diagnostic →
          </button>
        </div>
      </div>
    </div>
  );
}
