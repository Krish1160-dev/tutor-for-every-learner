"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/Shell";
import { StudyHub } from "@/components/StudyHub";
import { LearnScreen } from "@/components/LearnScreen";
import { DiagnosticScreen } from "@/components/DiagnosticScreen";
import { MockExamScreen } from "@/components/MockExamScreen";
import { ReviewScreen } from "@/components/ReviewScreen";
import { ProofScreen } from "@/components/ProofScreen";
import { ResultsScreen } from "@/components/ResultsScreen";
import { cloneQuestions, findPresetById } from "@/lib/presets";
import { postJSON } from "@/lib/client";
import { chapterHref } from "@/lib/slug";
import { saveDiagnosticScore } from "@/lib/supabase/scores";
import {
  apiConfig,
  isJee,
  isLanguage,
  isNeet,
  isStandard,
  isSubject,
  normalizeConfig,
  type Confidence,
  type ConfidenceEntry,
  type JudgeResult,
  type Lesson,
  type Preset,
  type Question,
  type StudyConfig,
  type TutorTurn,
} from "@/lib/types";

type Stage =
  | "start"
  | "learn"
  | "diagnostic"
  | "review"
  | "proof"
  | "results";

const SESSION_KEY = "tutor-session-v3";

const DEFAULT_CONFIG: StudyConfig = {
  standard: "Class 10",
  subject: "Science",
  language: "English",
  topic: "",
};

export default function Page() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [stage, setStage] = useState<Stage>("start");
  const [config, setConfig] = useState<StudyConfig>(DEFAULT_CONFIG);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [diagnostic, setDiagnostic] = useState<Question[]>([]);
  const [diagIndex, setDiagIndex] = useState(0);
  const [diagAnswers, setDiagAnswers] = useState<number[]>([]);
  const [diagConfidence, setDiagConfidence] = useState<ConfidenceEntry[]>([]);
  const [beforeScore, setBeforeScore] = useState<number | null>(null);
  const [wrongTags, setWrongTags] = useState<string[]>([]);
  const [weakest, setWeakest] = useState("");
  const [isStretch, setIsStretch] = useState(false);
  const [tutor, setTutor] = useState<TutorTurn | null>(null);
  const [tutorAttempt, setTutorAttempt] = useState(1);
  const [tutorExplanations, setTutorExplanations] = useState<string[]>([]);
  const [judge, setJudge] = useState<JudgeResult | null>(null);
  const [reply, setReply] = useState("");
  const [proof, setProof] = useState<Question[]>([]);
  const [proofIndex, setProofIndex] = useState(0);
  const [proofAnswers, setProofAnswers] = useState<number[]>([]);
  const [proofConfidence, setProofConfidence] = useState<ConfidenceEntry[]>([]);
  const [afterScore, setAfterScore] = useState<number | null>(null);
  const [usedPresetId, setUsedPresetId] = useState<string | null>(null);
  const [entry, setEntry] = useState<"hub" | "chapter">("hub");
  const [mockDeadline, setMockDeadline] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const savedRef = useRef<string | null>(null);
  const stageRef = useRef<Stage>("start");

  const moveTo = useCallback((next: Stage) => {
    stageRef.current = next;
    setStage(next);
  }, []);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // ---- restore a previous session -------------------------------------
  useEffect(() => {
    let restored: StudyConfig | null = null;
    let restoredStage: Stage | null = null;

    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === "object") {
          const nextConfig = normalizeConfig(s.config);
          restored = nextConfig;
          setConfig(nextConfig);
          setLesson(s.lesson ?? null);
          setDiagnostic(Array.isArray(s.diagnostic) ? s.diagnostic : []);
          setDiagIndex(Number(s.diagIndex) || 0);
          setDiagAnswers(Array.isArray(s.diagAnswers) ? s.diagAnswers : []);
          setDiagConfidence(
            Array.isArray(s.diagConfidence) ? s.diagConfidence : []
          );
          setBeforeScore(
            typeof s.beforeScore === "number" ? s.beforeScore : null
          );
          setWrongTags(Array.isArray(s.wrongTags) ? s.wrongTags : []);
          setWeakest(typeof s.weakest === "string" ? s.weakest : "");
          setIsStretch(Boolean(s.isStretch));
          setTutor(s.tutor ?? null);
          setTutorAttempt(Number(s.tutorAttempt) || 1);
          setTutorExplanations(
            Array.isArray(s.tutorExplanations) ? s.tutorExplanations : []
          );
          setJudge(s.judge ?? null);
          setReply(typeof s.reply === "string" ? s.reply : "");
          setProof(Array.isArray(s.proof) ? s.proof : []);
          setProofIndex(Number(s.proofIndex) || 0);
          setProofAnswers(
            Array.isArray(s.proofAnswers) ? s.proofAnswers : []
          );
          setProofConfidence(
            Array.isArray(s.proofConfidence) ? s.proofConfidence : []
          );
          setAfterScore(
            typeof s.afterScore === "number" ? s.afterScore : null
          );
          setUsedPresetId(
            typeof s.usedPresetId === "string" ? s.usedPresetId : null
          );
          setEntry(s.entry === "chapter" ? "chapter" : "hub");
          setMockDeadline(
            typeof s.mockDeadline === "number" ? s.mockDeadline : null
          );

          const hasDiag =
            Array.isArray(s.diagnostic) && s.diagnostic.length > 0;
          const hasProof = Array.isArray(s.proof) && s.proof.length > 0;

          let safeStage: Stage =
            s.stage === "tutor" ? "review" : s.stage ?? "start";

          if (
            !["start", "learn", "diagnostic", "review", "proof", "results"].includes(
              safeStage
            )
          ) {
            safeStage = "start";
          }
          if (
            safeStage === "learn" &&
            !s.lesson &&
            !hasDiag &&
            !nextConfig.topic.trim() &&
            !nextConfig.chapter
          ) {
            safeStage = "start";
          }
          if (safeStage === "diagnostic" && !hasDiag) safeStage = "learn";
          if (
            safeStage === "review" &&
            (typeof s.beforeScore !== "number" || !hasDiag)
          ) {
            safeStage = hasDiag ? "diagnostic" : "learn";
          }
          if (safeStage === "proof" && !hasProof) {
            safeStage =
              typeof s.beforeScore === "number" ? "review" : "diagnostic";
          }
          if (
            safeStage === "results" &&
            typeof s.afterScore !== "number"
          ) {
            safeStage = hasProof ? "proof" : "review";
          }

          moveTo(safeStage);
          restoredStage = safeStage;
        }
      }
    } catch {
      // ignore corrupt storage
    }

    // The chapter reader's "Go to previous page" carries the browsing context
    // back, so the hub reopens on the same class, subject and language.
    // Those params always mean "show the hub", even if an older run is saved.
    try {
      const params = new URLSearchParams(window.location.search);
      const std = params.get("standard");
      const subj = params.get("subject");
      const lang = params.get("lang");
      const fromChapter = Boolean(std || subj || lang);

      if (fromChapter || !restoredStage || restoredStage === "start") {
        if (isStandard(std) || isSubject(subj) || isLanguage(lang)) {
          const base = restored ?? DEFAULT_CONFIG;
          setConfig(
            normalizeConfig({
              ...base,
              standard: isStandard(std) ? std : base.standard,
              subject: isSubject(subj) ? subj : base.subject,
              language: isLanguage(lang) ? lang : base.language,
            })
          );
        }
        if (fromChapter) moveTo("start");
        // Keep the hub URL clean; the practice deep link still needs its query.
        if (fromChapter && params.get("practice") !== "1") {
          window.history.replaceState({}, "", "/");
        }
      }
    } catch {
      // ignore malformed query strings
    }

    setHydrated(true);
  }, [moveTo]);

  // ---- persist the session --------------------------------------------
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          stage,
          config,
          lesson,
          diagnostic,
          diagIndex,
          diagAnswers,
          diagConfidence,
          beforeScore,
          wrongTags,
          weakest,
          isStretch,
          tutor,
          tutorAttempt,
          tutorExplanations,
          judge,
          reply,
          proof,
          proofIndex,
          proofAnswers,
          proofConfidence,
          afterScore,
          usedPresetId,
          entry,
          mockDeadline,
        })
      );
    } catch {
      // storage may be full or blocked
    }
  }, [
    hydrated,
    stage,
    config,
    lesson,
    diagnostic,
    diagIndex,
    diagAnswers,
    diagConfidence,
    beforeScore,
    wrongTags,
    weakest,
    isStretch,
    tutor,
    tutorAttempt,
    tutorExplanations,
    judge,
    reply,
    proof,
    proofIndex,
    proofAnswers,
    proofConfidence,
    afterScore,
    usedPresetId,
    entry,
    mockDeadline,
  ]);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    moveTo("start");
    setLesson(null);
    setDiagnostic([]);
    setDiagIndex(0);
    setDiagAnswers([]);
    setDiagConfidence([]);
    setBeforeScore(null);
    setWrongTags([]);
    setWeakest("");
    setIsStretch(false);
    setTutor(null);
    setTutorAttempt(1);
    setTutorExplanations([]);
    setJudge(null);
    setReply("");
    setProof([]);
    setProofIndex(0);
    setProofAnswers([]);
    setProofConfidence([]);
    setAfterScore(null);
    setUsedPresetId(null);
    setEntry("hub");
    setMockDeadline(null);
    setLoading(false);
    setError(null);
    setTutorLoading(false);
    setTutorError(null);
  }, [moveTo]);

  // ---- "Go to previous page" ------------------------------------------
  // Only the stage changes: class, subject, language, topic, the before score
  // and the misconception tags all stay exactly as they were.
  const backToStart = useCallback(() => {
    setError(null);
    setLoading(false);
    moveTo("start");
  }, [moveTo]);

  const backFromLearn = useCallback(() => {
    if (entry === "chapter" && config.chapter) {
      // A chapter practice run returns to the chapter it came from.
      router.push(
        chapterHref({
          standard: config.standard,
          subject: config.subject,
          chapter: config.chapter,
          chapterNumber: config.chapterNumber,
          language: config.language,
        })
      );
      return;
    }
    backToStart();
  }, [entry, config, router, backToStart]);

  const backFromDiagnostic = useCallback(() => {
    setError(null);
    setLoading(false);
    moveTo("learn");
  }, [moveTo]);

  const backFromReview = useCallback(() => {
    setError(null);
    setTutorError(null);
    moveTo("diagnostic");
  }, [moveTo]);

  const backFromProof = useCallback(() => {
    setError(null);
    setLoading(false);
    moveTo("review");
  }, [moveTo]);

  const backFromResults = useCallback(() => {
    setError(null);
    moveTo("review");
  }, [moveTo]);

  // ---- step 2: load the lesson ----------------------------------------
  const loadLesson = useCallback(async (target: StudyConfig) => {
    setError(null);
    setLoading(true);
    try {
      const data = await postJSON<{ lesson: Lesson }>(
        "/api/lesson",
        apiConfig(target)
      );
      if (stageRef.current !== "learn") return;
      setLesson(data.lesson);
    } catch (e) {
      if (stageRef.current !== "learn") return;
      setError(
        e instanceof Error
          ? e.message
          : "The lesson could not be prepared right now."
      );
    } finally {
      if (stageRef.current === "learn") setLoading(false);
    }
  }, []);

  // A restored "learn" stage may not have its lesson yet (for example, the
  // page was closed while it was loading). Fetch it once, without a loop.
  useEffect(() => {
    if (!hydrated || stage !== "learn" || lesson || loading || error) return;
    const preset = findPresetById(usedPresetId);
    if (preset?.lesson) {
      setLesson(preset.lesson);
      return;
    }
    if (!config.topic.trim() && !config.chapter) return;
    void loadLesson(config);
  }, [
    hydrated,
    stage,
    lesson,
    loading,
    error,
    usedPresetId,
    config,
    loadLesson,
  ]);

  // ---- start a new run (lands on Learn & Explain) ----------------------
  const start = useCallback(
    async (
      nextConfig: StudyConfig,
      preset?: Preset,
      origin: "hub" | "chapter" = "hub"
    ) => {
      setError(null);
      setConfig(nextConfig);
      setEntry(origin);
      setLesson(null);
      setDiagnostic([]);
      setDiagIndex(0);
      setDiagAnswers([]);
    setDiagConfidence([]);
      setBeforeScore(null);
      setWrongTags([]);
      setWeakest("");
      setIsStretch(false);
      setTutor(null);
      setTutorAttempt(1);
      setTutorExplanations([]);
      setJudge(null);
      setReply("");
      setProof([]);
      setProofIndex(0);
      setProofAnswers([]);
    setProofConfidence([]);
      setAfterScore(null);
      setTutorLoading(false);
      setTutorError(null);
      setUsedPresetId(preset?.id ?? null);
      setMockDeadline(null);

      moveTo("learn");

      if (preset) {
        setLesson(preset.lesson);
        setDiagnostic(cloneQuestions(preset.diagnostic));
        return;
      }

      await loadLesson(nextConfig);
    },
    [loadLesson, moveTo]
  );

  // ---- step 3: diagnostic ---------------------------------------------
  const startDiagnostic = useCallback(async () => {
    setError(null);

    if (diagnostic.length > 0) {
      moveTo(beforeScore !== null ? "review" : "diagnostic");
      return;
    }

    moveTo("diagnostic");
    setLoading(true);
    setMockDeadline(null);

    try {
      const neetMode =
        config.neet?.mode ?? (isNeet(config.standard) ? "ncert" : undefined);
      const jeeMode =
        config.jee?.mode ?? (isJee(config.standard) ? "ncert" : undefined);

      const data = neetMode
        ? await postJSON<{ questions: Question[] }>("/api/neet", {
            mode: neetMode,
            subjects: config.neet?.subjects ?? [config.subject],
            year: config.neet?.year,
            questionCount: config.neet?.questionCount,
            language: config.language,
            chapter: config.chapter,
            chapterNumber: config.chapterNumber,
            topic: config.topic,
          })
        : jeeMode
        ? await postJSON<{ questions: Question[] }>("/api/jee", {
            mode: jeeMode,
            subjects: config.jee?.subjects ?? [config.subject],
            year: config.jee?.year,
            session: config.jee?.session,
            shift: config.jee?.shift,
            questionCount: config.jee?.questionCount,
            language: config.language,
            chapter: config.chapter,
            chapterNumber: config.chapterNumber,
            topic: config.topic,
          })
        : config.pyq
        ? await postJSON<{ questions: Question[] }>("/api/pyq", {
            year: config.pyq.year,
            session: config.pyq.session,
            shift: config.pyq.shift,
            subject: config.pyq.subject,
          })
        : await postJSON<{ questions: Question[] }>(
            "/api/diagnostic",
            apiConfig(config)
          );

      if (stageRef.current !== "diagnostic") return;
      setDiagnostic(data.questions);
      const mockMinutes =
        config.neet?.mode === "mock"
          ? config.neet.minutes ?? config.neet.questionCount ?? 15
          : config.jee?.mode === "mock"
          ? config.jee.minutes ?? config.jee.questionCount ?? 30
          : null;
      setMockDeadline(
        mockMinutes === null ? null : Date.now() + mockMinutes * 60000
      );
    } catch (e) {
      if (stageRef.current !== "diagnostic") return;
      setError(
        e instanceof Error ? e.message : "Something went wrong."
      );
    } finally {
      if (stageRef.current === "diagnostic") setLoading(false);
    }
  }, [diagnostic.length, beforeScore, config, moveTo]);

  // ---- deep link from a chapter page: /?practice=1&... -----------------
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("practice") !== "1") return;

    const standard = params.get("standard");
    const subject = params.get("subject");
    const chapter = params.get("chapter") ?? "";
    const lang = params.get("lang");
    const num = Number(params.get("num"));

    if (!isStandard(standard) || !isSubject(subject) || !chapter) return;

    // Clear the query so a refresh does not silently restart the loop.
    window.history.replaceState({}, "", "/");

    void start(
      {
        standard,
        subject,
        language: isLanguage(lang) ? lang : "English",
        topic: chapter,
        chapter,
        chapterNumber: Number.isFinite(num) && num > 0 ? num : undefined,
        neet: isNeet(standard)
          ? { mode: "ncert", subjects: [subject] }
          : undefined,
        jee: isJee(standard)
          ? { mode: "ncert", subjects: [subject] }
          : undefined,
      },
      undefined,
      "chapter"
    );
  }, [hydrated, start]);

  // ---- persist a finished result for signed-in students ----------------
  useEffect(() => {
    if (stage !== "results") return;
    if (beforeScore === null || afterScore === null) return;

    const signature = [
      config.standard,
      config.subject,
      config.chapter ?? config.topic,
      beforeScore,
      afterScore,
      diagnostic.length,
    ].join("|");

    if (savedRef.current === signature) return;
    savedRef.current = signature;

    void saveDiagnosticScore({
      standard: config.standard,
      subject: config.subject,
      language: config.language,
      chapter: config.chapter,
      topic: config.topic,
      beforeScore,
      afterScore,
      total: diagnostic.length,
    });
  }, [stage, beforeScore, afterScore, config, diagnostic.length]);

  // ---- diagnostic answers ---------------------------------------------
  const finalizeDiagnostic = useCallback(
    (answers: number[]) => {
      const score = diagnostic.reduce(
        (acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0),
        0
      );
      const tags: string[] = [];
      diagnostic.forEach((q, i) => {
        const chosen = answers[i];
        // -1 means skipped: no points, and no wrong-option misconception.
        if (typeof chosen !== "number" || chosen < 0) return;
        if (chosen === q.correct) return;
        const tag = q.tags[String(chosen)];
        if (tag) tags.push(tag);
      });
      setBeforeScore(score);
      setWrongTags(tags);
      const picked = pickWeakest(
        tags,
        diagnostic,
        answers.some((a) => a >= 0)
      );
      setWeakest(picked.weakest);
      setIsStretch(picked.isStretch);

      // A fresh review starts a fresh tutor check.
      setTutor(null);
      setTutorAttempt(1);
      setTutorExplanations([]);
      setJudge(null);
      setReply("");
      setTutorError(null);

      moveTo("review");
    },
    [diagnostic, moveTo]
  );

  const answerDiagnostic = useCallback(
    (choice: number, confidence: Confidence = "sure") => {
      if (beforeScore !== null) return;
      const index = diagAnswers.length;
      const current = diagnostic[index];
      const answers = [...diagAnswers, choice];
      const nextConfidence = [
        ...diagConfidence,
        {
          questionId: current?.id ?? index,
          isCorrect:
            choice >= 0 && current ? choice === current.correct : false,
          confidence,
        },
      ];
      setDiagAnswers(answers);
      setDiagConfidence(nextConfidence);

      if (answers.length >= diagnostic.length) {
        finalizeDiagnostic(answers);
      } else {
        setDiagIndex((i) => i + 1);
      }
    },
    [beforeScore, diagAnswers, diagConfidence, diagnostic, finalizeDiagnostic]
  );

  // Skipping records -1: unanswered, zero points, no false misconception tag.
  const skipDiagnostic = useCallback(
    () => answerDiagnostic(-1),
    [answerDiagnostic]
  );

  // Timed NEET mini-mock: when the clock hits zero, every remaining question is
  // auto-skipped (NTA gives 0 for unattempted) and the review opens.
  const timeUpDiagnostic = useCallback(() => {
    if (beforeScore !== null) return;
    const remaining = diagnostic.length - diagAnswers.length;
    if (remaining <= 0) return;
    const answers = [...diagAnswers];
    const confidence = [...diagConfidence];
    for (let i = diagAnswers.length; i < diagnostic.length; i++) {
      const q = diagnostic[i];
      answers.push(-1);
      confidence.push({
        questionId: q.id,
        isCorrect: false,
        confidence: "sure",
      });
    }
    setDiagAnswers(answers);
    setDiagConfidence(confidence);
    setDiagIndex(diagnostic.length - 1);
    finalizeDiagnostic(answers);
  }, [
    beforeScore,
    diagnostic,
    diagAnswers,
    diagConfidence,
    finalizeDiagnostic,
  ]);

  // Exam-style mock: the MockExamScreen collects every answer (with -1 for
  // skipped) and submits once, early or at 0:00.
  const submitMock = useCallback(
    (answers: number[], confidences: Confidence[]) => {
      if (beforeScore !== null) return;
      const entries: ConfidenceEntry[] = diagnostic.map((q, i) => ({
        questionId: q.id,
        isCorrect: answers[i] === q.correct,
        confidence: confidences[i] ?? "sure",
      }));
      setDiagAnswers(answers);
      setDiagConfidence(entries);
      setDiagIndex(Math.max(0, diagnostic.length - 1));
      finalizeDiagnostic(answers);
    },
    [beforeScore, diagnostic, finalizeDiagnostic]
  );

  const isMock =
    config.neet?.mode === "mock" || config.jee?.mode === "mock";

  // ---- step 4: tutor check (optional, auto-starts with the review) -----
  const loadTutor = useCallback(
    async (mistake: string) => {
      setTutorError(null);
      setTutorLoading(true);
      try {
        const turn = await postJSON<TutorTurn>("/api/tutor", {
          ...apiConfig(config),
          mistake,
          attempt: 1,
          previous: [],
        });
        if (stageRef.current !== "review") return;
        setTutor(turn);
        setTutorAttempt(1);
        setTutorExplanations([]);
        setJudge(null);
        setReply("");
      } catch (e) {
        if (stageRef.current !== "review") return;
        setTutorError(
          e instanceof Error
            ? e.message
            : "The tutor could not explain this right now."
        );
      } finally {
        setTutorLoading(false);
      }
    },
    [config]
  );

  useEffect(() => {
    if (stage !== "review" || beforeScore === null) return;
    if (tutor || tutorLoading || tutorError) return;
    void loadTutor(weakest);
  }, [
    stage,
    beforeScore,
    tutor,
    tutorLoading,
    tutorError,
    weakest,
    loadTutor,
  ]);

  const submitReply = useCallback(
    async (text: string) => {
      if (!tutor) return;
      setTutorError(null);
      setTutorLoading(true);
      setReply(text);
      setJudge(null);
      try {
        const result = await postJSON<JudgeResult>("/api/judge", {
          checkQuestion: tutor.checkQuestion,
          correctIdea: tutor.correctIdea,
          reply: text,
          language: config.language,
        });
        if (stageRef.current !== "review") return;
        setJudge(result);
      } catch (e) {
        if (stageRef.current !== "review") return;
        setTutorError(
          e instanceof Error ? e.message : "Could not check your answer."
        );
      } finally {
        setTutorLoading(false);
      }
    },
    [tutor, config.language]
  );

  const retryExplanation = useCallback(async () => {
    if (!tutor) return;
    const attempt = Math.min(tutorAttempt + 1, 3);
    const previous = [...tutorExplanations, tutor.explanation];
    setTutorError(null);
    setTutorLoading(true);
    setJudge(null);
    setReply("");
    setTutor(null);
    setTutorAttempt(attempt);
    setTutorExplanations(previous);
    try {
      const turn = await postJSON<TutorTurn>("/api/tutor", {
        ...apiConfig(config),
        mistake: weakest,
        attempt,
        previous,
      });
      if (stageRef.current !== "review") return;
      setTutor(turn);
    } catch (e) {
      if (stageRef.current !== "review") return;
      setTutorError(
        e instanceof Error ? e.message : "Could not re-explain right now."
      );
    } finally {
      setTutorLoading(false);
    }
  }, [tutor, tutorAttempt, tutorExplanations, config, weakest]);

  const retryTutor = useCallback(() => {
    setTutorError(null);
    void loadTutor(weakest);
  }, [loadTutor, weakest]);

  // ---- step 5: proof ---------------------------------------------------
  const startProof = useCallback(async () => {
    setError(null);

    if (afterScore !== null) {
      // Coming back after results: rerun the same retest from Q1.
      setProofAnswers([]);
      setProofConfidence([]);
      setProofIndex(0);
      setAfterScore(null);
      moveTo("proof");
      return;
    }

    if (proof.length > 0) {
      // Resume an in-progress retest instead of replacing its questions.
      moveTo("proof");
      return;
    }

    moveTo("proof");

    const preset = findPresetById(usedPresetId);
    if (preset) {
      setProof(cloneQuestions(preset.proof));
      return;
    }

    setLoading(true);
    try {
      const data = await postJSON<{ questions: Question[] }>("/api/proof", {
        ...apiConfig(config),
        neet: Boolean(config.neet) || isNeet(config.standard),
        jee: Boolean(config.jee) || isJee(config.standard),
        diagnostic: diagnostic.map((q) => ({
          question: q.question,
          explanation: q.explanation,
        })),
      });
      if (stageRef.current !== "proof") return;
      setProof(data.questions);
    } catch (e) {
      if (stageRef.current !== "proof") return;
      setError(
        e instanceof Error
          ? e.message
          : "Could not build the retest right now."
      );
    } finally {
      if (stageRef.current === "proof") setLoading(false);
    }
  }, [afterScore, proof.length, usedPresetId, config, diagnostic, moveTo]);

  const answerProof = useCallback(
    (choice: number, confidence: Confidence = "sure") => {
      if (afterScore !== null) return;
      const index = proofAnswers.length;
      const current = proof[index];
      const answers = [...proofAnswers, choice];
      setProofAnswers(answers);
      setProofConfidence([
        ...proofConfidence,
        {
          questionId: current?.id ?? index,
          isCorrect: choice >= 0 && current ? choice === current.correct : false,
          confidence,
        },
      ]);

      if (answers.length >= proof.length) {
        const score = proof.reduce(
          (acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0),
          0
        );
        setAfterScore(score);
        moveTo("results");
      } else {
        setProofIndex((i) => i + 1);
      }
    },
    [afterScore, proofAnswers, proofConfidence, proof, moveTo]
  );

  const skipProof = useCallback(() => answerProof(-1), [answerProof]);

  // ---- derived: which gaps were fixed / are still open ----------------
  // A skipped diagnostic question is no evidence either way, so it is left out
  // of both lists instead of inventing a misconception the student never chose.
  const fixed: string[] = [];
  const stillWorking: string[] = [];
  diagnostic.forEach((q, i) => {
    const chosen = diagAnswers[i];
    if (typeof chosen !== "number" || chosen < 0) return;
    if (chosen === q.correct) return;
    const tag = q.tags[String(chosen)] || "a misconception";
    const proofQ = proof[i];
    const proofRight = proofQ ? proofAnswers[i] === proofQ.correct : false;
    if (proofRight) fixed.push(tag);
    else stillWorking.push(tag);
  });

  const step =
    stage === "start"
      ? 1
      : stage === "learn"
      ? 2
      : stage === "diagnostic"
      ? 3
      : stage === "review"
      ? 4
      : 5;

  const replay = useCallback(() => {
    const preset = findPresetById(usedPresetId);
    start(config, preset, entry);
  }, [usedPresetId, config, entry, start]);

  if (!hydrated) {
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-slate-400">
        Loading…
      </div>
    );
  }

  return (
    <Shell
      step={step}
      dense={stage === "review"}
      onReset={stage !== "start" ? reset : undefined}
      onBack={
        stage === "start"
          ? undefined
          : stage === "learn"
          ? backFromLearn
          : stage === "diagnostic"
          ? backFromDiagnostic
          : stage === "review"
          ? backFromReview
          : stage === "proof"
          ? backFromProof
          : backFromResults
      }
    >
      {stage === "start" && (
        <StudyHub
          defaultConfig={config}
          loading={loading}
          error={error}
          onStart={start}
        />
      )}

      {stage === "learn" && (
        <LearnScreen
          config={config}
          lesson={lesson}
          loading={loading}
          error={error}
          onRetry={() => void loadLesson(config)}
          onStartDiagnostic={startDiagnostic}
          onSkip={startDiagnostic}
        />
      )}

      {stage === "diagnostic" &&
        (isMock && diagnostic.length > 0 && beforeScore === null ? (
          <MockExamScreen
            key={`mock-${config.subject}-${diagnostic.length}-${config.topic}`}
            config={config}
            questions={diagnostic}
            deadline={mockDeadline ?? Date.now()}
            onSubmit={submitMock}
          />
        ) : (
          <DiagnosticScreen
            config={config}
            questions={diagnostic}
            index={diagIndex}
            beforeScore={beforeScore}
            loading={loading}
            error={error}
            onAnswer={answerDiagnostic}
            onSkip={skipDiagnostic}
            onReview={() => moveTo("review")}
            onRetry={startDiagnostic}
            mockDeadline={isMock ? mockDeadline : null}
            onTimeUp={timeUpDiagnostic}
          />
        ))}

      {stage === "review" && beforeScore !== null && (
        <ReviewScreen
          config={config}
          questions={diagnostic}
          answers={diagAnswers}
          beforeScore={beforeScore}
          weakest={weakest}
          isStretch={isStretch}
          tutor={tutor}
          attempt={tutorAttempt}
          judge={judge}
          tutorLoading={tutorLoading}
          tutorError={tutorError}
          onSubmitReply={submitReply}
          onRetryExplanation={retryExplanation}
          onRetryTutor={retryTutor}
          onSkipToProof={startProof}
        />
      )}

      {stage === "proof" && (
        <ProofScreen
          config={config}
          questions={proof}
          index={proofIndex}
          loading={loading}
          error={error}
          onAnswer={answerProof}
          onSkip={skipProof}
          onRetry={startProof}
        />
      )}

      {stage === "results" && (
        <ResultsScreen
          config={config}
          beforeScore={beforeScore ?? 0}
          afterScore={afterScore ?? 0}
          total={diagnostic.length}
          fixed={fixed}
          stillWorking={stillWorking}
          diagnostic={diagnostic}
          diagAnswers={diagAnswers}
          proof={proof}
          proofAnswers={proofAnswers}
          proofConfidence={proofConfidence}
          onRestart={reset}
          onReplay={replay}
        />
      )}
    </Shell>
  );
}

function pickWeakest(
  tags: string[],
  qs: Question[],
  attempted: boolean
): { weakest: string; isStretch: boolean } {
  if (tags.length === 0) {
    // Only borrow a concept from a question if the student actually answered:
    // an all-skipped diagnostic must not invent a misconception.
    if (attempted) {
      for (const q of [...qs].reverse()) {
        const first = Object.values(q.tags)[0];
        if (first) return { weakest: first, isStretch: true };
      }
    }
    return {
      weakest: "applying the core idea to a new situation",
      isStretch: true,
    };
  }

  const counts = new Map<string, number>();
  for (const t of tags) counts.set(t, (counts.get(t) ?? 0) + 1);

  let best = tags[0];
  let bestCount = -1;
  for (const [t, c] of counts) {
    if (c > bestCount) {
      best = t;
      bestCount = c;
    }
  }
  return { weakest: best, isStretch: false };
}
