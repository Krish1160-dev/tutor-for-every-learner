import type { Question } from "./types";

/** NTA marking for both NEET-UG and JEE Main: +4 correct, −1 wrong, 0 skipped. */
export const NTA_CORRECT_MARK = 4;
export const NTA_WRONG_MARK = -1;

export function ntaMarks(
  answers: number[],
  questions: Pick<Question, "correct">[]
): number {
  let marks = 0;
  questions.forEach((q, i) => {
    const chosen = answers[i];
    if (typeof chosen !== "number" || chosen < 0) return;
    marks += chosen === q.correct ? NTA_CORRECT_MARK : NTA_WRONG_MARK;
  });
  return marks;
}

export function ntaMaxMarks(total: number): number {
  return total * NTA_CORRECT_MARK;
}

export function ntaBreakdown(
  answers: number[],
  questions: Pick<Question, "correct">[]
): { correct: number; wrong: number; skipped: number } {
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  questions.forEach((q, i) => {
    const chosen = answers[i];
    if (typeof chosen !== "number" || chosen < 0) {
      skipped += 1;
    } else if (chosen === q.correct) {
      correct += 1;
    } else {
      wrong += 1;
    }
  });
  return { correct, wrong, skipped };
}
