// TopicsPage.jsx
import { useState, useMemo, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTopics } from "../../services/usePractice";
import { usePqTheme, PqThemeToggle } from "../../services/usePqTheme";
import "./practice.css";

// Exams that have a Tier 1 / Tier 2 structure. Others (MTS, GD, ALP, JE, etc.)
// have a single tier, so we skip the toggle for them entirely.
const TIERED_EXAMS = new Set(["cgl", "chsl", "ntpc"]);
// RRB NTPC is split by qualification level instead of Tier 1 / Tier 2.
// Undergraduate = tier "1", Graduate = tier "2" (same values the backend stores).
const TIER_LABELS = {
  ntpc:    { "1": "Undergraduate", "2": "Graduate" },
  default: { "1": "Tier 1",        "2": "Tier 2" },
};

export default function TopicsPage() {
  const { examId, subjectCode } = useParams();
  const navigate = useNavigate();
  const [theme, setTheme] = usePqTheme();
  const [tier, setTier] = useState("1"); // "1" | "2"
  const hasTiers = TIERED_EXAMS.has(String(examId).toLowerCase());
  const tierNames = TIER_LABELS[String(examId).toLowerCase()] || TIER_LABELS.default;
  const { subject, topics, loading, error } = useTopics(examId, subjectCode, hasTiers ? tier : null);

  const { totalQ, totalAttempted } = useMemo(
    () => ({
      totalQ: topics.reduce((sum, t) => sum + t.question_count, 0),
      totalAttempted: topics.reduce((sum, t) => sum + t.attempted_count, 0),
    }),
    [topics]
  );

  const openTopic = useCallback(
    (id) =>
      navigate(
        hasTiers
          ? `/practice/${examId}/${subjectCode}/${id}?tier=${tier}`
          : `/practice/${examId}/${subjectCode}/${id}`
      ),
    [navigate, hasTiers, examId, subjectCode, tier]
  );

  if (loading) return <div className="pq-loading">Loading topics…</div>;
  if (error) return <div className="pq-error">Couldn't load topics: {error}</div>;

  return (
    <div className="pq-page" data-pqtheme={theme}>
      <div className="pq-content">
        <div className="pq-top-row">
          <button className="pq-back" onClick={() => navigate(`/practice/${examId}`)}>Back to Subjects</button>
          <PqThemeToggle theme={theme} setTheme={setTheme} />
        </div>

        <div className="pq-hero">
          <div className="pq-hero-top">
            <div>
              <div className="pq-hero-eyebrow">{subject?.name}</div>
              <h1 className="pq-h1">Work through it, topic by topic.</h1>
            </div>
            {hasTiers && (
              <div className="pq-tier-toggle" role="tablist" aria-label={tierNames === TIER_LABELS.ntpc ? "Select level" : "Select tier"}>
                {["1", "2"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tier === t}
                    className={`pq-tier-btn${tier === t ? " active" : ""}`}
                    onClick={() => setTier(t)}
                  >
                    {tierNames[t]}
                  </button>
                ))}
              </div>
            )}
          </div>
          {totalQ > 0 && <p className="pq-sub">{totalAttempted} of {totalQ} questions attempted so far.</p>}
        </div>

        {topics.length === 0 ? (
          <div className="pq-empty">
            <div className="pq-empty-icon">📭</div>
            <div className="pq-empty-title">No topics yet</div>
            <div className="pq-empty-body">This subject doesn't have any topics added yet.</div>
          </div>
        ) : (
          <div className="pq-topic-list">
            {topics.map((t, i) => {
              const pct = t.question_count > 0 ? Math.round((t.attempted_count / t.question_count) * 100) : 0;
              const isComplete = pct === 100 && t.question_count > 0;
              const isStarted = t.attempted_count > 0 && !isComplete;

              return (
                <div
                  key={t.id}
                  className="pq-topic-row"
                  role="button"
                  tabIndex={0}
                  style={{ animationDelay: `${Math.min(i, 12) * 0.04}s` }}
                  onClick={() => openTopic(t.id)}
                  onKeyDown={(e) => e.key === "Enter" && openTopic(t.id)}
                >
                  <div className="pq-topic-num">{String(i + 1).padStart(2, "0")}</div>

                  <div className="pq-topic-info">
                    <div className="pq-topic-name">{t.name}</div>
                    <div className="pq-topic-meta">
                      {t.question_count} question{t.question_count !== 1 ? "s" : ""}
                      {t.attempted_count > 0 && ` · ${t.correct_count}/${t.attempted_count} correct`}
                    </div>
                  </div>

                  <div className="pq-topic-ring" style={{ "--pct": pct }}>
                    <svg viewBox="0 0 40 40" aria-hidden="true">
                      <circle className="pq-ring-track" cx="20" cy="20" r="17" />
                      <circle className="pq-ring-fill" cx="20" cy="20" r="17" />
                    </svg>
                    <span className="pq-ring-label">{isComplete ? "✓" : `${pct}%`}</span>
                  </div>

                  <div className={`pq-topic-status${isComplete ? " done" : isStarted ? " active" : ""}`}>
                    {isComplete ? "Done" : isStarted ? "In progress" : "Start"}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
