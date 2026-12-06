export type Standard =
  | "Class 6"
  | "Class 7"
  | "Class 8"
  | "Class 9"
  | "Class 10"
  | "Class 11"
  | "Class 12"
  | "JEE Aspirant"
  | "NEET Aspirant";

export type Subject =
  | "Science"
  | "Physics"
  | "Chemistry"
  | "Maths"
  | "Biology"
  | "Botany"
  | "Zoology"
  | "Social Science"
  | "English";

export type Language = "English" | "Hindi" | "Tamil" | "Telugu";

export type Question = {
  id: number;
  question: string;
  options: string[];
  /** zero-based index of the correct option */
  correct: number;
  /** maps the zero-based index of a WRONG option -> misconception label */
  tags: Record<string, string>;
  explanation: string;
  /** short label for the idea this question tests (used in the review) */
  keyConcept?: string;
  /** optional step-by-step worked solution */
  solution?: string;
  /** how to approach this question type in an exam */
  examTip?: string;
};

/** Metacognitive calibration: how sure the learner felt when answering. */
export type Confidence = "sure" | "guess";

/** One confidence record per quiz question, used by the Overconfidence Map. */
export type ConfidenceEntry = {
  questionId: number;
  isCorrect: boolean;
  confidence: Confidence;
};

// ---------------------------------------------------------------------------
// Learn & Explain (step 2 of the loop)
// ---------------------------------------------------------------------------

export type LessonPoint = {
  title: string;
  detail: string;
};

export type LessonExample = {
  question: string;
  steps: string[];
  answer: string;
};

/** The "teach first" lesson shown before the diagnostic. */
export type Lesson = {
  title: string;
  intuition: string;
  keyPoints: LessonPoint[];
  examples: LessonExample[];
};

export type TutorTurn = {
  explanation: string;
  checkQuestion: string;
  correctIdea: string;
};

export type JudgeResult = {
  understood: boolean;
  reason: string;
};

export type Chapter = {
  number: number;
  title: string;
};

export type ChapterSummary = {
  sections: { heading: string; body: string }[];
  definitions: { term: string; meaning: string }[];
  formulas: string[];
};

export type ChapterRevision = {
  notes: string[];
  examples: { problem: string; solution: string }[];
};

export type NotesResponse = {
  summary: ChapterSummary | null;
  revision: ChapterRevision | null;
  errors?: string[];
};

// ---------------------------------------------------------------------------
// Full-page chapter reader
// ---------------------------------------------------------------------------

export type SolvedExample = {
  problem: string;
  steps: string[];
  answer: string;
};

/** Board-exam-oriented notes shown on the chapter page. */
export type ExamNotes = {
  coreConcepts: { term: string; definition: string }[];
  mechanisms: { heading: string; explanation: string }[];
  boardPoints: string[];
  commonMistakes: { mistake: string; fix: string }[];
  examples: SolvedExample[];
};

export type FormulaKind = "formula" | "law" | "reaction" | "constant";

export type FormulaCard = {
  name: string;
  kind: FormulaKind;
  /** KaTeX source, without $ delimiters. Preferred when present. */
  latex?: string;
  /** Plain-text fallback, used for word equations or reactions. */
  expression?: string;
  symbols: { symbol: string; meaning: string; unit: string }[];
  whenToUse: string;
  quickExample: SolvedExample;
};

export type FormulaSheet = {
  cards: FormulaCard[];
};

/** Structured answer returned by the camera doubt solver. */
export type DoubtSolution = {
  /** Auto-detected subject and topic, e.g. "Mathematics · Logarithms". */
  subject?: string;
  /** The question exactly as transcribed from the photo. */
  question?: string;
  given: string;
  concept: string;
  steps: string[];
  /** The model's own check (substitution, units, expected output). */
  verification?: string;
  finalAnswer: string;
};

export type ChapterRef = {
  standard: Standard;
  subject: Subject;
  chapter: string;
  chapterNumber?: number;
  language: Language;
};

export type PyqSelection = {
  year: number;
  session: string;
  shift: number;
  subject: Subject;
};

export type PyqPaper = PyqSelection & {
  id: string;
  questionCount: number;
};

export type NeetMode = "pyq" | "ncert" | "shuffle" | "mock";

/** How a NEET run was launched from the NEET hub. */
export type NeetSelection = {
  mode: NeetMode;
  /** Subjects to draw questions from. Shuffle/mock use all four. */
  subjects: Subject[];
  year?: number;
  /** Timed mini-mock size (15 or 30). */
  questionCount?: number;
  /** Timed mini-mock duration in minutes. */
  minutes?: number;
};

export type JeeMode = "pyq" | "ncert" | "shuffle" | "mock";

/** How a JEE Main run was launched from the JEE hub. */
export type JeeSelection = {
  mode: JeeMode;
  /** Subjects to draw questions from. Shuffle/mock use all three. */
  subjects: Subject[];
  year?: number;
  session?: string;
  shift?: number;
  /** Timed mini-mock size (15 or 25). */
  questionCount?: number;
  /** Timed mini-mock duration in minutes. */
  minutes?: number;
};

/** Everything the diagnostic → tutor → proof loop needs to know. */
export type StudyConfig = {
  standard: Standard;
  subject: Subject;
  language: Language;
  /** free-form topic, chapter title, or PYQ paper label */
  topic: string;
  chapter?: string;
  chapterNumber?: number;
  pyq?: PyqSelection;
  neet?: NeetSelection;
  jee?: JeeSelection;
};

/** Bundled quick-demo presets (hand-verified question banks + lessons). */
export type Preset = {
  id: string;
  emoji: string;
  title: string;
  blurb: string;
  config: StudyConfig;
  lesson: Lesson;
  diagnostic: Question[];
  proof: Question[];
};

export const STANDARDS: Standard[] = [
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "JEE Aspirant",
  "NEET Aspirant",
];

export const LANGUAGES: Language[] = ["English", "Hindi", "Tamil", "Telugu"];

export const JEE_SUBJECTS: Subject[] = ["Physics", "Chemistry", "Maths"];

export const NEET_SUBJECTS: Subject[] = [
  "Physics",
  "Chemistry",
  "Botany",
  "Zoology",
];

export const SUBJECTS_BY_STANDARD: Record<Standard, Subject[]> = {
  "Class 6": ["Science", "Maths", "Social Science", "English"],
  "Class 7": ["Science", "Maths", "Social Science", "English"],
  "Class 8": ["Science", "Maths", "Social Science", "English"],
  "Class 9": ["Science", "Maths", "Social Science", "English"],
  "Class 10": ["Science", "Maths", "Social Science", "English"],
  "Class 11": ["Physics", "Chemistry", "Maths", "Biology", "English"],
  "Class 12": ["Physics", "Chemistry", "Maths", "Biology", "English"],
  "JEE Aspirant": JEE_SUBJECTS,
  "NEET Aspirant": NEET_SUBJECTS,
};

export function subjectsFor(standard: Standard): Subject[] {
  return SUBJECTS_BY_STANDARD[standard] ?? ["Science"];
}

export function defaultSubjectFor(standard: Standard): Subject {
  return subjectsFor(standard)[0];
}

export function isJee(standard: Standard): boolean {
  return standard === "JEE Aspirant";
}

export function isNeet(standard: Standard): boolean {
  return standard === "NEET Aspirant";
}

/** Human-readable level used in AI prompts. */
export function levelForStandard(standard: Standard): string {
  if (isJee(standard)) {
    return "JEE Aspirant (Class 11–12 level, JEE Main pattern)";
  }
  if (isNeet(standard)) {
    return "NEET-UG Aspirant (Class 11–12 NCERT level, NTA NEET-UG pattern)";
  }
  return `${standard} (NCERT syllabus)`;
}

export function isStandard(value: unknown): value is Standard {
  return (
    typeof value === "string" && (STANDARDS as string[]).includes(value)
  );
}

export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === "string" && (LANGUAGES as string[]).includes(value)
  );
}

const SUBJECT_NAMES: Subject[] = [
  "Science",
  "Physics",
  "Chemistry",
  "Maths",
  "Biology",
  "Botany",
  "Zoology",
  "Social Science",
  "English",
];

export function isSubject(value: unknown): value is Subject {
  return (
    typeof value === "string" && (SUBJECT_NAMES as string[]).includes(value)
  );
}

export function configTitle(c: StudyConfig): string {
  if (c.neet) {
    if (c.neet.mode === "mock") {
      return `NEET Mini-Mock · ${c.neet.questionCount ?? 15} Qs`;
    }
    if (c.neet.mode === "shuffle") return "NEET UG · Mixed High-Yield";
    if (c.neet.mode === "pyq") {
      return `NEET UG ${c.neet.year ?? ""} · ${c.subject}`.trim();
    }
  }
  if (c.jee) {
    if (c.jee.mode === "mock") {
      return `JEE Main Mini-Mock · ${c.jee.questionCount ?? 15} Qs`;
    }
    if (c.jee.mode === "shuffle") return "JEE Main · Mixed High-Yield";
    if (c.jee.mode === "pyq") {
      const session = c.jee.session ? ` ${c.jee.session}` : "";
      const shift =
        typeof c.jee.shift === "number" ? ` Shift ${c.jee.shift}` : "";
      return `JEE Main ${c.jee.year ?? ""}${session}${shift} · ${c.subject}`.trim();
    }
  }
  if (c.pyq) {
    return `${c.pyq.subject} · JEE Main ${c.pyq.year} ${c.pyq.session} Shift ${c.pyq.shift}`;
  }
  return c.chapter || c.topic || "Your topic";
}

export function configSubtitle(c: StudyConfig): string {
  if (c.neet) {
    if (c.neet.mode === "mock") {
      return `Timed mini-mock · ${c.neet.minutes ?? 15} min · ${c.language}`;
    }
    if (c.neet.mode === "shuffle") {
      return `NEET Aspirant · Physics + Chemistry + Botany + Zoology · ${c.language}`;
    }
    if (c.neet.mode === "pyq") {
      return `NEET PYQ set · ${c.language}`;
    }
    if (c.chapter) {
      const num =
        typeof c.chapterNumber === "number"
          ? ` · Ch ${String(c.chapterNumber).padStart(2, "0")}`
          : "";
      return `NEET Aspirant · ${c.subject}${num} · ${c.language}`;
    }
    return `NEET Aspirant · ${c.subject} · ${c.language}`;
  }
  if (c.jee) {
    if (c.jee.mode === "mock") {
      return `Timed mini-mock · ${c.jee.minutes ?? 30} min · ${c.language}`;
    }
    if (c.jee.mode === "shuffle") {
      return `JEE Aspirant · Physics + Chemistry + Mathematics · ${c.language}`;
    }
    if (c.jee.mode === "pyq") {
      return `JEE Main PYQ set · ${c.language}`;
    }
    if (c.chapter) {
      const num =
        typeof c.chapterNumber === "number"
          ? ` · Ch ${String(c.chapterNumber).padStart(2, "0")}`
          : "";
      return `JEE Aspirant · ${c.subject}${num} · ${c.language}`;
    }
    return `JEE Aspirant · ${c.subject} · ${c.language}`;
  }
  if (c.pyq) return `PYQ set · ${c.language}`;
  if (c.chapter) {
    const num =
      typeof c.chapterNumber === "number"
        ? ` · Ch ${String(c.chapterNumber).padStart(2, "0")}`
        : "";
    return `${c.standard} · ${c.subject}${num} · ${c.language}`;
  }
  return `${c.standard} · ${c.subject} · ${c.language}`;
}

/** Config sent to the AI routes (level is derived, never stored twice). */
export function apiConfig(c: StudyConfig) {
  return {
    standard: c.standard,
    subject: c.subject,
    language: c.language,
    topic: c.topic,
    chapter: c.chapter,
    chapterNumber: c.chapterNumber,
    level: levelForStandard(c.standard),
    pyq: Boolean(c.pyq),
    neet: c.neet,
    jee: c.jee,
  };
}

export function normalizeConfig(raw: unknown): StudyConfig {
  const fallback: StudyConfig = {
    standard: "Class 10",
    subject: "Science",
    language: "English",
    topic: "",
  };
  if (!raw || typeof raw !== "object") return fallback;
  const o = raw as Record<string, unknown>;

  const standard = isStandard(o.standard)
    ? o.standard
    : isStandard(o.level)
    ? (o.level as Standard)
    : fallback.standard;

  const subjects = subjectsFor(standard);
  let subject = isSubject(o.subject) ? o.subject : fallback.subject;
  if (!subjects.includes(subject)) subject = subjects[0];

  const language = isLanguage(o.language) ? o.language : fallback.language;
  const topic = typeof o.topic === "string" ? o.topic : "";

  const pyq =
    o.pyq && typeof o.pyq === "object"
      ? (o.pyq as PyqSelection)
      : undefined;

  const neet = normalizeNeet(o.neet);
  const jee = normalizeJee(o.jee);

  return {
    standard,
    subject,
    language,
    topic,
    chapter: typeof o.chapter === "string" ? o.chapter : undefined,
    chapterNumber:
      typeof o.chapterNumber === "number" ? o.chapterNumber : undefined,
    pyq,
    neet,
    jee,
  };
}

function normalizeNeet(raw: unknown): NeetSelection | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;

  const mode = o.mode;
  if (
    mode !== "pyq" &&
    mode !== "ncert" &&
    mode !== "shuffle" &&
    mode !== "mock"
  ) {
    return undefined;
  }

  const rawSubjects = Array.isArray(o.subjects) ? o.subjects : [];
  const subjects = rawSubjects
    .filter(isSubject)
    .filter((s): s is Subject => NEET_SUBJECTS.includes(s));
  const safeSubjects = subjects.length > 0 ? subjects : [...NEET_SUBJECTS];

  return {
    mode,
    subjects: safeSubjects,
    year:
      typeof o.year === "number" && Number.isFinite(o.year)
        ? o.year
        : undefined,
    questionCount:
      typeof o.questionCount === "number" && Number.isFinite(o.questionCount)
        ? o.questionCount
        : undefined,
    minutes:
      typeof o.minutes === "number" && Number.isFinite(o.minutes)
        ? o.minutes
        : undefined,
  };
}

function normalizeJee(raw: unknown): JeeSelection | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;

  const mode = o.mode;
  if (
    mode !== "pyq" &&
    mode !== "ncert" &&
    mode !== "shuffle" &&
    mode !== "mock"
  ) {
    return undefined;
  }

  const rawSubjects = Array.isArray(o.subjects) ? o.subjects : [];
  const subjects = rawSubjects
    .filter(isSubject)
    .filter((s): s is Subject => JEE_SUBJECTS.includes(s));
  const safeSubjects = subjects.length > 0 ? subjects : [...JEE_SUBJECTS];

  return {
    mode,
    subjects: safeSubjects,
    year:
      typeof o.year === "number" && Number.isFinite(o.year)
        ? o.year
        : undefined,
    session: typeof o.session === "string" ? o.session : undefined,
    shift:
      typeof o.shift === "number" && Number.isFinite(o.shift)
        ? o.shift
        : undefined,
    questionCount:
      typeof o.questionCount === "number" && Number.isFinite(o.questionCount)
        ? o.questionCount
        : undefined,
    minutes:
      typeof o.minutes === "number" && Number.isFinite(o.minutes)
        ? o.minutes
        : undefined,
  };
}
