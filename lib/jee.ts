import type { Subject } from "./types";

export {
  ntaMarks,
  ntaMaxMarks,
  ntaBreakdown,
  NTA_CORRECT_MARK,
  NTA_WRONG_MARK,
} from "./nta";

/**
 * Official NTA JEE Main (Paper 1) pattern. Each subject carries 20 MCQs plus
 * 5 numerical-value questions; this app represents the numerical items as
 * numeric MCQs so they fit the single-correct engine.
 */
export const JEE_PATTERN = {
  questions: 75,
  marks: 300,
  correctMark: 4,
  wrongMark: -1,
  minutes: 180,
  perSubject: { mcq: 20, numerical: 5 },
  breakdown: [
    { subject: "Physics" as Subject, questions: 25 },
    { subject: "Chemistry" as Subject, questions: 25 },
    { subject: "Maths" as Subject, questions: 25 },
  ],
} as const;

export const JEE_YEARS = [2026, 2025, 2024, 2023, 2022] as const;
export const JEE_SESSIONS = ["Jan", "Apr"] as const;
export const JEE_SHIFTS = [1, 2] as const;

export type JeeSubjectMeta = {
  subject: Subject;
  emoji: string;
  blurb: string;
  questions: number;
};

export const JEE_SUBJECT_META: JeeSubjectMeta[] = [
  {
    subject: "Physics",
    emoji: "⚛️",
    blurb: "Mechanics · E&M · Modern",
    questions: 25,
  },
  {
    subject: "Chemistry",
    emoji: "🧪",
    blurb: "Physical · Organic · Inorganic",
    questions: 25,
  },
  {
    subject: "Maths",
    emoji: "📐",
    blurb: "Algebra · Calculus · Geometry",
    questions: 25,
  },
];

export type JeePaper = {
  id: string;
  year: number;
  session: string;
  shift: number;
  subject: Subject;
  questionCount: number;
};

export const JEE_PAPERS: JeePaper[] = JEE_YEARS.flatMap((year) =>
  JEE_SESSIONS.flatMap((session) =>
    JEE_SHIFTS.flatMap((shift) =>
      JEE_SUBJECT_META.map((meta) => ({
        id: `jee-${year}-${session}-${shift}-${meta.subject}`.toLowerCase(),
        year,
        session,
        shift,
        subject: meta.subject,
        questionCount: 5,
      }))
    )
  )
);

export function jeePapersFor(
  subject: Subject,
  year: number | "All"
): JeePaper[] {
  return JEE_PAPERS.filter(
    (p) => p.subject === subject && (year === "All" || p.year === year)
  );
}

export function jeePaperLabel(p: JeePaper): string {
  return `JEE Main ${p.year} · ${p.session} Shift ${p.shift}`;
}

export type JeeMockPreset = {
  id: string;
  questionCount: number;
  minutes: number;
  label: string;
  blurb: string;
};

/** ~2.4 min/question pace, matching JEE Main. */
export const JEE_MOCK_PRESETS: JeeMockPreset[] = [
  {
    id: "jee-mock-15",
    questionCount: 15,
    minutes: 30,
    label: "15 Qs · 30 min",
    blurb: "Quick NTA-pattern sprint",
  },
  {
    id: "jee-mock-25",
    questionCount: 25,
    minutes: 60,
    label: "25 Qs · 60 min",
    blurb: "Full-section mini mock",
  },
];
