import { NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import { lessonPrompt } from "@/lib/prompts";
import { sanitizeLesson } from "@/lib/validate";
import { errorResponse, parseContext } from "@/lib/context";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const ctx = parseContext(body);
    const pyq = Boolean(body?.pyq);
    const neet = Boolean(body?.neet);
    const jee = Boolean(body?.jee);

    const base = lessonPrompt({ ...ctx, pyq, neet, jee });

    try {
      const raw = await generateJSON<unknown>(base);
      return NextResponse.json({ lesson: sanitizeLesson(raw) });
    } catch {
      const retry = {
        ...base,
        user:
          base.user +
          '\n\nIMPORTANT: Return ONLY the JSON object with "title", "intuition", 4–6 "keyPoints" and exactly 2 complete "examples". No prose.',
      };
      const raw = await generateJSON<unknown>(retry);
      return NextResponse.json({ lesson: sanitizeLesson(raw) });
    }
  } catch (err) {
    console.error("[api/lesson]", err);
    const { message, status } = errorResponse(
      err,
      "The lesson could not be prepared right now. Please tap retry."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
