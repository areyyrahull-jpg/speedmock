// services/usePractice.js - WIRED TO YOUR SUPABASE SCHEMA
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../services/supabaseClient";
import { useGoal } from "../context/GoalContext"; // ← adjust path to match your project structure

/**
 * Resolves an exam code like "cgl" or "ssc-cgl" → actual UUID from exams table.
 * Caches in memory so repeated calls don't hit the DB.
 */
// Hardcoded exam code → UUID map (from your Supabase exams table)
// No DB query needed — these UUIDs never change
const EXAM_UUID_MAP = {
  "cgl":    "e529465e-8b5c-4246-b5a8-450776867dbb",
  "chsl":   "6ccd898f-7cbc-4292-abd0-47a4a6c2b7d0",
  "cpo":    "545ba185-42d0-4295-895e-91931e198c6a",
  "mts":    "977e9c47-04f1-4f9d-b453-619b13a286c1",
  "gd":     "ad11c111-d4dd-4e43-973b-bc12f53fc6e1",
  "ntpc":   "4c7c3f8b-471e-4df8-951c-6ea04c16efac",
  "groupd": "03a2b7f0-e6c0-497d-b299-0c71666a53d4",
  "alp":    "281117c7-4878-4a98-8746-54931b11c6bc",
  "je":     "b336a62d-223f-44fd-b388-190d97d206ba",
};
// Add this near the top of usePractice.js, below EXAM_UUID_MAP
const SUBJECT_CODE_ALIAS = {
  "qa":        "QUANT",
  "quant":     "QUANT",
  "maths":     "QUANT",
  "math":      "QUANT",
  "reasoning": "REASONING",
  "gi":        "REASONING",
  "english":   "ENGLISH",
  "eng":       "ENGLISH",
  "ga":        "GA",
  "gk":        "GA",
  "gen_sci":   "GEN_SCI",
};

function resolveSubjectCode(code) {
  if (!code) return null;
  const lower = code.toLowerCase();
  return SUBJECT_CODE_ALIAS[lower] || code.toUpperCase();
}

function resolveExamUuid(examId) {
  if (!examId) return null;
  // Already a UUID
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(examId)) return examId;
  const uuid = EXAM_UUID_MAP[examId.toLowerCase()];
  if (!uuid) throw new Error(`Unknown exam code: ${examId}`);
  return uuid;
}

// ─────────────────────────────────────────────────────────────────────────────
// Supabase returns at most 1000 rows per request, so any "fetch rows then count
// them" logic silently caps at 1000. These two helpers give real numbers:
//   countRows()  → exact count via HEAD request (no rows transferred)
//   fetchAll()   → every row, pages fetched in parallel after the first
// ─────────────────────────────────────────────────────────────────────────────
const PAGE = 1000;

async function countRows(query) {
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

/** `build()` must return a FRESH query created with select(cols, { count: "exact" }) and a stable .order(). */
async function fetchAll(build) {
  const first = await build().range(0, PAGE - 1);
  if (first.error) throw first.error;
  const rows = [...(first.data || [])];
  const total = first.count ?? rows.length;
  if (total > PAGE) {
    const pages = [];
    for (let from = PAGE; from < total; from += PAGE) pages.push(build().range(from, from + PAGE - 1));
    const results = await Promise.all(pages);
    for (const r of results) {
      if (r.error) throw r.error;
      rows.push(...(r.data || []));
    }
  }
  return rows;
}

/**
 * Admin screens save tiers as "TIER_1"/"TIER_2"; older rows may be "Tier-1".
 * Match every spelling so Tier 1 and Tier 2 really separate. tier IS NULL = both tiers.
 */
const tierOrFilter = (tier) => {
  const n = String(tier).replace(/\D/g, "");
  const level = n === "1" ? ["UNDERGRADUATE", "Undergraduate"] : ["GRADUATE", "Graduate"]; // RRB NTPC wording
  const names = [`TIER_${n}`, `Tier-${n}`, `Tier_${n}`, `Tier ${n}`, `TIER-${n}`, `tier_${n}`, n, ...level];
  return `tier.is.null,tier.in.(${names.map((x) => `"${x}"`).join(",")})`;
};

const getUser = () => {
  try { return JSON.parse(localStorage.getItem("speedmock_user")); } catch { return null; }
};

/**
 * Fetch subjects for an exam from your database
 */
export function useSubjects(examId) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!examId) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const examUuid = resolveExamUuid(examId);

        const { data: subjectsData, error: subjectsError } = await supabase
          .from("subjects")
          .select("id, subject_code, subject_name, marks, display_order")
          .eq("exam_id", examUuid)
          .order("display_order", { ascending: true });
        if (subjectsError) throw subjectsError;

        // Exact PUBLISHED question + topic counts per subject, all in parallel
        const counts = await Promise.all(
          subjectsData.map(async (s) => {
            const [questions, topics] = await Promise.all([
              countRows(
                supabase.from("questions").select("id", { count: "exact", head: true })
                  .eq("subject_id", s.id).eq("status", "PUBLISHED")
              ),
              countRows(
                supabase.from("topics").select("id", { count: "exact", head: true })
                  .eq("subject_id", s.id)
              ),
            ]);
            return [s.id, { questions, topics }];
          })
        );
        const countBySubject = Object.fromEntries(counts);

        if (cancelled) return;
        setSubjects(
          subjectsData.map((s) => ({
            id: s.id,
            code: s.subject_code,
            name: s.subject_name,
            marks: s.marks,
            question_count: countBySubject[s.id]?.questions ?? 0,
            topic_count: countBySubject[s.id]?.topics ?? 0,
            display_order: s.display_order,
          }))
        );
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [examId]);

  return { subjects, loading, error };
}

/**
 * Fetch topics for a subject from your database.
 * `tier` ("1" | "2" | null) filters which questions count toward each topic's
 * totals — a question with tier IS NULL applies to both tiers.
 */
export function useTopics(examId, subjectCode, tier = null) {
  const [subject, setSubject] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!examId || !subjectCode) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const examUuid = resolveExamUuid(examId);

        const { data: subjectData, error: subjectError } = await supabase
          .from("subjects")
          .select("id, subject_name, subject_code, marks")
          .eq("exam_id", examUuid)
          .eq("subject_code", resolveSubjectCode(subjectCode))
          .single();
        if (subjectError) throw subjectError;

        const { data: topicsData, error: topicsError } = await supabase
          .from("topics")
          .select("id, topic_name, topic_code, display_order")
          .eq("subject_id", subjectData.id)
          .order("display_order", { ascending: true });
        if (topicsError) throw topicsError;

        const topicIds = topicsData.map((t) => t.id);
        const user = getUser();

        // ALL published questions for the subject (paged — not capped at 1000),
        // filtered server-side to the selected tier (tier IS NULL = both tiers).
        const questionsPromise = fetchAll(() => {
          let q = supabase
            .from("questions")
            .select("id, topic_id", { count: "exact" })
            .eq("subject_id", subjectData.id)
            .eq("status", "PUBLISHED");
          if (tier) q = q.or(tierOrFilter(tier));
          return q.order("id", { ascending: true });
        });

        // ALL of this user's attempts for these topics, oldest first so the
        // LAST attempt per question wins when we build the map below.
        const attemptsPromise = user && topicIds.length
          ? fetchAll(() =>
              supabase
                .from("practice_attempts")
                .select("question_id, topic_id, is_correct", { count: "exact" })
                .eq("user_id", user.id)
                .in("topic_id", topicIds)
                .order("attempted_at", { ascending: true })
            )
          : Promise.resolve([]);

        const [questionRows, attempts] = await Promise.all([questionsPromise, attemptsPromise]);

        const questionIdsByTopic = {};
        questionRows.forEach((q) => {
          (questionIdsByTopic[q.topic_id] ||= new Set()).add(q.id);
        });

        const lastResult = {}; // question_id -> is_correct (latest attempt)
        attempts.forEach((a) => { lastResult[a.question_id] = a.is_correct; });

        const transformed = topicsData.map((t) => {
          const qIds = questionIdsByTopic[t.id] || new Set();
          let attempted_count = 0;
          let correct_count = 0;
          qIds.forEach((qid) => {
            if (qid in lastResult) {
              attempted_count += 1;
              if (lastResult[qid]) correct_count += 1;
            }
          });
          return {
            id: t.id,
            name: t.topic_name,
            code: t.topic_code,
            question_count: qIds.size,
            attempted_count,
            correct_count,
          };
        });

        if (cancelled) return;
        setSubject({
          id: subjectData.id,
          name: subjectData.subject_name,
          code: subjectData.subject_code,
          marks: subjectData.marks,
        });
        setTopics(transformed);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [examId, subjectCode, tier]);

  return { subject, topics, loading, error };
}

/**
 * Fetch questions for a topic from your database
 */
export function useQuestions(topicId, language = "en", tier = null) {
  const [topic, setTopic] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [previousAttempts, setPreviousAttempts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!topicId) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const user = getUser();

        const { data: topicData, error: topicError } = await supabase
          .from("topics")
          .select(`id, topic_name, topic_code, subject_id, subjects:subject_id(id, subject_name)`)
          .eq("id", topicId)
          .single();
        if (topicError) throw topicError;

        // Hindi columns only when needed, to save bandwidth
        const hiCols = language === "hi"
          ? `, question_text_hi, option_a_hi, option_b_hi, option_c_hi, option_d_hi, explanation_hi`
          : "";

        // Questions (paged) and previous attempts load in parallel.
        const questionsPromise = fetchAll(() => {
          let q = supabase
            .from("questions")
            .select(
              `id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, marks, question_type, tier${hiCols}`,
              { count: "exact" }
            )
            .eq("topic_id", topicId)
            .eq("status", "PUBLISHED");
          if (tier) q = q.or(tierOrFilter(tier)); // NULL tier = both tiers
          return q.order("created_at", { ascending: true }).order("id", { ascending: true });
        });

        // Filter by topic only (no giant .in(question_ids) URL that breaks past ~hundreds of ids)
        const attemptsPromise = user
          ? fetchAll(() =>
              supabase
                .from("practice_attempts")
                .select("question_id, is_correct", { count: "exact" })
                .eq("user_id", user.id)
                .eq("topic_id", topicId)
                .order("attempted_at", { ascending: true })
            ).catch(() => [])
          : Promise.resolve([]);

        const [questionsData, attempts] = await Promise.all([questionsPromise, attemptsPromise]);

        const pick = (q, hiKey, enKey) => (language === "hi" && q[hiKey]) ? q[hiKey] : q[enKey];

        const transformedQuestions = questionsData.map((q) => ({
          id: q.id,
          question_text: pick(q, "question_text_hi", "question_text"),
          question_text_en: q.question_text, // keep EN text for bookmark lookup
          options: [
            pick(q, "option_a_hi", "option_a"),
            pick(q, "option_b_hi", "option_b"),
            pick(q, "option_c_hi", "option_c"),
            pick(q, "option_d_hi", "option_d"),
          ].filter(Boolean),
          correct_index: q.correct_option ? q.correct_option.toUpperCase().charCodeAt(0) - 65 : 0,
          correct_option: q.correct_option,
          difficulty: (q.difficulty || "medium").toLowerCase(),
          explanation: pick(q, "explanation_hi", "explanation"),
          marks: q.marks || 1,
          question_type: q.question_type || "MCQ",
        }));

        // Latest attempt per question wins (rows are oldest → newest)
        const ids = new Set(questionsData.map((q) => q.id));
        const attemptsMap = {};
        attempts.forEach((a) => {
          if (ids.has(a.question_id)) attemptsMap[a.question_id] = a.is_correct ? "correct" : "incorrect";
        });

        if (cancelled) return;
        setTopic({
          id: topicData.id,
          name: topicData.topic_name,
          code: topicData.topic_code,
          subject_name: topicData.subjects.subject_name,
        });
        setQuestions(transformedQuestions);
        setPreviousAttempts(attemptsMap);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [topicId, language, tier]); // re-fetch when language or tier changes

  return { topic, questions, previousAttempts, loading, error };
}

/**
 * Log a question attempt to your practice_attempts table
 */
export function useLogAttempt() {
  const { incrementGoal } = useGoal();

  return useCallback(
    async ({ questionId, topicId, isCorrect, timeTakenSec }) => {
      try {
        const user = (() => { try { return JSON.parse(localStorage.getItem("speedmock_user")); } catch { return null; } })();
        if (!user) return;

        // Your practice_attempts table structure
        const { error } = await supabase.from("practice_attempts").insert([
          {
            user_id: user.id,
            question_id: questionId,
            topic_id: topicId,
            is_correct: isCorrect,
            time_taken_sec: timeTakenSec ?? null,
            attempted_at: new Date().toISOString(),
          },
        ]);

        if (error) throw error;

        // Count this toward today's daily goal too — this was the same
        // missing link as the test-taking flow: incrementGoal() existed
        // in GoalContext but nothing calling this hook ever invoked it.
        incrementGoal(1);
      } catch (err) {
        
      }
    },
    [incrementGoal]
  );
}

/**
 * Bookmark management - uses your user_bookmarks table
 */
export function useBookmark() {
  const [bookmarked, setBookmarked] = useState(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadBookmarks = async () => {
      try {
        const user = (() => { try { return JSON.parse(localStorage.getItem("speedmock_user")); } catch { return null; } })();
        if (!user) {
          setLoading(false);
          return;
        }

        // Fetch the bookmarked question IDs for the logged-in user
        const { data, error } = await supabase
          .from("user_bookmarks")
          .select("question_id")
          .eq("user_id", user.id);

        if (error) throw error;

        const bookmarkedSet = new Set((data || []).map((b) => b.question_id));
        setBookmarked(bookmarkedSet);
      } catch (err) {
        
      } finally {
        setLoading(false);
      }
    };

    loadBookmarks();
  }, []);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const toggle = useCallback(
    async (questionIdOrText, questionText) => {
      try {
        const user = (() => { try { return JSON.parse(localStorage.getItem("speedmock_user")); } catch { return null; } })();
        if (!user) return;

        // Decide by checking whether the first argument IS a real UUID —
        // not by whether a second argument happens to be present. Previously,
        // any caller that passed a falsy/undefined second argument (even by
        // accident) would cause this to treat a valid question ID as search
        // TEXT instead, silently failing every bookmark save.
        let questionId = null;
        let textToFind = null;
        if (UUID_RE.test(questionIdOrText || "")) {
          questionId = questionIdOrText;
        } else {
          textToFind = questionIdOrText;
        }

        if (!questionId && textToFind) {
          const { data: question, error: findError } = await supabase
            .from("questions")
            .select("id")
            .eq("question_text", textToFind)
            .single();

          if (findError) {
            
            return;
          }

          questionId = question?.id;
        }

        if (!questionId) {
          
          return;
        }

        const isBookmarked = bookmarked.has(questionId);

        if (isBookmarked) {
          const { error } = await supabase
            .from("user_bookmarks")
            .delete()
            .eq("user_id", user.id)
            .eq("question_id", questionId);

          if (error) throw error;
          setBookmarked((prev) => {
            const next = new Set(prev);
            next.delete(questionId);
            return next;
          });
        } else {
          const { error } = await supabase.from("user_bookmarks").insert([
            {
              user_id: user.id,
              question_id: questionId,
              created_at: new Date().toISOString(),
            },
          ]);

          if (error && error.code !== "23505") {
            throw error;
          }

          setBookmarked((prev) => {
            const next = new Set(prev);
            next.add(questionId);
            return next;
          });
        }
      } catch (err) {
        
      }
    },
    [bookmarked]
  );

  return { bookmarked, toggle, loading };
}

/**
 * Get all bookmarks for a user - uses your user_bookmarks table
 */
export function useAllBookmarks() {
  const [bookmarks, setBookmarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBookmarks = async () => {
      try {
        const user = (() => { try { return JSON.parse(localStorage.getItem("speedmock_user")); } catch { return null; } })();
        if (!user) {
          setLoading(false);
          return;
        }

        // Fetch from your user_bookmarks with question and subject details
        const { data: bookmarksData, error: bookmarkError } = await supabase
          .from("user_bookmarks")
          .select(`
            id,
            created_at,
            questions:question_id(
              id,
              question_text,
              subject_id,
              topic_id,
              difficulty,
              explanation,
              option_a,
              option_b,
              option_c,
              option_d,
              correct_option,
              marks,
              subjects:subject_id(
                id,
                subject_name,
                subject_code
              ),
              topics:topic_id(
                id,
                topic_name
              )
            )
          `)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (bookmarkError) throw bookmarkError;

        // Group by subject
        const groupedBySubject = {};
        (bookmarksData || []).forEach((bookmark) => {
          const q = bookmark.questions;
          const subject = q.subjects;
          const subjectId = q.subject_id;

          if (!groupedBySubject[subjectId]) {
            groupedBySubject[subjectId] = {
              id: subjectId,
              name: subject.subject_name,
              code: subject.subject_code,
              questions: [],
            };
          }

          groupedBySubject[subjectId].questions.push({
            id: q.id,
            text: q.question_text,
            subject: subject.subject_name,
            topic: q.topics?.topic_name || "General",
            difficulty: q.difficulty.toLowerCase(),
            explanation: q.explanation,
            options: [q.option_a, q.option_b, q.option_c, q.option_d].filter(Boolean),
            answer: (q.correct_option || "A").toUpperCase().charCodeAt(0) - 65,
            correct_option: q.correct_option,
            marks: q.marks || 1,
            tags: [q.topics?.topic_name || "General", q.difficulty],
          });
        });

        setBookmarks(groupedBySubject);
      } catch (err) {
        
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchBookmarks();
  }, []);

  return { bookmarks, loading, error };
}
