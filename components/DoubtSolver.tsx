"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { postJSON } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { LANGUAGES, type DoubtSolution, type Language } from "@/lib/types";
import { BackButton } from "./BackButton";
import { MathInline } from "./Math";
import { Spinner } from "./ui";

const DISCLAIMER =
  "AI can make mistakes. Please verify critical steps with your NCERT textbook or teacher.";

async function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

/** Shrink phone photos before upload so the request stays well under limits. */
async function downscale(
  file: File
): Promise<{ dataUrl: string; mimeType: string; bytes: number }> {
  const img = await loadImage(file);
  const maxSide = 1024;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process that image.");

  // Phone cameras often include a transparent or dark background; white paper
  // stock makes handwriting far easier for the vision model to read.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Start at the requested 1024 px / 0.8 JPEG. If the result is still over
  // ~250 KB, step the quality down rather than sending a huge payload.
  let quality = 0.8;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > 330_000 && quality > 0.5) {
    quality = Math.max(0.5, quality - 0.1);
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  const bytes = Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);
  return { dataUrl, mimeType: "image/jpeg", bytes };
}

export function DoubtSolver({ language = "English" }: { language?: Language }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [lang, setLang] = useState<Language>(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [solution, setSolution] = useState<DoubtSolution | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLang(language);
  }, [language]);

  // A sheet over a scrolling page should lock the page and answer Escape.
  useEffect(() => {
    if (!open) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (solution) {
        setSolution(null);
        setError(null);
      } else {
        setOpen(false);
        setError(null);
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, solution]);

  const close = useCallback(() => {
    setOpen(false);
    setError(null);
  }, []);

  const reset = useCallback(() => {
    setPreview(null);
    setNote("");
    setError(null);
    setSolution(null);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const pick = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSolution(null);
    try {
      const { dataUrl } = await downscale(file);
      setPreview(dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that image.");
    }
  }, []);

  const solve = useCallback(async () => {
    if (!preview) {
      setError("Add a photo of the question first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await postJSON<{ solution: DoubtSolution }>("/api/doubt", {
        image: preview,
        mimeType: "image/jpeg",
        note: note.trim(),
        language: lang,
      });
      setSolution(res.solution);
      void saveDoubt(note.trim(), res.solution);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not solve that photo. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }, [preview, note, lang]);

  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
          setError(null);
        }}
        className="bottom-safe fixed right-4 z-40 flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-soft ring-1 ring-white/20 transition hover:bg-brand-700 active:scale-[0.98] sm:bottom-6 sm:right-6"
        aria-label="Ask a doubt with a photo"
      >
        <span aria-hidden className="text-base">
          📷
        </span>
        Ask a doubt
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6">
          <button
            className="absolute inset-0 cursor-default"
            aria-label="Close"
            onClick={close}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Camera doubt solver"
            className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-soft sm:rounded-3xl"
          >
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <BackButton
                  onBack={() => {
                    if (solution) {
                      // Step back to the photo and note without losing them.
                      setSolution(null);
                      setError(null);
                    } else {
                      close();
                    }
                  }}
                  label={solution ? "Back to photo" : "Go to previous page"}
                />
                <button
                  onClick={close}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm text-slate-400 transition hover:bg-slate-100"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2.5">
                <p className="text-sm font-bold text-ink">Camera doubt solver</p>
                <p className="text-xs text-slate-500">
                  Photograph any textbook or exam question.
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(1rem_+_env(safe-area-inset-bottom))] pt-4 sm:pb-4">
              {solution ? (
                <SolutionView solution={solution} />
              ) : (
                <div className="space-y-4">
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => void pick(e.target.files?.[0])}
                    className="hidden"
                  />

                  {preview ? (
                    <div className="relative overflow-hidden rounded-2xl ring-1 ring-black/5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview}
                        alt="Question preview"
                        className="max-h-64 w-full object-contain bg-slate-50"
                      />
                      <button
                        onClick={() => {
                          setPreview(null);
                          setSolution(null);
                          if (inputRef.current) inputRef.current.value = "";
                        }}
                        className="absolute right-2 top-2 rounded-full bg-white/90 px-3 py-2 text-xs font-semibold text-slate-600 ring-1 ring-black/5"
                      >
                        Retake
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => inputRef.current?.click()}
                      className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <span className="text-2xl" aria-hidden>
                        📸
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        Take a photo or upload
                      </span>
                      <span className="text-xs text-slate-500">
                        Crop to the question. Bright light, steady hand.
                      </span>
                    </button>
                  )}

                  <div>
                    <label
                      htmlFor="doubt-note"
                      className="mb-1.5 block text-xs font-semibold text-slate-600"
                    >
                      Add a note (optional)
                    </label>
                    <textarea
                      id="doubt-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      maxLength={400}
                      placeholder="e.g. I don't understand step 2, or solve only part (b)"
                      className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-base outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200 sm:text-sm"
                    />
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-slate-600">
                      Answer language
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {LANGUAGES.map((l) => (
                        <button
                          key={l}
                          onClick={() => setLang(l)}
                          aria-pressed={lang === l}
                          className={`min-h-[38px] rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                            lang === l
                              ? "bg-brand-600 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
                      ⚠️ {error}
                    </p>
                  )}

                  <button
                    onClick={() => void solve()}
                    disabled={busy || !preview}
                    className="btn-primary w-full py-3 text-sm"
                  >
                    {busy ? (
                      <>
                        <Spinner /> Reading your question…
                      </>
                    ) : (
                      "Solve this question →"
                    )}
                  </button>
                </div>
              )}
            </div>

            {solution && (
              <div className="border-t border-slate-100 px-5 pb-safe pt-3">
                <button
                  onClick={reset}
                  className="min-h-[44px] w-full rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                >
                  Solve another question
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function SolutionView({ solution }: { solution: DoubtSolution }) {
  return (
    <div className="space-y-4">
      <Section title="1. Subject & Question Read" tone="slate">
        {solution.subject && (
          <p className="mb-2 inline-flex rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold text-brand-700">
            {solution.subject}
          </p>
        )}
        {solution.question && (
          <p className="mb-2 rounded-xl bg-white/70 px-3 py-2 text-sm font-medium leading-relaxed text-ink ring-1 ring-black/5">
            <RichText text={solution.question} />
          </p>
        )}
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Given / assumptions
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
          <RichText text={solution.given} />
        </p>
      </Section>

      <Section title="2. Concept / Formula / Rule Used" tone="brand">
        <p className="text-sm leading-relaxed text-slate-700">
          <RichText text={solution.concept} />
        </p>
      </Section>

      <Section title="3. Step-by-Step Solution" tone="slate">
        <ol className="space-y-2">
          {solution.steps.map((step, i) => (
            <li
              key={i}
              className="flex gap-2.5 text-sm leading-relaxed text-slate-700"
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700">
                {i + 1}
              </span>
              <span className="min-w-0">
                <RichText text={step} />
              </span>
            </li>
          ))}
        </ol>
        {solution.verification && (
          <div className="mt-2.5 rounded-xl bg-white/70 px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-black/5">
            <span className="font-bold text-slate-700">Check: </span>
            <RichText text={solution.verification} />
          </div>
        )}
      </Section>

      <Section title="4. Final Answer" tone="mint">
        <p className="text-sm font-semibold leading-relaxed text-mint-600">
          <RichText text={solution.finalAnswer} />
        </p>
      </Section>

      <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700 ring-1 ring-amber-200">
        {DISCLAIMER}
      </p>
    </div>
  );
}

/**
 * Renders model prose with inline LaTeX. The vision prompt writes maths as
 * $...$ so JSON escaping cannot silently corrupt \log, \theta or \frac.
 */
function RichText({ text }: { text: string }) {
  if (!text) return null;

  const parts = text.split(
    /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g
  );

  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, i) => {
        if (!part) return null;
        if (part.startsWith("$$") && part.endsWith("$$")) {
          return <MathInline key={i} latex={part.slice(2, -2).trim()} />;
        }
        if (part.startsWith("$") && part.endsWith("$")) {
          return <MathInline key={i} latex={part.slice(1, -1).trim()} />;
        }
        if (part.startsWith("\\[") && part.endsWith("\\]")) {
          return <MathInline key={i} latex={part.slice(2, -2).trim()} />;
        }
        if (part.startsWith("\\(") && part.endsWith("\\)")) {
          return <MathInline key={i} latex={part.slice(2, -2).trim()} />;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

function Section({
  title,
  tone,
  children,
}: {
  title: string;
  tone: "slate" | "brand" | "mint";
  children: ReactNode;
}) {
  const ring =
    tone === "brand"
      ? "ring-brand-100 bg-brand-50/50"
      : tone === "mint"
      ? "ring-mint-500/30 bg-mint-500/5"
      : "ring-slate-100 bg-slate-50/70";

  return (
    <section className={`rounded-2xl px-3.5 py-3 ring-1 ${ring}`}>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      {children}
    </section>
  );
}

/** Fire-and-forget save for signed-in students; RLS keeps rows private. */
async function saveDoubt(note: string, solution: DoubtSolution) {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return;
    await supabase.from("doubts").insert({
      user_id: user.id,
      note: note || null,
      answer: solution,
    });
  } catch {
    // Saving is a bonus; never block the answer.
  }
}
