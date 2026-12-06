import type { Subject } from "./types";
export {
  ntaMarks,
  ntaMaxMarks,
  ntaBreakdown,
  NTA_CORRECT_MARK,
  NTA_WRONG_MARK,
} from "./nta";

/** Official NTA NEET-UG paper pattern used across the hub and results. */
export const NEET_PATTERN = {
  questions: 180,
  marks: 720,
  correctMark: 4,
  wrongMark: -1,
  minutes: 180,
  breakdown: [
    { subject: "Physics" as Subject, questions: 45 },
    { subject: "Chemistry" as Subject, questions: 45 },
    { subject: "Botany" as Subject, questions: 45 },
    { subject: "Zoology" as Subject, questions: 45 },
  ],
} as const;

export const NEET_YEARS = [2026, 2025, 2024, 2023, 2022] as const;

export type NeetSubjectMeta = {
  subject: Subject;
  emoji: string;
  blurb: string;
  questions: number;
};

export const NEET_SUBJECT_META: NeetSubjectMeta[] = [
  {
    subject: "Physics",
    emoji: "⚛️",
    blurb: "Mechanics · E&M · Modern",
    questions: 45,
  },
  {
    subject: "Chemistry",
    emoji: "🧪",
    blurb: "Physical · Organic · Inorganic",
    questions: 45,
  },
  {
    subject: "Botany",
    emoji: "🌿",
    blurb: "Plant physiology · Diversity",
    questions: 45,
  },
  {
    subject: "Zoology",
    emoji: "🧬",
    blurb: "Human physiology · Genetics",
    questions: 45,
  },
];

export type NeetPaper = {
  id: string;
  year: number;
  subject: Subject;
  questionCount: number;
};

export const NEET_PAPERS: NeetPaper[] = NEET_YEARS.flatMap((year) =>
  NEET_SUBJECT_META.map((meta) => ({
    id: `neet-${year}-${meta.subject}`.toLowerCase(),
    year,
    subject: meta.subject,
    questionCount: 5,
  }))
);

export function neetPapersFor(
  subject: Subject,
  year: number | "All"
): NeetPaper[] {
  return NEET_PAPERS.filter(
    (p) => p.subject === subject && (year === "All" || p.year === year)
  );
}

export function neetPaperLabel(p: NeetPaper): string {
  return `NEET UG ${p.year} · ${p.subject}`;
}

export type NeetMockPreset = {
  id: string;
  questionCount: number;
  minutes: number;
  label: string;
  blurb: string;
};

export const NEET_MOCK_PRESETS: NeetMockPreset[] = [
  {
    id: "neet-mock-15",
    questionCount: 15,
    minutes: 15,
    label: "15 Qs · 15 min",
    blurb: "Quick NTA-pattern sprint",
  },
  {
    id: "neet-mock-30",
    questionCount: 30,
    minutes: 30,
    label: "30 Qs · 30 min",
    blurb: "Full-section mini mock",
  },
];
