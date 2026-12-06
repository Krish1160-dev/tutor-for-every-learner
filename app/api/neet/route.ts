import { NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import { neetPrompt, type PromptPair } from "@/lib/prompts";
import { sanitizeQuestions } from "@/lib/validate";
import { InputError, errorResponse } from "@/lib/context";
import {
  NEET_SUBJECTS,
  isLanguage,
  isSubject,
  type Language,
  type Question,
  type Subject,
} from "@/lib/types";

export const maxDuration = 60;

type Mode = "pyq" | "ncert" | "shuffle" | "mock";
type Generation = PromptPair & { maxTokens?: number; temperature?: number };

const MODES: Mode[] = ["pyq", "ncert", "shuffle", "mock"];
const NEET_YEARS = [2026, 2025, 2024, 2023, 2022];

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const mode = String(body?.mode ?? "") as Mode;
    const language = body?.language;

    if (!MODES.includes(mode)) {
      throw new InputError("Choose a NEET mode first.");
    }
    if (!isLanguage(language)) {
      throw new InputError("Choose a language first.");
    }

    const rawSubjects: unknown[] = Array.isArray(body?.subjects)
      ? body.subjects
      : [];
    const subjects = rawSubjects
      .filter(isSubject)
      .filter((s): s is Subject => NEET_SUBJECTS.includes(s));

    const chapter = String(body?.chapter ?? "").trim();
    const topic = String(body?.topic ?? "").trim();
    const chapterNumber =
      typeof body?.chapterNumber === "number" ? body.chapterNumber : undefined;

    if (mode === "ncert") {
      if (subjects.length === 0) throw new InputError("Choose a subject first.");
      if (!chapter && !topic) throw new InputError("Choose a chapter first.");
    } else if (mode === "pyq") {
      if (subjects.length === 0) throw new InputError("Choose a subject first.");
    }

    const year = Number(body?.year);
    const safeYear = NEET_YEARS.includes(year) ? year : NEET_YEARS[1];
    const activeSubjects =
      subjects.length > 0 ? subjects : [...NEET_SUBJECTS];

    let questions: Question[];

    if (mode === "mock") {
      const total = clamp(Number(body?.questionCount) || 15, 5, 30);
      const plan = distribute(activeSubjects, total);
      const batches = await Promise.all(
        plan.map(({ subject, count }) =>
          generateBatch({
            mode,
            subjects: [subject],
            year: safeYear,
            count,
            language,
            chapter,
            chapterNumber,
            topic,
          })
        )
      );
      questions = batches.flat();
    } else {
      questions = await generateBatch({
        mode,
        subjects: activeSubjects,
        year: safeYear,
        count: 5,
        language,
        chapter,
        chapterNumber,
        topic,
      });
    }

    if (questions.length === 0) {
      throw new Error("The NEET generator returned no usable questions");
    }

    return NextResponse.json({
      questions: questions.map((q, i) => ({ ...q, id: i + 1 })),
    });
  } catch (err) {
    console.error("[api/neet]", err);
    const { message, status } = errorResponse(
      err,
      "Could not load this NEET set right now. Please tap retry."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Split a mock evenly across subjects, e.g. 15 → 4/4/4/3. */
function distribute(
  subjects: Subject[],
  total: number
): { subject: Subject; count: number }[] {
  const base = Math.floor(total / subjects.length);
  const remainder = total % subjects.length;
  return subjects
    .map((subject, i) => ({
      subject,
      count: base + (i < remainder ? 1 : 0),
    }))
    .filter((row) => row.count > 0);
}

async function generateBatch(args: {
  mode: Mode;
  subjects: Subject[];
  year: number;
  count: number;
  language: Language;
  chapter: string;
  chapterNumber?: number;
  topic: string;
}): Promise<Question[]> {
  const base: Generation = {
    ...neetPrompt(args),
    maxTokens: args.count > 6 ? 6000 : 4096,
    temperature: 0.5,
  };

  try {
    const raw = await generateJSON<unknown>(base);
    return sanitizeQuestions(raw, args.count, { requireSolution: true });
  } catch {
    const retry = {
      ...base,
      user:
        base.user +
        `\n\nIMPORTANT: Return ONLY the JSON object with exactly ${args.count} complete questions, each with a step-by-step "solution". No prose.`,
    };
    const raw = await generateJSON<unknown>(retry);
    return sanitizeQuestions(raw, args.count, { requireSolution: true });
  }
}
