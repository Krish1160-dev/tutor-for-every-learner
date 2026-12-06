import type { Language, Subject } from "./types";

export type PromptPair = { system: string; user: string };

export type QuizContext = {
  topic: string;
  /** e.g. "Class 10 (NCERT syllabus)" or "JEE Aspirant (Class 11–12 level)" */
  level: string;
  subject: Subject;
  language: Language;
  chapter?: string;
  chapterNumber?: number;
};

function contextLines(ctx: QuizContext): string {
  const lines = [`- Standard: ${ctx.level}`, `- Subject: ${ctx.subject}`];
  if (ctx.chapter) {
    lines.push(
      `- NCERT chapter: ${ctx.chapter}${
        ctx.chapterNumber ? ` (Chapter ${ctx.chapterNumber})` : ""
      }`
    );
  }
  lines.push(`- Topic: ${ctx.topic}`);
  return lines.join("\n");
}

const QUESTION_SCHEMA = `{"questions":[{"id":1,"question":"...","options":["...","...","...","..."],"correct":0,"tags":{"1":"misconception label","2":"...","3":"..."},"explanation":"one-sentence explanation","keyConcept":"short label for the idea tested","solution":"Step 1: ...\\nStep 2: ...\\nStep 3: ...","examTip":"how to handle similar questions"}]}`;

const QUESTION_RULES = `Requirements:
- Exactly 4 options per question, with exactly one correct answer.
- Every WRONG option must target one specific, common misconception a learner at this level actually has.
- Tag each wrong option with a short misconception label (max 6 words).
- No repeated questions; vary numbers, contexts, and wording.
- Vary where the correct answer appears (A, B, C, D) — do not always put it first.
- "keyConcept": a 2–6 word label for the idea the question tests (e.g. "common denominators").
- "solution": a genuine step-by-step solution in 2 to 4 short steps, each starting with "Step n:" and separated by \\n. Show the actual working, not just the answer.
- "examTip": one practical sentence on how to recognise and handle this question type in an exam.
- Questions, options, explanations, solutions and tips must be written in English.`;

export function diagnosticPrompt(args: QuizContext & {
  count: number;
  exclude?: string[];
}): PromptPair {
  const { count, exclude } = args;
  const excludeBlock =
    exclude && exclude.length
      ? `\nDo NOT reuse or closely paraphrase any of these already-used questions:\n${exclude
          .map((q, i) => `${i + 1}. ${q}`)
          .join("\n")}\n`
      : "";

  return {
    system:
      "You are an expert Indian curriculum teacher and assessment designer. You write diagnostic multiple-choice questions that reveal specific misconceptions. You always reply with valid JSON only.",
    user: `Create ${count} multiple-choice questions for this learner:
${contextLines(args)}${excludeBlock}
${QUESTION_RULES}
- Follow the NCERT scope for this standard and subject. Stay within the chapter when one is named.
- Give a concise one-sentence explanation of the correct answer.

Return JSON only, exactly in this shape:
${QUESTION_SCHEMA}

"correct" is the zero-based index (0-3) of the correct option. "tags" maps the zero-based index of each WRONG option to its misconception label. Do not tag the correct option.`,
  };
}

// ---------------------------------------------------------------------------
// Teach first: the lesson shown before the diagnostic
// ---------------------------------------------------------------------------

export function lessonPrompt(args: QuizContext & {
  pyq?: boolean;
  neet?: boolean;
  jee?: boolean;
}): PromptPair {
  const focus = args.neet
    ? `This learner is starting NEET-UG practice in ${args.subject}. Teach the highest-yield NCERT concepts, diagrams, exceptions and one-line facts that NTA NEET-UG actually tests in this subject. Stay strictly inside the Class 11–12 NCERT scope. Do not claim to reproduce an actual paper.`
    : args.jee
    ? `This learner is starting JEE Main practice in ${args.subject}. Teach the highest-yield concepts, formulas, derivations and conceptual traps that JEE Main actually tests in this subject. Stay strictly inside the Class 11–12 JEE scope. Do not claim to reproduce the actual paper.`
    : args.pyq
    ? `This learner is starting a JEE Main practice paper in ${args.subject}. Teach the highest-yield concepts and formulas that JEE Main tests in this subject, so the paper feels familiar. Do not claim to reproduce the actual paper.`
    : `Teach the core ideas of this topic/chapter before any test. Stay strictly inside the NCERT scope for this standard and subject.`;

  return {
    system:
      "You are an expert Indian curriculum teacher who explains a topic clearly before assessing it. You write structured, exam-relevant lessons in the learner's language. You always reply with valid JSON only.",
    user: `Write a short "learn first" lesson for this learner:
${contextLines(args)}

${focus}

Structure the lesson exactly like this:
1. "title": a short, friendly lesson title (max 8 words).
2. "intuition": 3 to 5 sentences explaining the core concept and why it works, with ONE simple real-life or visual analogy. No jargon without explanation.
3. "keyPoints": 4 to 6 entries. Each has a short "title" (max 5 words) and a "detail" (1 to 2 sentences). Cover the key rules, formulas, and shortcuts a student must know. Include formulas where relevant.
4. "examples": EXACTLY 2 worked examples. One straightforward, one exam-style. Each has:
   - "question": the problem statement.
   - "steps": 3 to 5 steps, each starting with "Step n:" and showing the actual reasoning and working.
   - "answer": the final answer with units where relevant.

Rules:
- Write ALL prose in ${args.language}. Keep technical terms, symbols, formulas and chemical names in English where that is how Indian students learn them.
- Write maths as plain readable text with real symbols (V = I × R, 2 × 5 = 10, √3, 10² m/s), never as LaTeX commands.
- Be accurate to the syllabus. Never invent facts, values or formulas.
- Teach the idea, not exam strategy. Keep it dense, warm and scannable. No motivational filler.

Return JSON only, exactly in this shape:
{"title":"...","intuition":"...","keyPoints":[{"title":"...","detail":"..."}],"examples":[{"question":"...","steps":["Step 1: ...","Step 2: ..."],"answer":"..."}]}`,
  };
}

export function proofPrompt(args: QuizContext & {
  diagnostic: { question: string; explanation: string }[];
  pyq?: boolean;
  neet?: boolean;
  jee?: boolean;
}): PromptPair {
  const { diagnostic, pyq, neet, jee } = args;
  const list = diagnostic
    .map(
      (d, i) =>
        `${i + 1}. Concept tested: "${d.question}" (correct idea: ${d.explanation})`
    )
    .join("\n");

  return {
    system:
      "You are an expert Indian curriculum teacher and assessment designer. You write fair post-test multiple-choice questions that measure whether a learner truly understood a concept. You always reply with valid JSON only.",
    user: `Create exactly ${
      diagnostic.length || 5
    } NEW multiple-choice questions for this learner. These are a post-test after teaching.

${contextLines(args)}

The learner's diagnostic questions were:
${list || "(no diagnostic provided — test the core ideas of the topic)"}

For each diagnostic question, write ONE new question that tests the SAME concept, in the SAME ORDER, but with different numbers, wording, and situations. Do not copy or closely paraphrase the diagnostic questions.

${QUESTION_RULES}
- Match the original difficulty.${
      neet
        ? "\n- Keep the NEET-UG style: NCERT-based single-correct MCQ, Class 11–12 scope, direct line-by-line facts, diagrams and exceptions."
        : jee || pyq
        ? "\n- Keep the JEE Main style: single correct option, exam-style numerical or conceptual questions, Class 11–12 scope. Numerical items must be numeric MCQs with four options."
        : ""
    }

Return JSON only, exactly in this shape:
${QUESTION_SCHEMA}

"correct" is the zero-based index (0-3) of the correct option. "tags" maps the zero-based index of each WRONG option to its misconception label. Do not tag the correct option.`,
  };
}

export function tutorPrompt(args: QuizContext & {
  mistake: string;
  attempt: number;
  previous: string[];
}): PromptPair {
  const { mistake, attempt, previous } = args;
  const prevBlock =
    previous.length > 0
      ? `\nPrevious explanations (do NOT repeat these approaches, examples, or wording):\n${previous
          .map((p, i) => `${i + 1}. ${p}`)
          .join("\n")}\n`
      : "";

  return {
    system:
      "You are a patient, encouraging tutor for Indian school and JEE students. You explain exactly one misconception at a time, in the learner's language, and then check understanding with one question. You always reply with valid JSON only.",
    user: `Learner profile:
${contextLines(args)}
Their weakest misconception: "${mistake}".
This is attempt ${attempt} of 3.${prevBlock}
1. Explain this ONE misconception in simple words with one concrete real-life or exam-style example. Maximum 120 words.
2. End with ONE short check question that tests the same idea. Do NOT reveal its answer.

If this is a re-explanation, use a clearly DIFFERENT approach or example from any previous explanation.
Write the explanation and the check question in ${args.language}. Keep technical terms and symbols in English when there is no common translation.

Return JSON only: {"explanation":"...","checkQuestion":"...","correctIdea":"one short sentence describing the correct idea, in English"}`,
  };
}

export function judgePrompt(args: {
  checkQuestion: string;
  correctIdea: string;
  reply: string;
  language: Language;
}): PromptPair {
  const { checkQuestion, correctIdea, reply, language } = args;
  return {
    system:
      "You are a strict but fair grader. You decide whether a learner's answer shows genuine understanding rather than luck or guessing. You always reply with valid JSON only.",
    user: `Check question: ${checkQuestion}
Correct idea: ${correctIdea}
Learner's reply: ${reply}
Learner's language: ${language}

Decide whether the reply shows real understanding of the correct idea. A correct answer with a clear reason counts as understanding; a guess, a restatement of the question, or an unrelated answer does not.
Return JSON only: {"understood": true, "reason": "one short sentence in ${language}"}`,
  };
}

// ---------------------------------------------------------------------------
// NCERT chapter browser
// ---------------------------------------------------------------------------

export function chaptersPrompt(args: {
  standard: string;
  subject: Subject;
}): PromptPair {
  return {
    system:
      "You are an expert on the Indian NCERT curriculum. You know the latest rationalised NCERT syllabus and the exact official chapter titles. You always reply with valid JSON only.",
    user: `List the official NCERT chapters for ${args.standard} ${args.subject}, using the latest rationalised syllabus (2023 onwards).
- Use the exact chapter titles as printed in the NCERT textbook.
- Number them from 1 in textbook order.
- Only include chapters that are part of the current syllabus.
- 8 to 18 chapters.

Return JSON only, exactly in this shape:
{"chapters":[{"number":1,"title":"Chapter title"},{"number":2,"title":"Chapter title"}]}`,
  };
}

export function notesPrompt(args: {
  standard: string;
  subject: Subject;
  chapter: string;
  chapterNumber?: number;
}): PromptPair {
  return {
    system:
      "You are an expert Indian curriculum teacher writing a reliable NCERT textbook summary. You always reply with valid JSON only.",
    user: `Write a textbook-style summary of this NCERT chapter:
- Standard: ${args.standard}
- Subject: ${args.subject}
- Chapter: ${args.chapter}${
      args.chapterNumber ? ` (Chapter ${args.chapterNumber})` : ""
    }

Requirements:
- 4 to 7 sections that follow the textbook's flow. Each heading is short; each body is 2 to 4 clear sentences.
- 4 to 8 key definitions. The term is short and the meaning is one sentence.
- 0 to 8 important formulas or key facts, written as plain strings (use readable notation such as "V = IR").
- Everything in English. Be accurate and exam-relevant; no invented facts.

Return JSON only, exactly in this shape:
{"sections":[{"heading":"...","body":"..."}],"definitions":[{"term":"...","meaning":"..."}],"formulas":["..."]}`,
  };
}

export function revisionPrompt(args: {
  standard: string;
  subject: Subject;
  chapter: string;
  chapterNumber?: number;
  language: Language;
}): PromptPair {
  const { language } = args;
  return {
    system:
      "You are an expert Indian curriculum teacher writing concise, exam-ready revision notes. You always reply with valid JSON only.",
    user: `Write revision notes for this NCERT chapter:
- Standard: ${args.standard}
- Subject: ${args.subject}
- Chapter: ${args.chapter}${
      args.chapterNumber ? ` (Chapter ${args.chapterNumber})` : ""
    }

Requirements:
- 8 to 12 concise revision bullets that a student can revise the night before an exam. Include key terms, causes, steps, and common exam points.
- 2 solved examples: one straightforward and one exam-style, each with a short step-by-step solution.
- Write ALL notes, examples and solutions in ${language}. Keep technical terms and formulas in English where that is how students learn them.
- Be accurate and specific to this chapter; no generic filler.

Return JSON only, exactly in this shape:
{"notes":["...","..."],"examples":[{"problem":"...","solution":"..."}]}`,
  };
}

// ---------------------------------------------------------------------------
// Full-page chapter reader: exam notes, formula sheet, camera doubts
// ---------------------------------------------------------------------------

export function examNotesPrompt(args: {
  standard: string;
  subject: Subject;
  chapter: string;
  chapterNumber?: number;
  language: Language;
}): PromptPair {
  return {
    system:
      "You are a senior Indian board-exam examiner and NCERT teacher. You write notes that a student can revise the night before a school or board exam. You are precise, never padded, and you always reply with valid JSON only.",
    user: `Write exam-focused notes for this NCERT chapter:
- Standard: ${args.standard}
- Subject: ${args.subject}
- Chapter: ${args.chapter}${
      args.chapterNumber ? ` (Chapter ${args.chapterNumber})` : ""
    }

Structure the notes exactly for exam revision:
1. "coreConcepts": 5 to 8 entries. Each "term" is the exact exam-ready term from the textbook; each "definition" is the precise NCERT definition in one or two sentences. Do not paraphrase loosely.
2. "mechanisms": 3 to 5 entries explaining how the key process, law, mechanism or reaction works, in simple cause-and-effect language. Each has a short "heading" and a 2 to 4 sentence "explanation".
3. "boardPoints": 6 to 10 high-yield points that board examiners actually ask — named laws, derivations, labelled-diagram points, exceptions, values of constants, or standard results.
4. "commonMistakes": 4 to 6 entries. Each "mistake" is what students actually write to lose marks, and each "fix" is the correction an examiner expects.
5. "examples": 2 to 3 solved NCERT-style examples. Each has a "problem", a "steps" array of 2 to 5 numbered reasoning steps, and a short "answer".

Rules:
- Write ALL prose in ${args.language}. Keep technical terms, symbols, formulas and chemical names in English where that is how Indian students learn them.
- Write maths in prose as plain readable text with real symbols (V = I × R, 2 × 5 = 10, √3, 10² m/s), never as LaTeX commands.
- Be accurate to the NCERT scope. Do not invent facts, values or chapters.
- Keep it dense and scannable. No filler sentences, no motivational text.

Return JSON only, exactly in this shape:
{"coreConcepts":[{"term":"...","definition":"..."}],"mechanisms":[{"heading":"...","explanation":"..."}],"boardPoints":["..."],"commonMistakes":[{"mistake":"...","fix":"..."}],"examples":[{"problem":"...","steps":["...","..."],"answer":"..."}]}`,
  };
}

export function formulaSheetPrompt(args: {
  standard: string;
  subject: Subject;
  chapter: string;
  chapterNumber?: number;
  language: Language;
}): PromptPair {
  return {
    system:
      "You are an Indian curriculum physics, chemistry and maths teacher who builds formula sheets for board and JEE exams. You know exactly which relations are examinable. You always reply with valid JSON only.",
    user: `Build a complete formula sheet for this NCERT chapter:
- Standard: ${args.standard}
- Subject: ${args.subject}
- Chapter: ${args.chapter}${
      args.chapterNumber ? ` (Chapter ${args.chapterNumber})` : ""
    }

List every important formula, constant, law or reaction relation that is examinable in this chapter. 6 to 12 cards.

For each card:
- "name": short title, e.g. "Ohm's Law" or "Quadratic Formula".
- "kind": one of "formula", "law", "reaction", "constant".
- "latex": the relation as raw KaTeX source with NO dollar signs and NO surrounding text. Use \\frac{}{}, \\times, \\cdot, \\Delta, \\sqrt{}, subscripts and superscripts. Example: "V = I R" or "v = u + a t" or "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}".
- "expression": ONLY when the relation cannot be written as maths (word equations, reaction templates, IUPAC names). Then leave "latex" out and put plain text here, e.g. "Acid + Base -> Salt + Water".
- "symbols": every symbol in the relation, each with "symbol", "meaning", and "unit" (SI unit, or "dimensionless" / "no unit"). Write "symbol" as the plain character itself (ρ, Δ, θ, √, ²), never as a LaTeX command.
- "whenToUse": the exact problem types or scenarios where a student should reach for this relation. One or two sentences.
- "quickExample": one short solved application with "problem", "steps" (2 to 4 short steps), and "answer".

Rules:
- If the chapter is theoretical and has no mathematical formulas, return laws, rules, reaction templates and key constants instead, with kind "law" or "reaction".
- Write explanations in ${args.language}. Keep the maths itself unchanged.
- Inside "whenToUse", "quickExample.problem", "quickExample.steps" and "quickExample.answer" write maths as plain readable text with real symbols (V = I × R, 2 × 5 = 10, √3), never as LaTeX commands. LaTeX belongs only in the "latex" field.
- Accuracy over quantity. Do not invent relations that are not in the NCERT chapter.

Return JSON only, exactly in this shape:
{"cards":[{"name":"...","kind":"formula","latex":"...","symbols":[{"symbol":"V","meaning":"potential difference","unit":"volt (V)"}],"whenToUse":"...","quickExample":{"problem":"...","steps":["...","..."],"answer":"..."}}]}`,
  };
}

export function doubtSystemPrompt(args: {
  standard?: string;
  subject?: string;
  language: Language;
}): string {
  return `You are an expert Indian school, board-exam and JEE tutor. A student has photographed a question from ANY subject: Mathematics, Physics, Chemistry, Biology, Computer Science, Social Science, English or another language. The photo may contain a long multi-step problem, not just a one-line exercise.

STEP 0 — TRANSCRIBE BEFORE SOLVING
- Auto-detect the subject and topic from the image and the student's note.
- Transcribe the exact problem, including every limit, integration bound, sign, exponent, subscript, superscript, unit, condition, option, diagram label, reagent, reaction arrow, code line and instruction.
- For calculus, copy limits and bounds exactly: $\\lim_{x \\to 0}$, $\\int_{0}^{\\pi/2}$, $\\frac{dy}{dx}$, $\\infty$, and any initial condition.
- If any character is unclear, state the assumption explicitly in "given". Never silently guess.
- If the photo contains several questions, solve each one in order and label the final answers (a), (b), (c).
- If the image is not a solvable question, say exactly what is unclear in "finalAnswer". Never invent a question.

ADVANCED PROBLEM PROTOCOL
- Integration: choose the exact method first (substitution, integration by parts, partial fractions, trigonometric identity, or a standard formula). Show $u$, $du$, $dv$, $v$ and every bound substitution. Differentiate the antiderivative back to verify. For improper integrals, check convergence.
- Limits: identify the form first. If it is $0/0$ or $\\infty/\\infty$, state why and apply L'Hôpital's rule or an algebraic/series method. Show every application and verify the final limit.
- Differential equations: state order, degree and type. Show separation of variables, integrating factor or homogeneous substitution, then apply the initial condition and solve for the constant.
- Organic chemistry: describe the mechanism with curly-arrow reasoning, every intermediate, reagent and condition, then check valencies, charges, regiochemistry and stereochemistry. Balance the overall equation.
- Physics numericals: list given data with units, draw the free-body/vector reasoning in words, state the exact law, keep units through every step, and verify units, sign, significant figures and limiting cases.
- Biology, Computer Science, Social Science and Languages: interpret diagrams or trace code line by line with variable states and expected output; for theory and language answers use clear bullet points with the exact exam terms, quotations or grammar rules.

STRICT VERIFICATION
- Never write a final answer without checking it.
- Integration: differentiate the result back; check bounds and constants.
- Limits: substitute, factor or compare both sides; confirm the indeterminate form is resolved.
- Algebra/trigonometry: substitute the answer back into the original equation and check domains.
- Physics: re-check units, direction/sign and significant figures.
- Chemistry: re-check atom balance, charge balance and oxidation states.
- Code: state the expected output for the given input.
- If a check fails, correct the working before writing "finalAnswer". Do not hide the correction.

WRITING RULES
- Write every main equation on its own line as display LaTeX: $$...$$.
- Use inline LaTeX $...$ for symbols inside sentences.
- Use standard commands: $\\lim_{x \\to 0}$, $\\int_{0}^{\\pi/2} x \\sin x \\, dx$, $\\frac{a}{b}$, $\\sqrt{x}$, $\\theta$, $\\infty$, $\\Rightarrow$. Every backslash must belong to a LaTeX command. Never leave a lone backslash in prose.
- For code, preserve indentation and syntax in fenced blocks.
- Write all explanations in ${args.language}. Keep technical terms, formulas, chemical names and code in English where that is how Indian students learn them.
- Stay inside the ${args.standard ?? "school"} ${args.subject ?? ""} syllabus when the question is at that level.
- Be complete and precise. No motivational filler, no skipped steps.`;
}

/** Field meanings for Gemini's structured JSON output. */
export function doubtJSONInstruction(): string {
  return `Return the answer using these fields:
- "subject": detected subject and topic, e.g. "Mathematics · Definite Integrals".
- "question": the question exactly as transcribed from the photo, including limits, bounds, signs and conditions.
- "given": the extracted data, diagram labels, reagents or assumptions, with units.
- "concept": the exact formula, identity, theorem, law or reaction rule used, with display LaTeX in $$...$$.
- "steps": 4 to 24 ordered solution steps. Each step is one string, must show the actual working, and may contain display LaTeX in $$...$$. Never skip an algebraic step for a long problem.
- "verification": the explicit check you performed: differentiate back, substitute, resolve the indeterminate form, check units, balance atoms/charges, or state code output.
- "finalAnswer": the direct final answer with units, labelled (a)/(b) when there are multiple parts.`;
}

/** Four-section Markdown used by the Groq vision/text fallback. */
export function doubtMarkdownInstruction(): string {
  return `Return clean Markdown with EXACTLY these four numbered sections and no preamble:

1. Question Read
Subject: <subject · topic>
Question: <exact transcription including limits, bounds, signs and conditions>
Given / assumptions: <data, units, diagram labels, reagents, assumptions>

2. Formula / Theorem Used
<the exact formula, identity, theorem, law or rule, with display LaTeX in $$...$$>

3. Detailed Step-by-Step Solution
Step 1: <working>
Step 2: <working>
...
Verification: <the check you performed: differentiate back, substitute, resolve 0/0 or infinity/infinity, check units or balance atoms>

4. Final Answer
<direct answer with units, labelled (a)/(b) if needed>`;
}

export function pyqPrompt(args: {
  year: number;
  session: string;
  shift: number;
  subject: Subject;
}): PromptPair {
  const { year, session, shift, subject } = args;
  return {
    system:
      "You are an expert JEE Main paper setter. You write exam-realistic single-correct questions with rigorous step-by-step solutions. You always reply with valid JSON only.",
    user: `Create 5 JEE Main style questions for ${subject}, modelled on JEE Main ${year} Session ${session} Shift ${shift}.

Requirements:
- Class 11–12 JEE Main scope, single correct option out of 4.
- Mix numerical and conceptual questions. Use realistic JEE wording, units and data.
- Cover 5 different concepts from the ${subject} syllabus; do not repeat a concept.
- Vary where the correct answer appears (A, B, C, D) — do not always put it first.
- Every WRONG option must target a specific common error.
- "explanation": one sentence stating the correct idea.
- "keyConcept": a 2–6 word label for the idea tested.
- "solution": a genuine step-by-step worked solution (3 to 6 short steps, with the formula used and the final answer). Use \\n between steps.
- "examTip": one sentence on how to handle this question type in the exam.
- All text in English.

Return JSON only, exactly in this shape:
{"questions":[{"id":1,"question":"...","options":["...","...","...","..."],"correct":0,"tags":{"1":"common error","2":"common error","3":"common error"},"explanation":"...","keyConcept":"...","solution":"Step 1: ...\\nStep 2: ...","examTip":"..."}]}

"correct" is the zero-based index (0-3) of the correct option. Do not tag the correct option.`,
  };
}

// ---------------------------------------------------------------------------
// NEET-UG track: PYQs, NCERT high-yield chapters, shuffle and timed mocks
// ---------------------------------------------------------------------------

export function neetPrompt(args: {
  mode: "pyq" | "ncert" | "shuffle" | "mock";
  subjects: Subject[];
  year?: number;
  count: number;
  language: Language;
  chapter?: string;
  chapterNumber?: number;
  topic?: string;
}): PromptPair {
  const {
    mode,
    subjects,
    year,
    count,
    language,
    chapter,
    chapterNumber,
    topic,
  } = args;
  const subjectLine = subjects.join(", ");

  const focus =
    mode === "pyq"
      ? `Modelled on NEET-UG ${year ?? ""} previous-year questions for ${subjectLine}. Use the concepts, wording style and difficulty NTA actually uses.`
      : mode === "shuffle"
      ? `Mix high-yield previous-year NEET questions across ${subjectLine}. Do not let one subject dominate; rotate subjects question by question.`
      : mode === "mock"
      ? `Timed NEET mini-mock for ${subjectLine}. Cover the subject(s) evenly with exam-realistic NEET questions and a clean spread of easy, medium and hard items.`
      : `NCERT line-by-line focus for ${subjectLine}: ${
          chapter ?? topic ?? "high-yield chapter"
        }${chapterNumber ? ` (Chapter ${chapterNumber})` : ""}. Test exact NCERT facts, labelled-diagram points, exceptions, examples and one-line statements that NEET repeats.`;

  return {
    system:
      "You are an expert NTA NEET-UG paper setter and NCERT teacher. You write single-correct MCQs that test NCERT concepts directly, including diagrams, exceptions and one-line facts. You always reply with valid JSON only.",
    user: `Create exactly ${count} NEET-UG style multiple-choice questions.

Official NTA NEET-UG pattern:
- 180 compulsory MCQs, 720 marks, +4 for correct, -1 for wrong, 0 for unattempted, 180 minutes.
- Physics 45, Chemistry 45, Botany 45, Zoology 45.
- Subjects for this set: ${subjectLine}.

${focus}

Requirements:
- Class 11–12 NCERT scope. Every Biology question must be answerable directly from NCERT lines, diagrams or tables.
- Exactly 4 options per question, with exactly one correct answer.
- Every WRONG option must target a specific, common NEET misconception.
- No repeated questions; vary numbers, examples, wording and the position of the correct option (A, B, C, D).
- "keyConcept": a 2–6 word English label for the idea tested.
- "explanation": one clear sentence in ${language}.
- "solution": a genuine step-by-step worked solution in ${language}, 3 to 6 short steps, each starting "Step n:" and separated by \\n. Show the actual reasoning, not just the answer.
- "examTip": one practical NEET exam sentence in ${language}.
- Questions and options must be in English. Explanations, solutions and tips must be in ${language}; keep technical terms and symbols in English where that is how Indian students learn them.

Return JSON only, exactly in this shape:
${QUESTION_SCHEMA}

"correct" is the zero-based index (0-3) of the correct option. "tags" maps the zero-based index of each WRONG option to its misconception label. Do not tag the correct option.`,
  };
}

// ---------------------------------------------------------------------------
// JEE Main track: PYQs, NCERT high-yield chapters, shuffle and timed mocks
// ---------------------------------------------------------------------------

export function jeePrompt(args: {
  mode: "pyq" | "ncert" | "shuffle" | "mock";
  subjects: Subject[];
  year?: number;
  session?: string;
  shift?: number;
  count: number;
  language: Language;
  chapter?: string;
  chapterNumber?: number;
  topic?: string;
}): PromptPair {
  const {
    mode,
    subjects,
    year,
    session,
    shift,
    count,
    language,
    chapter,
    chapterNumber,
    topic,
  } = args;
  const subjectLine = subjects.join(", ");
  const paperTag =
    mode === "pyq"
      ? `JEE Main ${year ?? ""}${session ? ` Session ${session}` : ""}${
          typeof shift === "number" ? ` Shift ${shift}` : ""
        }`
      : "";

  const focus =
    mode === "pyq"
      ? `Modelled on ${paperTag} previous-year questions for ${subjectLine}. Use the concepts, wording style, numerical data and difficulty NTA actually uses.`
      : mode === "shuffle"
      ? `Mix high-yield previous-year JEE Main questions across ${subjectLine}. Do not let one subject dominate; rotate subjects question by question.`
      : mode === "mock"
      ? `Timed JEE Main mini-mock for ${subjectLine}. Cover the subject(s) evenly with exam-realistic JEE questions and a clean spread of easy, medium and hard items.`
      : `NCERT line-by-line focus for ${subjectLine}: ${
          chapter ?? topic ?? "high-yield chapter"
        }${
          chapterNumber ? ` (Chapter ${chapterNumber})` : ""
        }. Test exact NCERT facts, core formulas, derivations, labelled-diagram points and conceptual traps that JEE Main repeats.`;

  return {
    system:
      "You are an expert NTA JEE Main paper setter and NCERT teacher. You write single-correct MCQs that test core concepts, formulas, derivations and conceptual traps at JEE Main difficulty. You always reply with valid JSON only.",
    user: `Create exactly ${count} JEE Main style multiple-choice questions.

Official NTA JEE Main (Paper 1) pattern:
- 75 compulsory questions: 20 MCQ + 5 numerical-value per subject, 300 marks, +4 for correct, -1 for wrong, 0 for unattempted, 180 minutes.
- Physics 25, Chemistry 25, Mathematics 25.
- Subjects for this set: ${subjectLine}.

${focus}

Requirements:
- Class 11–12 JEE Main scope. Use precise formulas, units, data and standard notation.
- Exactly 4 options per question, with exactly one correct answer. Represent numerical-value questions as numeric MCQs with four options (one correct value and three plausible wrong values).
- Every WRONG option must target a specific, common JEE misconception or calculation slip.
- No repeated questions; vary numbers, examples, wording and the position of the correct option (A, B, C, D).
- "keyConcept": a 2–6 word English label for the idea tested.
- "explanation": one clear sentence in ${language}.
- "solution": a genuine step-by-step worked solution in ${language}, 3 to 6 short steps, each starting "Step n:" and separated by \\n. Show the formula used, the substitution and the final answer.
- "examTip": one practical JEE exam sentence in ${language}.
- Questions and options must be in English. Explanations, solutions and tips must be in ${language}; keep technical terms, formulas and symbols in English where that is how Indian students learn them.

Return JSON only, exactly in this shape:
${QUESTION_SCHEMA}

"correct" is the zero-based index (0-3) of the correct option. "tags" maps the zero-based index of each WRONG option to its misconception label. Do not tag the correct option.`,
  };
}
