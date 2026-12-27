import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PqThemeToggle } from "../../services/usePqTheme";
import { THEME_CSS, useThemeState } from "./typingShared";
import HindiLessonCourse from "./HindiLessonCourse";
import HindiPractice from "./hindipractice";
import HindiTypingTips from "./hinditypingtips";

/* ─────────────────────────────────────────────────────────────────
   HindiPracticeHub: destination for the "Practice" card on hindihome.jsx.
   Tabs: Lesson Course / Timed Practice / Finger Tips.
   Route state: { tab, duration (minutes), layout }
   The hub owns the theme and passes it down so every tab stays in sync.
════════════════════════════════════════════════════════════════ */

const TABS = [
  { id: "lessons", label: "Lesson Course",  short: "Lessons", icon: "📚" },
  { id: "timed",   label: "Timed Practice", short: "Timed",   icon: "⏱️" },
  { id: "tips",    label: "Finger Tips",    short: "Tips",    icon: "⌨️" },
];

const CSS = `
.tp-hub{--stick:62px;min-height:100vh;min-height:100dvh}
.tph-bar{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:12px;height:var(--stick);padding:0 max(16px,4%);
  background:color-mix(in srgb,var(--g9) 90%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--g6)}
.tph-tabs{display:flex;gap:4px;padding:4px;background:var(--g8);border:1px solid var(--g6);border-radius:14px;overflow-x:auto;scrollbar-width:none;min-width:0}
.tph-tabs::-webkit-scrollbar{display:none}
.tph-tab{display:flex;align-items:center;gap:7px;min-height:40px;padding:0 16px;border-radius:10px;border:0;background:transparent;color:var(--g4);font-size:.82rem;font-weight:700;white-space:nowrap;transition:background .15s,color .15s}
.tph-tab.on{background:color-mix(in srgb,var(--acb) 14%,transparent);color:var(--acb);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acb) 40%,transparent)}
.tph-exit{margin-left:auto;flex-shrink:0}
.tph-short{display:none}
@media (hover:hover){.tph-tab:not(.on):hover{color:var(--w)}}
@media (max-width:560px){
  .tph-bar{padding:0 10px;gap:8px}
  .tph-tabs{flex:1}
  .tph-tab{flex:1;justify-content:center;padding:0 8px;font-size:.78rem}
  .tph-full{display:none}
  .tph-short{display:inline}
  .tph-exit{display:none}
}
`;

export default function HindiPracticeHub({ isSubscribed = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState(location.state?.tab || "lessons");
  const [theme, setTheme] = useThemeState();
  const themeState = [theme, setTheme];
  const duration = location.state?.duration || 1;
  const layout = location.state?.layout || "kruti";
  const handleExit = () => navigate("/hindihome");

  return (
    <div className="tp tp-hub" data-pqtheme={theme} data-lang="hi">
      <style>{THEME_CSS}{CSS}</style>

      <div className="tph-bar">
        <div className="tph-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id}
              className={`tph-tab${tab === t.id ? " on" : ""}`} onClick={() => setTab(t.id)}>
              <span aria-hidden>{t.icon}</span><span className="tph-full">{t.label}</span><span className="tph-short">{t.short}</span>
            </button>
          ))}
        </div>
        <div className="tph-exit"><PqThemeToggle theme={theme} setTheme={setTheme} /></div>
      </div>

      {tab === "lessons" && <HindiLessonCourse onBack={handleExit} layout={layout} isSubscribed={isSubscribed} themeState={themeState} />}
      {tab === "timed" && <HindiPractice duration={duration} onBack={handleExit} layout={layout} themeState={themeState} />}
      {tab === "tips" && <HindiTypingTips onBack={handleExit} themeState={themeState} />}
    </div>
  );
}
