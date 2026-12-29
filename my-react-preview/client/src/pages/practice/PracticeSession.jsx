// PracticeSession.jsx
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuestions, useLogAttempt, useBookmark } from "../../services/usePractice";
import { usePqTheme, PqThemeToggle } from "../../services/usePqTheme";
import { parseMedia, preloadMedia, MediaImg } from "../../services/media";
import "./practice.css";

// option text and/or picture
const OptionBody = memo(function OptionBody({ value, onLoad }) {
  const m = parseMedia(value);
  return (
    <span className="pq-option-body">
      {m.text && <span>{m.text}</span>}
      {m.image && <MediaImg src={m.image} kind="o" onLoad={onLoad} />}
    </span>
  );
});

const DIFFICULTY_LABEL = { easy: "Easy", medium: "Medium", hard: "Hard" };

const formatTime = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

// ── Timer lives in its own component so the 1-second tick re-renders only this
//    tiny span, not the whole question screen. The value is mirrored into a ref
//    so handleSelect can read it without depending on it.
const Timer = memo(function Timer({ running, secondsRef }) {
  const [s, setS] = useState(0);

  useEffect(() => {
    secondsRef.current = 0; // fresh question (parent remounts us with key)
  }, [secondsRef]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      secondsRef.current += 1;
      setS(secondsRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [running, secondsRef]);

  return <span className="pq-timer-display">{formatTime(s)}</span>;
});

// ── Answer sheet: re-renders only when progress changes, not on every tick.
const AnswerSheet = memo(function AnswerSheet({
  questions, statusByQ, index, goTo, correctCount, answeredCount, allAnswered, onFinish,
}) {
  return (
    <aside className="pq-side-panel" aria-label="Answer sheet">
      <div className="pq-side-header">
        <div className="pq-side-title">Answer Sheet</div>
        <div className="pq-side-score">{correctCount}/{answeredCount}</div>
      </div>

      <div className="pq-omr-grid">
        {questions.map((q, i) => {
          const status = statusByQ[q.id];
          let cls = "pq-omr-bubble";
          if (i === index) cls += " current";
          if (status === "correct") cls += " correct";
          else if (status === "incorrect") cls += " incorrect";
          return (
            <div
              key={q.id}
              className={cls}
              role="button"
              tabIndex={0}
              aria-label={`Question ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => goTo(i)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), goTo(i))}
            >
              {i + 1}
            </div>
          );
        })}
      </div>

      <div className="pq-side-legend">
        <div><span className="pq-legend-dot current" /> Current</div>
        <div><span className="pq-legend-dot correct" /> Correct</div>
        <div><span className="pq-legend-dot incorrect" /> Incorrect</div>
        <div><span className="pq-legend-dot" /> Unattempted</div>
      </div>

      {allAnswered && (
        <button className="pq-btn-primary pq-side-finish" onClick={onFinish}>
          View summary →
        </button>
      )}
    </aside>
  );
});

export default function PracticeSession() {
  const { examId, subjectCode, topicId } = useParams();
  const [searchParams] = useSearchParams();
  const tier = searchParams.get("tier"); // "1" | "2" | null (non-tiered exams)
  const navigate = useNavigate();
  const [language, setLanguage] = useState("en");
  const { topic, questions, previousAttempts, loading, error } = useQuestions(topicId, language, tier);
  const logAttempt = useLogAttempt();
  const { bookmarked, toggle: toggleBookmark } = useBookmark();
  const [theme, setTheme] = usePqTheme();

  const [index, setIndex] = useState(0);
  const [statusByQ, setStatusByQ] = useState({});     // qid -> "correct" | "incorrect"
  const [selectedByQ, setSelectedByQ] = useState({}); // qid -> chosen option index (this session)
  const [timerOn, setTimerOn] = useState(true);
  const [{ streak, best: bestStreak }, setStreakState] = useState({ streak: 0, best: 0 });
  const [stamp, setStamp] = useState(null); // "correct" | "incorrect" | null, briefly shown
  const [showSummary, setShowSummary] = useState(false);

  const secondsRef = useRef(0);
  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const fitRef = useRef(null);
  const stampTimer = useRef(null);
  const resumed = useRef(false);

  const current = questions[index];
  const revealed = current ? statusByQ[current.id] != null : false; // derived, not state
  const selected = current ? selectedByQ[current.id] ?? null : null;

  // ── Resume previous progress (once — switching language must not jump questions) ──
  useEffect(() => {
    if (resumed.current || !questions.length) return;
    if (!previousAttempts || !Object.keys(previousAttempts).length) return;
    resumed.current = true;

    setStatusByQ((prev) => (Object.keys(prev).length ? prev : { ...previousAttempts }));
    const firstUnattempted = questions.findIndex((q) => previousAttempts[q.id] == null);
    setIndex(firstUnattempted === -1 ? questions.length - 1 : firstUnattempted);
  }, [questions, previousAttempts]);

  useEffect(() => () => clearTimeout(stampTimer.current), []);

  // ── Fit question + options (+ explanation) into ONE view ──
  // Shrinks the content (zoom) in small steps until it fits the card; never below ~65%.
  const currentId = current?.id;
  // pictures change the height after they load → re-fit then
  const [mediaTick, setMediaTick] = useState(0);
  const onMediaLoad = useCallback(() => setMediaTick((t) => t + 1), []);
  const qMedia = useMemo(() => parseMedia(current?.question_text), [current]);
  // warm the cache for the next question
  useEffect(() => {
    const nx = questions[index + 1];
    if (nx) preloadMedia([nx.question_text, ...nx.options]);
  }, [questions, index]);
  useLayoutEffect(() => {
    const box = bodyRef.current;
    const inner = fitRef.current;
    if (!box || !inner) return;
    const fit = () => {
      const min = window.innerWidth < 600 ? 0.62 : 0.7;
      let z = 1;
      inner.style.zoom = 1;
      while (z > min && box.scrollHeight > box.clientHeight + 1) {
        z = Math.round((z - 0.03) * 100) / 100;
        inner.style.zoom = z;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [currentId, revealed, language, showSummary, loading, mediaTick]);

  // If the app renders something above this page, shrink to the space that is left
  // so the page itself never scrolls.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
    el.style.height = top > 0 ? `calc(100dvh - ${top}px)` : "";
    window.scrollTo(0, 0);
  }, [showSummary, loading]);

  const handleSelect = useCallback(
    (optionIndex) => {
      if (!current || statusByQ[current.id] != null) return;
      const isCorrect = optionIndex === current.correct_index;
      if (navigator.vibrate) navigator.vibrate(isCorrect ? 12 : [18, 40, 18]); // tiny haptic on phones

      setSelectedByQ((p) => ({ ...p, [current.id]: optionIndex }));
      setStatusByQ((p) => ({ ...p, [current.id]: isCorrect ? "correct" : "incorrect" }));
      setStreakState((p) => {
        const next = isCorrect ? p.streak + 1 : 0;
        return { streak: next, best: Math.max(p.best, next) };
      });

      setStamp(isCorrect ? "correct" : "incorrect");
      clearTimeout(stampTimer.current);
      stampTimer.current = setTimeout(() => setStamp(null), 700);

      logAttempt({
        questionId: current.id,
        topicId,
        isCorrect,
        timeTakenSec: timerOn ? secondsRef.current : null,
      });
    },
    [current, statusByQ, timerOn, topicId, logAttempt]
  );

  const goTo = useCallback(
    (i) => {
      if (i < 0 || i >= questions.length) return;
      setStamp(null);
      setIndex(i);
    },
    [questions.length]
  );

  const handleNext = useCallback(() => {
    if (index === questions.length - 1) setShowSummary(true);
    else goTo(index + 1);
  }, [index, questions.length, goTo]);

  const openSummary = useCallback(() => setShowSummary(true), []);

  // ── Keyboard: A–D / 1–4 answer, ←/→ navigate, Enter = next ──
  useEffect(() => {
    if (showSummary) return;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (/^[a-d1-4]$/.test(k)) {
        handleSelect(k >= "a" ? k.charCodeAt(0) - 97 : Number(k) - 1);
      } else if (e.key === "ArrowLeft") goTo(index - 1);
      else if (e.key === "ArrowRight" || (e.key === "Enter" && tag !== "BUTTON")) {
        if (revealed) handleNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSummary, handleSelect, goTo, handleNext, index, revealed]);

  const { answeredCount, correctCount } = useMemo(() => {
    const vals = Object.values(statusByQ);
    return { answeredCount: vals.length, correctCount: vals.filter((s) => s === "correct").length };
  }, [statusByQ]);

  const backToTopics = useCallback(
    () => navigate(`/practice/${examId}/${subjectCode}`),
    [navigate, examId, subjectCode]
  );

  if (loading) return <div className="pq-loading">Loading questions…</div>;
  if (error) return <div className="pq-error">Couldn't load questions: {error}</div>;
  if (!questions.length || !current) return <div className="pq-error">No questions in this topic yet.</div>;

  const allAnswered = answeredCount >= questions.length;

  if (showSummary) {
    const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    return (
      <div className="pq-session" data-pqtheme={theme}>
        <div className="pq-summary-card">
          <div className="pq-summary-icon">{accuracy >= 70 ? "🎯" : accuracy >= 40 ? "📈" : "💪"}</div>
          <h1 className="pq-summary-title">{topic?.name} — done.</h1>
          <p className="pq-summary-sub">
            {accuracy >= 70 ? "Strong accuracy — that's exam-ready form." :
             accuracy >= 40 ? "Solid attempt. A second pass will sharpen this." :
             "Good start — this is exactly what practice is for."}
          </p>
          <div className="pq-summary-stats">
            <div className="pq-summary-stat"><div className="pq-summary-num">{correctCount}/{answeredCount}</div><div>Correct</div></div>
            <div className="pq-summary-stat"><div className="pq-summary-num">{accuracy}%</div><div>Accuracy</div></div>
            <div className="pq-summary-stat"><div className="pq-summary-num">{bestStreak}</div><div>Best streak</div></div>
          </div>
          <div className="pq-summary-actions">
            <button className="pq-btn-ghost" onClick={backToTopics}>Back to topics</button>
            <button className="pq-btn-primary" onClick={() => { setShowSummary(false); goTo(0); }}>Review answers</button>
          </div>
        </div>
      </div>
    );
  }

  const isBookmarked = bookmarked.has(current.id);

  return (
    <div className="pq-session" data-pqtheme={theme} ref={rootRef}>
      <div className="pq-content">
        <div className="pq-top-row">
          <button className="pq-back" onClick={backToTopics}>Back to Topics</button>
          <PqThemeToggle theme={theme} setTheme={setTheme} />
        </div>

        <div className="pq-session-layout">
          {/* ── MAIN ── */}
          <div className="pq-main">
            <div className="pq-toolbar">
              <div className="pq-toolbar-left">
                <span className="pq-topic-title">{topic?.subject_name} · {topic?.name}</span>
                {streak >= 2 && (
                  <span className="pq-streak"><span className="pq-streak-flame">🔥</span>{streak} streak</span>
                )}
              </div>

              <div className="pq-toolbar-right">
                <label className="pq-timer-toggle">
                  <input type="checkbox" checked={timerOn} onChange={() => setTimerOn((v) => !v)} />
                  Timer
                </label>
                {timerOn && <Timer key={current.id} running={!revealed} secondsRef={secondsRef} />}
                <button
                  className={`pq-bookmark-btn${isBookmarked ? " active" : ""}`}
                  onClick={() => toggleBookmark(current.id, current.question_text_en || current.question_text)}
                  title={isBookmarked ? "Remove bookmark" : "Bookmark this question"}
                  aria-pressed={isBookmarked}
                >
                  {isBookmarked ? "🔖" : "📑"}
                </button>
                <div className="ts-lang-pill">
                  <button className={`ts-lang-btn${language === "en" ? " active" : ""}`} onClick={() => setLanguage("en")}>EN</button>
                  <button className={`ts-lang-btn${language === "hi" ? " active" : ""}`} onClick={() => setLanguage("hi")}>हि</button>
                </div>
              </div>
            </div>

            <div className="pq-progress-track">
              <div className="pq-progress-fill" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
            </div>

            <div className="pq-question-card" key={current.id}>
              {stamp && <div className={`pq-stamp pq-stamp-${stamp}`}>{stamp === "correct" ? "✓" : "✗"}</div>}

              <div className="pq-card-head">
                <span className={`pq-difficulty-tag pq-diff-${current.difficulty}`}>
                  {DIFFICULTY_LABEL[current.difficulty] ?? current.difficulty}
                </span>
              </div>

              {/* Question + options auto-shrink to fit this area (never scroll in normal use).
                  The explanation gets its own short strip below, so it never pushes them off-screen. */}
              <div className="pq-card-body" ref={bodyRef}>
               <div className="pq-fit" ref={fitRef}>
                <div className="pq-question-text">
                  <span className="pq-question-num">Q{index + 1}<small>/{questions.length}</small></span>
                  {qMedia.text}
                  {qMedia.image && <MediaImg src={qMedia.image} kind="q" onLoad={onMediaLoad} />}
                </div>

                <div className="pq-options" role="group" aria-label="Answer options">
                  {current.options.map((opt, i) => {
                    let cls = "pq-option";
                    if (revealed) {
                      cls += " locked";
                      if (i === current.correct_index) cls += " correct";
                      else if (i === selected) cls += " incorrect";
                    }
                    return (
                      <button type="button" key={i} className={cls} onClick={() => handleSelect(i)}>
                        <span className="pq-option-letter">{String.fromCharCode(65 + i)}</span>
                        <OptionBody value={opt} onLoad={onMediaLoad} />
                      </button>
                    );
                  })}
                </div>

               </div>
              </div>

              {revealed && current.explanation && (
                <div className="pq-explanation">
                  <strong>{statusByQ[current.id] === "correct" ? "Correct. " : "Not quite. "}</strong>
                  {current.explanation}
                </div>
              )}

              <div className="pq-nav-buttons">
                <button onClick={() => goTo(index - 1)} disabled={index === 0}>← Previous</button>
                <button className="pq-btn-primary" onClick={handleNext} disabled={!revealed}>
                  {index === questions.length - 1 ? "Finish topic" : "Next →"}
                </button>
              </div>
            </div>
          </div>

          {/* ── SIDE PANEL: OMR-style answer sheet ── */}
          <AnswerSheet
            questions={questions}
            statusByQ={statusByQ}
            index={index}
            goTo={goTo}
            correctCount={correctCount}
            answeredCount={answeredCount}
            allAnswered={allAnswered}
            onFinish={openSummary}
          />
        </div>
      </div>
    </div>
  );
}
