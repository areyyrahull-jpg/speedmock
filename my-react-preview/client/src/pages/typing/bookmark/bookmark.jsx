import { useState, useEffect, useMemo, useCallback, useRef, memo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../../services/supabaseClient";
import { useAuth } from "../../../context/AuthContext";
import "./../../../styles/themetoggle.css";
import "./bookmarks.css";

/* ─── theme ─── */
const THEME_STORAGE_KEY = "bookmarks-pq-theme";
const THEME_OPTIONS = [
  { value: "light",  icon: "☀️", label: "Light theme" },
  { value: "dark",   icon: "🌙", label: "Dark theme" },
  { value: "yellow", icon: "💡", label: "Warm light theme" },
];

function usePqTheme() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem(THEME_STORAGE_KEY) || "dark"; } catch { return "dark"; }
  });
  useEffect(() => {
    try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch {}
  }, [theme]);
  return [theme, setTheme];
}

const PqThemeToggle = memo(function PqThemeToggle({ theme, setTheme }) {
  return (
    <div className="pq-theme-toggle">
      {THEME_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`pq-theme-btn ${theme === o.value ? "active" : ""}`}
          onClick={() => setTheme(o.value)}
          aria-label={o.label}
          aria-pressed={theme === o.value}
          title={o.label}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
});

/* ─── data ─── */
const SOURCE = { PRACTICE: "practice", PYQ: "pyq", OTHER: "other" };
const SOURCE_LABEL = { practice: "Practice Bank", pyq: "PYQ", other: "Saved Question" };
const FILTER_LABEL = { all: "All", practice: "Practice Bank", pyq: "PYQ", other: "Other" };

const SELECT = `
  id, created_at,
  questions:question_id(
    id, question_text, subject_id, difficulty, explanation,
    option_a, option_b, option_c, option_d, correct_option,
    marks, is_pyq, pyq_year,
    subjects:subject_id( subject_name, subject_code ),
    topics:topic_id( topic_name )
  )`;

function normalizeStructured(b) {
  const q = b.questions;
  if (!q) return null;
  return {
    key: `ub:${b.id}`,
    bookmarkRowId: b.id,
    bookmarkTable: "user_bookmarks",
    source: q.is_pyq ? SOURCE.PYQ : SOURCE.PRACTICE,
    pyq_year: q.pyq_year || null,
    subject_id: q.subject_id || "other",
    subject: q.subjects?.subject_name || "General",
    topic: q.topics?.topic_name || "General",
    text: q.question_text,
    options: [q.option_a, q.option_b, q.option_c, q.option_d].filter(Boolean),
    answer: q.correct_option ? q.correct_option.toUpperCase().charCodeAt(0) - 65 : null,
    explanation: q.explanation,
    difficulty: (q.difficulty || "medium").toString().toLowerCase(),
    created_at: b.created_at,
  };
}

function normalizeLegacy(r) {
  return {
    key: `lb:${r.id}`,
    bookmarkRowId: r.id,
    bookmarkTable: "bookmarks",
    source: SOURCE.OTHER,
    pyq_year: null,
    subject_id: "other",
    subject: r.topic || "Other Saved Questions",
    topic: r.topic || "General",
    text: r.question_text,
    options: [],
    answer: null,
    explanation: null,
    difficulty: null,
    created_at: r.saved_at,
  };
}

const byNewest = (a, b) => new Date(b.created_at) - new Date(a.created_at);
const accentVar = (s) => (s === SOURCE.PYQ ? "var(--bp-pyq)" : s === SOURCE.OTHER ? "var(--bp-other)" : "var(--bp-accent)");

/* ─── small pieces ─── */
const Tags = memo(function Tags({ q }) {
  return (
    <div className="bp-tags">
      <span className={`bp-badge source-${q.source}`}>
        {SOURCE_LABEL[q.source]}{q.pyq_year ? ` · ${q.pyq_year}` : ""}
      </span>
      {q.topic && <span className="bp-tag">{q.topic}</span>}
      {q.difficulty && <span className={`bp-tag difficulty-${q.difficulty}`}>{q.difficulty}</span>}
    </div>
  );
});

const BookmarkCard = memo(function BookmarkCard({ q, onOpen, onRemove }) {
  return (
    <div className={`bp-card ${q.source}`}>
      <button type="button" className="bp-card-main" onClick={() => onOpen(q.key)}>
        <p className="bp-card-text">{q.text}</p>
        <Tags q={q} />
      </button>
      <button type="button" className="bp-remove" onClick={() => onRemove(q)} aria-label="Remove bookmark" title="Remove bookmark">✕</button>
    </div>
  );
});

const SubjectSection = memo(function SubjectSection({ subject, onOpen, onRemove }) {
  const { easy, medium, hard, questions } = subject;
  const graded = easy + medium + hard || 1;
  return (
    <section className="bp-subject">
      <div className="bp-subject-head">
        <h2 className="bp-subject-name">{subject.name}</h2>
        <div className="bp-subject-bar" aria-hidden="true">
          <span className="easy" style={{ width: `${(easy / graded) * 100}%` }} />
          <span className="medium" style={{ width: `${(medium / graded) * 100}%` }} />
          <span className="hard" style={{ width: `${(hard / graded) * 100}%` }} />
        </div>
        <span className="bp-subject-count">{questions.length} question{questions.length !== 1 ? "s" : ""}</span>
      </div>
      <div className="bp-cards">
        {questions.map((q) => <BookmarkCard key={q.key} q={q} onOpen={onOpen} onRemove={onRemove} />)}
      </div>
    </section>
  );
});

/* ─── viewer ─── */
const QuestionViewer = memo(function QuestionViewer({ question, index, total, onClose, onRemove, onPrev, onNext }) {
  const [selected, setSelected] = useState(null);
  const revealed = selected !== null;
  const hasPrev = index > 0;
  const hasNext = index < total - 1;

  useEffect(() => { setSelected(null); }, [question.key]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && hasPrev) onPrev();
      else if (e.key === "ArrowRight" && hasNext) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasPrev, hasNext, onClose, onPrev, onNext]);

  // lock background scroll while the viewer is open
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.style.overflow;
    el.style.overflow = "hidden";
    return () => { el.style.overflow = prev; };
  }, []);

  const hasQuiz = question.options.length > 0;

  return (
    <div className="bp-modal-overlay" onClick={onClose}>
      <div className="bp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="bp-modal-head">
          <span className="bp-modal-progress">Q{index + 1} of {total}</span>
          <button type="button" className="bp-modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="bp-modal-body">
          <div className="bp-modal-subject">
            <div className="bp-modal-bar" style={{ background: accentVar(question.source) }} />
            <h3 className="bp-modal-subject-name">{question.subject}</h3>
          </div>

          <p className="bp-modal-question">{question.text}</p>
          <Tags q={question} />

          {hasQuiz ? (
            <>
              <div className="bp-options">
                {question.options.map((opt, i) => {
                  let state = "";
                  if (revealed) {
                    if (i === question.answer) state = "correct";
                    else if (i === selected) state = "incorrect";
                  }
                  return (
                    <button
                      type="button"
                      key={i}
                      disabled={revealed}
                      onClick={() => setSelected(i)}
                      className={`bp-option ${revealed ? "revealed" : ""} ${state}`}
                    >
                      <span className="bp-option-letter">{String.fromCharCode(65 + i)}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
              {revealed && question.explanation && (
                <div className="bp-explanation"><p><strong>Explanation: </strong>{question.explanation}</p></div>
              )}
            </>
          ) : (
            <div className="bp-legacy-note">
              This bookmark was saved without answer options, so it can't be quizzed here. It's shown for reference only.
            </div>
          )}
        </div>

        <div className="bp-modal-nav">
          <button type="button" className="bp-nav-btn" onClick={onPrev} disabled={!hasPrev}>← Prev</button>
          <button type="button" className="bp-nav-remove" onClick={onRemove}>Remove bookmark</button>
          <button type="button" className="bp-nav-btn" onClick={onNext} disabled={!hasNext}>Next →</button>
        </div>
      </div>
    </div>
  );
});

/* ─── page ─── */
export default function BookmarkPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const userId = user?.id;
  const [theme, setTheme] = usePqTheme();

  const [allQuestions, setAllQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState("");
  const [viewerKey, setViewerKey] = useState(null);
  const [filter, setFilter] = useState("all");
  const noticeTimer = useRef();

  const flash = useCallback((msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3000);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const load = useCallback(async (isCancelled = () => false) => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    setLoadError(null);
    try {
      const [structuredRes, legacyRes] = await Promise.all([
        supabase.from("user_bookmarks").select(SELECT).eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("bookmarks").select("id, question_text, topic, saved_at").eq("user_id", userId).order("saved_at", { ascending: false }),
      ]);
      if (structuredRes.error) throw structuredRes.error;
      if (legacyRes.error) throw legacyRes.error;
      if (isCancelled()) return;
      const list = [
        ...(structuredRes.data || []).map(normalizeStructured).filter(Boolean),
        ...(legacyRes.data || []).map(normalizeLegacy),
      ].sort(byNewest);
      setAllQuestions(list);
    } catch (err) {
      if (!isCancelled()) setLoadError(err.message || "Couldn't load bookmarks");
    } finally {
      if (!isCancelled()) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    load(() => cancelled);
    return () => { cancelled = true; };
  }, [load]);

  // optimistic remove, restored if the request fails
  const handleRemove = useCallback(async (q) => {
    if (!userId) return;
    setAllQuestions((p) => p.filter((x) => x.key !== q.key));
    setViewerKey((k) => (k === q.key ? null : k));
    const { error } = await supabase.from(q.bookmarkTable).delete().eq("id", q.bookmarkRowId).eq("user_id", userId);
    if (error) {
      setAllQuestions((p) => [...p, q].sort(byNewest));
      flash("Couldn't remove the bookmark. Please try again.");
    }
  }, [userId, flash]);

  /* ── derived ── */
  const counts = useMemo(() => {
    const c = { all: allQuestions.length, practice: 0, pyq: 0, other: 0 };
    for (const q of allQuestions) c[q.source] += 1;
    return c;
  }, [allQuestions]);

  const subjects = useMemo(() => {
    const groups = new Map();
    for (const q of allQuestions) {
      if (filter !== "all" && q.source !== filter) continue;
      let g = groups.get(q.subject_id);
      if (!g) { g = { id: q.subject_id, name: q.subject, questions: [], easy: 0, medium: 0, hard: 0 }; groups.set(q.subject_id, g); }
      g.questions.push(q);
      if (q.difficulty === "easy" || q.difficulty === "medium" || q.difficulty === "hard") g[q.difficulty] += 1;
    }
    return [...groups.values()].sort((a, b) => b.questions.length - a.questions.length);
  }, [allQuestions, filter]);

  const viewerList = useMemo(() => {
    if (!viewerKey) return null;
    return subjects.find((s) => s.questions.some((q) => q.key === viewerKey))?.questions ?? null;
  }, [viewerKey, subjects]);
  const viewerIndex = viewerList ? viewerList.findIndex((q) => q.key === viewerKey) : -1;
  const viewerQuestion = viewerIndex >= 0 ? viewerList[viewerIndex] : null;

  const closeViewer = useCallback(() => setViewerKey(null), []);
  const goPrev = useCallback(() => viewerList && viewerIndex > 0 && setViewerKey(viewerList[viewerIndex - 1].key), [viewerList, viewerIndex]);
  const goNext = useCallback(() => viewerList && viewerIndex < viewerList.length - 1 && setViewerKey(viewerList[viewerIndex + 1].key), [viewerList, viewerIndex]);
  const removeFromViewer = useCallback(() => {
    if (!viewerQuestion) return;
    const nextKey = viewerList[viewerIndex + 1]?.key ?? viewerList[viewerIndex - 1]?.key ?? null;
    handleRemove(viewerQuestion);
    setViewerKey(nextKey); // stay in the viewer on the neighbouring question
  }, [viewerQuestion, viewerList, viewerIndex, handleRemove]);

  /* ── states ── */
  const shell = (children) => (
    <div className="theme-scope bookmarks-page" data-pqtheme={theme}>{children}</div>
  );

  if (!isAuthenticated) return shell(
    <div className="bp-state">
      <h2 className="bp-state-title">Please log in to view bookmarks</h2>
      <button className="bp-btn-primary" onClick={() => navigate("/login")}>Go to Login</button>
    </div>
  );

  if (loading) return shell(
    <div className="bp-content">
      <div className="bp-top-row"><button className="bp-back" onClick={() => navigate(-1)}>← Back</button></div>
      <div className="bp-skeleton" /><div className="bp-skeleton" /><div className="bp-skeleton" />
    </div>
  );

  if (loadError) return shell(
    <div className="bp-state">
      <h2 className="bp-state-title">Something went wrong</h2>
      <p className="bp-state-body">{loadError}</p>
      <button className="bp-btn-primary" onClick={() => load()}>Try again</button>
    </div>
  );

  if (allQuestions.length === 0) return shell(
    <div className="bp-state">
      <h2 className="bp-state-title">No bookmarks yet</h2>
      <p className="bp-state-body">Bookmark questions while practicing or reviewing PYQs to build a personal revision list here.</p>
      <button className="bp-btn-primary" onClick={() => navigate("/practice")}>Start Practicing</button>
    </div>
  );

  const filterKeys = counts.other > 0 ? ["all", "practice", "pyq", "other"] : ["all", "practice", "pyq"];

  return shell(
    <>
      <div className="bp-content">
        <div className="bp-top-row">
          <button className="bp-back" onClick={() => navigate(-1)}>← Back</button>
          <PqThemeToggle theme={theme} setTheme={setTheme} />
        </div>

        <header className="bp-hero">
          <p className="bp-eyebrow">Revision List</p>
          <h1 className="bp-title">Bookmarks</h1>
          <p className="bp-subtitle">{counts.all} question{counts.all !== 1 ? "s" : ""} saved for review</p>

          <div className="bp-stats">
            <div className="bp-stat">
              <div className="bp-stat-value">{counts.practice}</div>
              <div className="bp-stat-label"><span className="bp-stat-dot" style={{ background: "var(--bp-accent)" }} />Practice Bank</div>
            </div>
            <div className="bp-stat">
              <div className="bp-stat-value">{counts.pyq}</div>
              <div className="bp-stat-label"><span className="bp-stat-dot" style={{ background: "var(--bp-pyq)" }} />Previous Year</div>
            </div>
            {counts.other > 0 && (
              <div className="bp-stat">
                <div className="bp-stat-value">{counts.other}</div>
                <div className="bp-stat-label"><span className="bp-stat-dot" style={{ background: "var(--bp-other)" }} />Other Saved</div>
              </div>
            )}
          </div>
        </header>

        <div className="bp-filters" role="tablist">
          {filterKeys.map((key) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              className={`bp-chip ${filter === key ? "active" : ""}`}
              onClick={() => setFilter(key)}
            >
              {FILTER_LABEL[key]} <span className="bp-chip-count">{counts[key]}</span>
            </button>
          ))}
        </div>

        {subjects.map((s) => <SubjectSection key={s.id} subject={s} onOpen={setViewerKey} onRemove={handleRemove} />)}
      </div>

      {viewerQuestion && (
        <QuestionViewer
          question={viewerQuestion}
          index={viewerIndex}
          total={viewerList.length}
          onClose={closeViewer}
          onPrev={goPrev}
          onNext={goNext}
          onRemove={removeFromViewer}
        />
      )}

      {notice && <div className="bp-toast" role="status">{notice}</div>}
    </>
  );
}
