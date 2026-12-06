"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  JEE_MOCK_PRESETS,
  JEE_PATTERN,
  JEE_SUBJECT_META,
  JEE_YEARS,
  jeePaperLabel,
  jeePapersFor,
  type JeeMockPreset,
  type JeePaper,
} from "@/lib/jee";
import { getSeedChapters } from "@/lib/ncert";
import { chapterHref } from "@/lib/slug";
import type { Chapter, Language, StudyConfig, Subject } from "@/lib/types";
import { Spinner } from "./ui";

type Props = {
  language: Language;
  busy?: boolean;
  onStart: (config: StudyConfig) => void;
};

type Tab = "pyq" | "ncert";

const ALL_JEE_SUBJECTS = JEE_SUBJECT_META.map((m) => m.subject);

export function JeeHub({ language, busy, onStart }: Props) {
  const [subject, setSubject] = useState<Subject>("Physics");
  const [year, setYear] = useState<number | "All">("All");
  const [tab, setTab] = useState<Tab>("pyq");

  const papers = useMemo(() => jeePapersFor(subject, year), [subject, year]);
  const chapters = useMemo(
    () => getSeedChapters("JEE Aspirant", subject) ?? [],
    [subject]
  );

  const startPaper = (p: JeePaper) =>
    onStart({
      standard: "JEE Aspirant",
      subject: p.subject,
      language,
      topic: `${p.subject} · ${jeePaperLabel(p)}`,
      jee: {
        mode: "pyq",
        subjects: [p.subject],
        year: p.year,
        session: p.session,
        shift: p.shift,
      },
    });

  const startShuffle = () =>
    onStart({
      standard: "JEE Aspirant",
      subject: "Physics",
      language,
      topic: "JEE Main · Mixed High-Yield",
      jee: { mode: "shuffle", subjects: ALL_JEE_SUBJECTS },
    });

  const startMock = (preset: JeeMockPreset) =>
    onStart({
      standard: "JEE Aspirant",
      subject: "Physics",
      language,
      topic: `JEE Main Mini-Mock · ${preset.questionCount} Qs`,
      jee: {
        mode: "mock",
        subjects: ALL_JEE_SUBJECTS,
        questionCount: preset.questionCount,
        minutes: preset.minutes,
      },
    });

  const startChapter = (chapter: Chapter) =>
    onStart({
      standard: "JEE Aspirant",
      subject,
      language,
      topic: chapter.title,
      chapter: chapter.title,
      chapterNumber: chapter.number,
      jee: { mode: "ncert", subjects: [subject] },
    });

  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 p-3.5 text-white shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">
            NTA JEE Main (Paper 1) pattern
          </p>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold">
            2026
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
          <PatternStat value={`${JEE_PATTERN.questions}`} label="Questions" />
          <PatternStat value={`${JEE_PATTERN.marks}`} label="Marks" />
          <PatternStat value="+4 / −1" label="Marking" />
          <PatternStat value={`${JEE_PATTERN.minutes}`} label="Mins" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {JEE_PATTERN.breakdown.map((row) => (
            <span
              key={row.subject}
              className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-white/80"
            >
              {row.subject === "Maths" ? "Mathematics" : row.subject}{" "}
              {row.questions}
            </span>
          ))}
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-white/70">
            20 MCQ + 5 Numerical each
          </span>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2">
        {JEE_SUBJECT_META.map((meta) => {
          const active = subject === meta.subject;
          return (
            <button
              key={meta.subject}
              onClick={() => setSubject(meta.subject)}
              aria-pressed={active}
              className={`group rounded-2xl p-2.5 text-left ring-1 transition ${
                active
                  ? "bg-brand-600 text-white ring-brand-600 shadow-soft"
                  : "bg-white text-ink ring-black/5 hover:ring-brand-200"
              }`}
            >
              <span className="text-lg">{meta.emoji}</span>
              <p className="mt-0.5 text-sm font-bold leading-tight">
                {meta.subject === "Maths" ? "Mathematics" : meta.subject}
              </p>
              <p
                className={`text-[10px] leading-tight ${
                  active ? "text-white/70" : "text-slate-500"
                }`}
              >
                {meta.questions} Qs · {meta.blurb}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-0.5 rounded-xl bg-white p-0.5 ring-1 ring-black/5">
        <TabButton active={tab === "pyq"} onClick={() => setTab("pyq")}>
          5-Year PYQs (2022–2026)
        </TabButton>
        <TabButton active={tab === "ncert"} onClick={() => setTab("ncert")}>
          NCERT High-Yield Chapters
        </TabButton>
      </div>

      {tab === "pyq" ? (
        <div className="space-y-3">
          <div className="scroll-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <YearPill active={year === "All"} onClick={() => setYear("All")}>
              All
            </YearPill>
            {JEE_YEARS.map((y) => (
              <YearPill key={y} active={year === y} onClick={() => setYear(y)}>
                {y}
              </YearPill>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <button
              onClick={startShuffle}
              disabled={busy}
              className="rounded-2xl bg-brand-600 px-3 py-2.5 text-left text-white ring-1 ring-brand-600 transition hover:bg-brand-700 disabled:opacity-60"
            >
              <span className="text-base">🔀</span>
              <p className="text-xs font-bold leading-tight">Shuffle PYQs</p>
              <p className="text-[10px] leading-tight text-white/70">
                Physics + Chemistry + Maths
              </p>
            </button>
            {JEE_MOCK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => startMock(preset)}
                disabled={busy}
                className="rounded-2xl bg-white px-3 py-2.5 text-left ring-1 ring-brand-200 transition hover:bg-brand-50 disabled:opacity-60"
              >
                <span className="text-base">⏱</span>
                <p className="text-xs font-bold leading-tight text-ink">
                  {preset.label}
                </p>
                <p className="text-[10px] leading-tight text-slate-500">
                  {preset.blurb}
                </p>
              </button>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {papers.map((p) => (
              <div
                key={p.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-black/5 transition hover:ring-brand-200"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {jeePaperLabel(p)}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {p.subject} · {p.questionCount} questions · step-by-step
                    solutions
                  </p>
                </div>
                <button
                  onClick={() => startPaper(p)}
                  disabled={busy}
                  className="min-h-[40px] shrink-0 rounded-full bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60 sm:min-h-0 sm:py-1.5"
                >
                  {busy ? <Spinner className="h-3.5 w-3.5" /> : "Learn →"}
                </button>
              </div>
            ))}
          </div>

          {papers.length === 0 && (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-black/5">
              No JEE paper sets for this filter yet.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-ink">
                NCERT line-by-line · {subject}
              </p>
              <p className="text-[11px] text-slate-500">
                Class 11 + 12 high-yield chapters. Open notes, formula cards, or
                jump straight into the 5-step loop.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-black/5">
              {chapters.length} chapters
            </span>
          </div>

          {chapters.map((chapter) => (
            <div
              key={`${chapter.number}-${chapter.title}`}
              className="flex flex-wrap items-center gap-2 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-black/5 transition hover:ring-brand-200"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-[11px] font-extrabold text-brand-700">
                {String(chapter.number).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold leading-snug text-ink">
                  {chapter.title}
                </p>
                <p className="text-[10px] text-slate-400">
                  NCERT notes · formula sheet · practice
                </p>
              </div>
              <Link
                href={chapterHref({
                  standard: "JEE Aspirant",
                  subject,
                  chapter: chapter.title,
                  chapterNumber: chapter.number,
                  language,
                })}
                className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold text-slate-600 transition hover:bg-slate-200"
              >
                Notes
              </Link>
              <button
                onClick={() => startChapter(chapter)}
                disabled={busy}
                className="shrink-0 rounded-full bg-brand-600 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                Practice →
              </button>
            </div>
          ))}

          {chapters.length === 0 && (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-black/5">
              No chapters loaded for this subject yet.
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">
        JEE questions are modelled on the NTA JEE Main pattern and NCERT scope.
        They are not verbatim past papers. Every set ends with step-by-step
        solutions, a Sure / Guess calibration map and a fresh proof test.
      </p>
    </div>
  );
}

function PatternStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-1 py-1.5">
      <p className="text-sm font-extrabold leading-none">{value}</p>
      <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/60">
        {label}
      </p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[34px] rounded-lg px-1 py-1 text-[11px] font-bold transition ${
        active
          ? "bg-brand-600 text-white"
          : "text-slate-600 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function YearPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`min-h-[40px] shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition sm:min-h-0 sm:px-3.5 sm:py-1.5 ${
        active
          ? "bg-ink text-white"
          : "bg-white text-slate-600 ring-1 ring-black/5 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}
