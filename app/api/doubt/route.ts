import { NextResponse } from "next/server";
import { InputError, errorResponse } from "@/lib/context";
import { hasVisionKey, solveDoubtImage } from "@/lib/vision";
import { isLanguage } from "@/lib/types";

export const maxDuration = 60;

/** ~4.5 MB of binary once base64-decoded; the client downscales well below this. */
const MAX_BASE64_CHARS = 6_000_000;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export async function POST(request: Request) {
  try {
    if (!hasVisionKey()) {
      return NextResponse.json(
        {
          error:
            "Camera solving isn't configured yet. Add GEMINI_API_KEY to the server environment and restart.",
          code: "NO_VISION_KEY",
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);

    const rawImage = String(body?.image ?? "");
    if (!rawImage) throw new InputError("Add a photo of the question first.");

    // Accept either a data URL or bare base64.
    const base64 = rawImage.includes(",")
      ? rawImage.slice(rawImage.indexOf(",") + 1)
      : rawImage;

    if (base64.length < 100) {
      throw new InputError("That image looks empty. Try another photo.");
    }
    if (base64.length > MAX_BASE64_CHARS) {
      throw new InputError(
        "That image is too large. Take the photo again, a little further from the page."
      );
    }

    const declared = String(body?.mimeType ?? "").toLowerCase();
    const mimeType = ALLOWED_TYPES.includes(declared)
      ? declared
      : "image/jpeg";

    const note = typeof body?.note === "string" ? body.note.trim() : "";
    if (note.length > 400) {
      throw new InputError("Keep your note under 400 characters.");
    }

    const language = isLanguage(body?.language) ? body.language : "English";
    const standard =
      typeof body?.standard === "string" ? body.standard.trim() : undefined;
    const subject =
      typeof body?.subject === "string" ? body.subject.trim() : undefined;

    const solution = await solveDoubtImage({
      imageBase64: base64,
      mimeType,
      note,
      standard,
      subject,
      language,
    });

    return NextResponse.json({ solution });
  } catch (err) {
    console.error("[api/doubt]", err);
    const fallback =
      "Could not solve that photo. Try better light, hold steady, and capture just the question.";
    const { message, status } = errorResponse(err, fallback);
    // Surface the real failure instead of a generic catch-all, but keep raw
    // provider bodies short and readable on a phone.
    const detail =
      status === 400
        ? message
        : userFacingVisionError(err) || message;
    return NextResponse.json({ error: detail }, { status });
  }
}

function userFacingVisionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  if (/429|rate.?limit|quota|too many requests/i.test(raw)) {
    return "The AI is handling too many requests right now. Please try again in a few seconds.";
  }
  if (/503|high demand|overload|unavailable/i.test(raw)) {
    return "The AI model is temporarily overloaded. Please try again in a few seconds.";
  }
  if (/401|403|invalid.*key|api.?key/i.test(raw)) {
    return "The AI key is not working. Check the server environment.";
  }
  if (/abort|timeout|timed out/i.test(raw)) {
    return "The AI took too long to read the photo. Try a smaller, clearer crop.";
  }
  if (/unreadable|no final answer|empty text|JSON/i.test(raw)) {
    return "The AI could not read a clear answer from that photo. Try a closer, brighter shot of just the question.";
  }
  if (/MISSING_GEMINI_KEY|MISSING_GROQ_KEY/i.test(raw)) {
    return "Camera solving is not configured on the server yet.";
  }

  // Last resort: the provider's own message, trimmed to a phone-friendly size.
  return raw.replace(/\s+/g, " ").slice(0, 220);
}
