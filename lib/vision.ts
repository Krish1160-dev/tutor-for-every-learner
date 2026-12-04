import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  doubtJSONInstruction,
  doubtMarkdownInstruction,
  doubtSystemPrompt,
} from "./prompts";
import { sanitizeDoubtSolution } from "./validate";
import type { DoubtSolution, Language } from "./types";

// gemini-2.5-flash is retired for new API keys (404), so 3.5 Flash-Lite is the
// working multimodal model. HIGH thinking is required for long calculus /
// organic mechanisms; the lower-thinking aliases keep the request alive if the
// primary is overloaded.
const GEMINI_VISION_MODELS: {
  model: string;
  thinkingBudget?: number;
  thinkingLevel?: ThinkingLevel;
  timeoutMs: number;
}[] = [
  {
    model: "gemini-3.5-flash-lite",
    thinkingLevel: ThinkingLevel.HIGH,
    timeoutMs: 40_000,
  },
  {
    model: "gemini-flash-lite-latest",
    thinkingLevel: ThinkingLevel.LOW,
    timeoutMs: 15_000,
  },
  { model: "gemini-3.1-flash-lite", thinkingBudget: 0, timeoutMs: 12_000 },
];
const GROQ_VISION_MODELS = [
  process.env.GROQ_VISION_MODEL,
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
].filter((m): m is string => Boolean(m));
const GROQ_TEXT_MODEL = process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-120b";

const DOUBT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING },
    question: { type: Type.STRING },
    given: { type: Type.STRING },
    concept: { type: Type.STRING },
    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
    verification: { type: Type.STRING },
    finalAnswer: { type: Type.STRING },
  },
  required: [
    "subject",
    "question",
    "given",
    "concept",
    "steps",
    "verification",
    "finalAnswer",
  ],
} as const;

export function hasVisionKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}

/**
 * Read a photo of a question and solve it.
 * Gemini structured output is primary; Groq vision is the clean fallback.
 */
export async function solveDoubtImage(args: {
  imageBase64: string;
  mimeType: string;
  note?: string;
  standard?: string;
  subject?: string;
  language: Language;
}): Promise<DoubtSolution> {
  const note = args.note?.trim();
  const errors: string[] = [];
  // Stay inside Vercel's 60s function cap even when every provider stalls.
  const deadline = Date.now() + 55_000;
  const budgetLeft = () => deadline - Date.now();

  // ---- 1. Gemini structured output ------------------------------------
  if (process.env.GEMINI_API_KEY) {
    try {
      return await solveWithGemini(args, note);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`Gemini: ${message}`);
      console.error("[vision] Gemini failed", message);
    }
  }

  // ---- 2. Groq vision (image + note) ----------------------------------
  if (process.env.GROQ_API_KEY) {
    for (const model of GROQ_VISION_MODELS) {
      if (budgetLeft() < 8_000) break;
      try {
        const raw = await callGroq({
          model,
          system: `${doubtSystemPrompt(args)}\n\n${doubtMarkdownInstruction()}`,
          user: [
            {
              type: "text",
              text: buildUserText(note, args),
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${args.mimeType};base64,${args.imageBase64}`,
              },
            },
          ],
          timeoutMs: Math.min(18_000, budgetLeft() - 2_000),
        });
        return markdownToSolution(raw);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`Groq ${model}: ${message}`);
        console.error(`[vision] Groq ${model} failed`, message);
      }
    }

    // ---- 3. Groq text fallback (only when the note carries the question)
    if (note && budgetLeft() > 6_000) {
      try {
        const raw = await callGroq({
          model: GROQ_TEXT_MODEL,
          system: `${doubtSystemPrompt(args)}\n\n${doubtMarkdownInstruction()}`,
          user: buildUserText(note, args),
          timeoutMs: Math.min(15_000, budgetLeft() - 1_000),
        });
        return markdownToSolution(raw);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`Groq text: ${message}`);
        console.error("[vision] Groq text failed", message);
      }
    }
  }

  throw new Error(errors.join(" | ") || "Vision request failed");
}

async function solveWithGemini(
  args: {
    imageBase64: string;
    mimeType: string;
    note?: string;
    standard?: string;
    subject?: string;
    language: Language;
  },
  note?: string
): Promise<DoubtSolution> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("MISSING_GEMINI_KEY");

  const systemInstruction = `${doubtSystemPrompt(args)}\n\n${doubtJSONInstruction()}`;
  const userText = buildUserText(note, args);
  let lastError: unknown = null;
  const deadline = Date.now() + 46_000;

  for (const {
    model,
    thinkingBudget,
    thinkingLevel,
    timeoutMs,
  } of GEMINI_VISION_MODELS) {
    if (Date.now() > deadline) break;
    const started = Date.now();
    try {
      // Each model gets its own client so a slow HIGH-thinking attempt does
      // not consume the timeout of the faster fallbacks.
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { apiVersion: "v1beta", timeout: timeoutMs },
      });
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: args.mimeType,
                  data: args.imageBase64,
                },
              },
              { text: userText },
            ],
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: DOUBT_SCHEMA,
          temperature: 0.1,
          maxOutputTokens: 4096,
          ...(thinkingLevel
            ? { thinkingConfig: { thinkingLevel } }
            : typeof thinkingBudget === "number"
            ? { thinkingConfig: { thinkingBudget } }
            : {}),
        },
      });

      const text = response.text ?? "";
      if (!text.trim()) throw new Error(`${model} returned empty text`);

      console.log(
        `[vision] ${model} ${Date.now() - started}ms, ${text.length} chars`
      );

      return sanitizeDoubtSolution(jsonFromModel(text));
    } catch (error) {
      lastError = error;
      console.error(
        `[vision] ${model} failed after ${Date.now() - started}ms`,
        error instanceof Error ? error.message : error
      );
    }
  }

  throw lastError ?? new Error("Gemini vision failed");
}

function buildUserText(note: string | undefined, args: { standard?: string; subject?: string; language: Language }): string {
  return [
    "Transcribe and solve the problem in this photo. It may be a long multi-step calculus, organic mechanism or physics numerical — show every step and never skip working.",
    note ? `The student added this note: "${note}"` : "",
    args.standard ? `Student's class/level: ${args.standard}` : "",
    args.subject ? `Subject hint from the app: ${args.subject}` : "",
    `Answer language: ${args.language}.`,
    "Detect the subject and topic yourself. Put main equations in $$...$$. Verify by differentiating back, substituting, resolving the limit form or checking units before replying.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Structured output should be JSON, but strip fences just in case. */
function jsonFromModel(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI returned unreadable JSON");
  }
}

async function callGroq(opts: {
  model: string;
  system: string;
  user: string | unknown[];
  timeoutMs?: number;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("MISSING_GROQ_KEY");

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Math.max(4_000, opts.timeoutMs ?? 18_000)
  );
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        temperature: 0.1,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Groq ${res.status}: ${body.slice(0, 240)}`);
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) throw new Error("Groq returned empty text");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Parse the four-section Markdown fallback without ever calling JSON.parse on
 * model prose. LaTeX ($\log$, $\theta$, $\frac$) therefore cannot break it.
 */
function markdownToSolution(raw: string): DoubtSolution {
  const text = raw.replace(/\r/g, "").trim();

  const section = (n: number, words: string) => {
    const re = new RegExp(
      `^[ \\t]*(?:#{1,6}[ \\t]*)?${n}[.)][ \\t]*[^\\n]*(?:${words})[^\\n]*$`,
      "im"
    );
    const m = re.exec(text);
    if (!m) return null;
    return { index: m.index, contentStart: m.index + m[0].length };
  };

  const marks = [
    section(1, "subject|question"),
    section(2, "concept|formula|rule"),
    section(3, "step|solution|working"),
    section(4, "final|answer"),
  ].filter((m): m is { index: number; contentStart: number } => Boolean(m));

  if (marks.length === 0) {
    throw new Error("Backup model returned an unreadable answer");
  }

  marks.sort((a, b) => a.index - b.index);
  const body = (i: number) => {
    const start = marks[i].contentStart;
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    return text.slice(start, end).trim();
  };

  const s1 = body(0);
  const s2 = marks.length > 1 ? body(1) : "";
  const s3 = marks.length > 2 ? body(2) : "";
  const s4 = marks.length > 3 ? body(3) : "";

  const subject =
    matchLine(s1, /subject\s*[:\-]\s*(.+)/i) ||
    "Detected from the photo";
  const question =
    matchBlock(s1, /question\s*[:\-]\s*([\s\S]*?)(?=\n\s*(?:given|data|assumption)\b|$)/i) ||
    s1;
  const given =
    matchBlock(
      s1,
      /(?:given|data|assumptions?)[^:\n]*[:\-]\s*([\s\S]*)/i
    ) || "Read from the photo.";

  const verification =
    matchBlock(s3, /\bverification\s*[:\-]\s*([\s\S]*)/i) || "";
  const stepsBlock = verification
    ? s3.slice(0, s3.search(/\bverification\s*[:\-]/i)).trim()
    : s3;
  const steps = stepsFrom(stepsBlock);
  const finalAnswer = s4 || (steps.length ? steps[steps.length - 1] : "");

  return sanitizeDoubtSolution({
    subject,
    question,
    given,
    concept: s2 || "—",
    steps,
    verification,
    finalAnswer,
  });
}

function matchLine(text: string, re: RegExp): string {
  const m = re.exec(text);
  return m ? m[1].trim() : "";
}

function matchBlock(text: string, re: RegExp): string {
  const m = re.exec(text);
  return m ? m[1].trim() : "";
}

function stepsFrom(block: string): string[] {
  const lines = block
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const marked = lines
    .map((line) =>
      line.match(
        /^(?:step\s*\d+\s*[:.)-]|[-*•]|\d+[.)])\s*(.+)$/i
      )
    )
    .filter((m): m is RegExpMatchArray => Boolean(m))
    .map((m) => m[1].trim());

  if (marked.length > 0) return marked.slice(0, 12);

  return block
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
}
