import { NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import { proofPrompt, type PromptPair } from "@/lib/prompts";
import { sanitizeQuestions } from "@/lib/validate";
import { errorResponse, parseContext, type RequestContext } from "@/lib/context";
import type { Question } from "@/lib/types";

export const maxDuration = 60;

type Diag = { question: string; explanation: string };
type Generation = PromptPair & { maxTokens?: number };

/** Large mocks (15–30 Qs) are split so one call never blows the token limit. */
const BATCH_SIZE = 6;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const ctx = parseContext(body);
    const pyq = Boolean(body?.pyq);
    const neet = Boolean(body?.neet);
    const jee = Boolean(body?.jee);

    const diagnostic: Diag[] = Array.isArray(body?.diagnostic)
      ? body.diagnostic
          .filter((d: unknown) => d && typeof d === "object")
          .map((d: { question?: unknown; explanation?: unknown }) => ({
            question: String(d.question ?? ""),
            explanation: String(d.explanation ?? ""),
          }))
      : [];

    if (diagnostic.length > BATCH_SIZE) {
      const chunks: Diag[][] = [];
      for (let i = 0; i < diagnostic.length; i += BATCH_SIZE) {
        chunks.push(diagnostic.slice(i, i + BATCH_SIZE));
      }
      const settled = await Promise.allSettled(
        chunks.map((chunk) =>
          generateProofBatch({ ctx, pyq, neet, jee, diagnostic: chunk })
        )
      );
      const questions: Question[] = [];
      for (const result of settled) {
        if (result.status === "rejected") throw result.reason;
        questions.push(...result.value);
      }
      return NextResponse.json({
        questions: questions.map((q, i) => ({ ...q, id: i + 1 })),
      });
    }

    const questions = await generateProofBatch({
      ctx,
      pyq,
      neet,
      jee,
      diagnostic,
    });
    return NextResponse.json({ questions });
  } catch (err) {
    console.error("[api/proof]", err);
    const { message, status } = errorResponse(
      err,
      "The tutor could not build the retest right now. Please tap retry."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

async function generateProofBatch(args: {
  ctx: RequestContext;
  pyq: boolean;
  neet: boolean;
  jee: boolean;
  diagnostic: Diag[];
}): Promise<Question[]> {
  const expected = args.diagnostic.length || 5;
  const base: Generation = {
    ...proofPrompt({
      ...args.ctx,
      diagnostic: args.diagnostic,
      pyq: args.pyq,
      neet: args.neet,
      jee: args.jee,
    }),
    maxTokens: expected > 6 ? 6000 : 4096,
  };

  try {
    const raw = await generateJSON<unknown>(base);
    return sanitizeQuestions(raw, expected);
  } catch {
    const retry = {
      ...base,
      user:
        base.user +
        `\n\nIMPORTANT: Return ONLY the JSON object with exactly ${expected} complete, valid questions. No prose.`,
    };
    const raw = await generateJSON<unknown>(retry);
    return sanitizeQuestions(raw, expected);
  }
}
