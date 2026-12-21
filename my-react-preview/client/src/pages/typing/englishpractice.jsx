import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PqThemeToggle } from "../../services/usePqTheme";
import { THEME_CSS, useThemeState } from "./typingShared";

/* ═══ Timed practice engine (single screen, timer starts on first keystroke) ═══ */
const DURATIONS = [
  { sec: 30,  n: 30, unit: "sec" },
  { sec: 60,  n: 60, unit: "sec" },
  { sec: 120, n: 2,  unit: "min" },
  { sec: 180, n: 3,  unit: "min" },
  { sec: 300, n: 5,  unit: "min" },
];

/* ─── helpers ─── */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Enough text that even a fast typist can't run out before the timer does. */
function buildText(passages, secs, cpw) {
  const need = (secs / 60) * 80 * cpw;
  let out = "";
  while (out.length < need) {
    for (const p of shuffle(passages)) {
      out += (out ? " " : "") + p;
      if (out.length >= need) break;
    }
  }
  return out;
}

function tokenize(text) {
  const re = /\S+\s*/g, out = [];
  let m, idx = 0;
  while ((m = re.exec(text)) !== null) out.push({ text: m[0], start: m.index, idx: idx++ });
  return out;
}

function score(text, input) {
  let correct = 0;
  for (let i = 0; i < input.length; i++) if (input[i] === text[i]) correct++;
  return { correct, errors: input.length - correct };
}

const calcWpm = (correct, cpw, secs) => Math.round(correct / cpw / (Math.max(secs, 1) / 60));
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const bestKey = (lang, sec) => `speedmock_timed_best_${lang}_${sec}`;
const loadBest = (lang, sec) => { try { return JSON.parse(localStorage.getItem(bestKey(lang, sec))); } catch { return null; } };

/* ─── one word, memoized: only the word being typed re-renders ─── */
const Word = memo(function Word({ text, typed, isCur }) {
  return (
    <span className="tpr-word" data-cur={isCur ? "1" : undefined}>
      {text.split("").map((ch, i) => {
        let cls = "c";
        if (i < typed.length) cls = typed[i] === ch ? "c c-ok" : "c c-bad";
        else if (isCur && i === typed.length) cls = "c c-cur";
        return <span key={i} className={cls}>{ch}</span>;
      })}
    </span>
  );
});

const CSS = `
.tpr{max-width:880px;margin:0 auto;padding:18px 20px calc(60px + env(safe-area-inset-bottom))}
.tpr-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}
.tpr-head{margin-bottom:20px;animation:tpRise .4s ease both}
.tpr-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(1.9rem,6vw,2.8rem);letter-spacing:3px;color:var(--w);line-height:1}
.tpr-sub{font-size:.84rem;color:var(--g4);margin-top:6px;line-height:1.5}
.tpr-label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;font-size:.68rem;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--g4)}
.tpr-best{color:var(--acb);letter-spacing:.5px;text-transform:none;font-size:.76rem;font-weight:700}

.tpr-durs{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:18px}
.tpr-dur{min-height:52px;border-radius:12px;border:1.5px solid var(--g6);background:var(--g8);color:var(--g3);font-family:'Bebas Neue',sans-serif;font-size:1.35rem;letter-spacing:1px;transition:border-color .15s,background .15s,color .15s}
.tpr-dur small{font-family:'Outfit',sans-serif;font-size:.7rem;font-weight:700;letter-spacing:0;margin-left:2px;opacity:.8}
.tpr-dur.on{border-color:var(--acb);color:var(--acb);background:color-mix(in srgb,var(--acb) 11%,transparent)}
.tpr-dur:disabled{opacity:.45;cursor:not-allowed}

.tpr-card{padding:20px;position:relative;overflow:hidden;animation:tpRise .4s .05s ease both}
.tpr-bar{position:absolute;top:0;left:0;right:0;height:3px;background:var(--g7)}
.tpr-bar div{height:100%;background:linear-gradient(90deg,var(--acd),var(--acb));transition:width .25s linear}
.tpr-meter{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:16px;flex-wrap:wrap}
.tpr-time{font-family:'Bebas Neue',sans-serif;font-size:clamp(2.6rem,9vw,3.6rem);letter-spacing:2px;line-height:1;color:var(--w);font-variant-numeric:tabular-nums}
.tpr-time.warn{color:#f59e0b}.tpr-time.low{color:var(--bad)}
.tpr-time-sub{font-size:.7rem;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--g4);margin-top:2px}
.tpr-stats{display:flex;gap:22px}
.tpr-stat-v{font-family:'Bebas Neue',sans-serif;font-size:1.7rem;letter-spacing:1px;line-height:1}
.tpr-stat-l{font-size:.6rem;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:var(--g4);margin-top:3px}
.tpr-retry-wrap{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.tpr-retry-note{font-size:.68rem;color:var(--acb);font-weight:600}

.tpr-box{position:relative;border:1.5px solid var(--g6);border-radius:14px;background:var(--g75);padding:16px 18px;cursor:text;transition:border-color .2s,box-shadow .2s}
.tpr-box.focus{border-color:var(--acb);box-shadow:0 0 0 3px color-mix(in srgb,var(--acb) 12%,transparent)}
.tpr-text{position:relative;height:calc(1.95em * 3 + 4px);overflow:hidden;scroll-behavior:smooth;
  font-family:'Courier Prime',monospace;font-size:clamp(1.05rem,2.6vw,1.4rem);line-height:1.95;overflow-wrap:anywhere;user-select:none}
.tpr-text.hi{font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:clamp(1.05rem,2.6vw,1.35rem);line-height:2.1;height:calc(2.1em * 3 + 4px)}
.tpr-text-in{position:relative}
.tpr-hint{font-size:.76rem;color:var(--g4);text-align:center;margin-top:12px;line-height:1.5}

.tpr-res{animation:tpRise .4s ease both}
.tpr-grade{text-align:center;margin-bottom:18px}
.tpr-grade-i{font-size:2.6rem;margin-bottom:4px}
.tpr-grade-l{font-family:'Bebas Neue',sans-serif;font-size:clamp(2rem,7vw,2.8rem);letter-spacing:3px;line-height:1.1}
.tpr-grade-s{font-size:.74rem;color:var(--g4);letter-spacing:1.5px;text-transform:uppercase;margin-top:4px}
.tpr-pb{display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;background:color-mix(in srgb,var(--ok) 14%,transparent);border:1px solid color-mix(in srgb,var(--ok) 35%,transparent);color:var(--ok);font-size:.72rem;font-weight:800}
.tpr-big{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--g6);border-radius:14px;overflow:hidden;margin-bottom:14px}
.tpr-big>div{padding:18px 8px;text-align:center;background:var(--g75)}
.tpr-big>div+div{border-left:1px solid var(--g6)}
.tpr-big-v{font-family:'Bebas Neue',sans-serif;font-size:clamp(2rem,8vw,2.7rem);letter-spacing:2px;line-height:1}
.tpr-big-l{font-size:.62rem;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--g4);margin-top:5px}
.tpr-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
.tpr-grid>div{padding:10px 8px;border-radius:10px;background:var(--g75);text-align:center}
.tpr-grid b{display:block;font-size:1rem;color:var(--w)}
.tpr-grid span{font-size:.62rem;color:var(--g4);font-weight:600}
.tpr-cut{padding:14px 16px;border-radius:12px;border:1px solid var(--g6);background:var(--g75);margin-bottom:14px}
.tpr-cut-row{display:flex;justify-content:space-between;gap:8px;font-size:.72rem;font-weight:700;color:var(--g4);margin-bottom:8px;text-transform:uppercase;letter-spacing:.8px}
.tpr-cut-row b{color:var(--acb)}
.tpr-cut-bar{height:7px;border-radius:50px;background:var(--g7);overflow:hidden}
.tpr-cut-bar div{height:100%;background:linear-gradient(90deg,var(--acd),var(--acb));border-radius:50px;transition:width 1s ease}
.tpr-cut p{font-size:.74rem;color:var(--g4);margin-top:8px}
.tpr-note{padding:11px 14px;border-radius:12px;background:color-mix(in srgb,var(--acb) 8%,transparent);border:1px solid color-mix(in srgb,var(--acb) 22%,transparent);font-size:.76rem;line-height:1.6;color:var(--g3);margin-bottom:14px}
.tpr-actions{display:flex;flex-direction:column;align-items:center;gap:8px}
.tpr-actions .tp-btn{width:100%}

@media (max-width:560px){
  .tpr{padding:14px 14px calc(48px + env(safe-area-inset-bottom))}
  .tpr-durs{gap:6px}
  .tpr-dur{font-size:1.15rem;min-height:48px}
  .tpr-card{padding:16px 14px}
  .tpr-meter{gap:12px}
  .tpr-stats{gap:16px;width:100%;justify-content:space-between;order:3}
  .tpr-retry-wrap{align-items:flex-end}
  .tpr-box{padding:12px 14px}
  .tpr-grid{grid-template-columns:repeat(2,1fr)}
}
`;

/**
 * config: { lang, passages, cpw, cutoff, grades:[{min,label,color,icon}], L:{...labels}, fontClass }
 */
function TimedPractice({ config, initialSeconds = 60, onBack, themeState, layoutName }) {
  const { lang, passages, cpw, cutoff, grades, L, fontClass = "" } = config;
  const [theme, setTheme] = useThemeState(themeState);

  const start = DURATIONS.some((d) => d.sec === initialSeconds) ? initialSeconds : 60;
  const [total, setTotal] = useState(start);
  const [text, setText] = useState(() => buildText(passages, start, cpw));
  const [input, setInput] = useState("");
  const [status, setStatus] = useState("idle"); // idle → running (first keystroke) → done
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState(null);
  const [retries, setRetries] = useState(0);   // 1 = next retry brings a new passage
  const [focused, setFocused] = useState(false);
  const [best, setBest] = useState(() => loadBest(lang, start));
  const [isNewBest, setIsNewBest] = useState(false);

  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const startRef = useRef(0);
  const doneRef = useRef(false);
  const latest = useRef({ text, input: "", total });
  latest.current.text = text;
  latest.current.total = total;

  const focusInput = useCallback(() => requestAnimationFrame(() => inputRef.current?.focus()), []);
  useEffect(() => { focusInput(); }, [focusInput]);

  const finish = useCallback((val, secs) => {
    if (doneRef.current) return;
    doneRef.current = true;
    const { text: t, total: tot } = latest.current;
    const { correct, errors } = score(t, val);
    const s = {
      wpm: calcWpm(correct, cpw, secs),
      accuracy: val.length ? Math.round((correct / val.length) * 100) : 100,
      errors, correctChars: correct, totalChars: val.length,
    };
    setElapsed(secs);
    setStats(s);
    setStatus("done");
    inputRef.current?.blur();
    try {
      const prev = loadBest(lang, tot);
      if (s.wpm > 0 && (!prev || s.wpm > prev.wpm)) {
        localStorage.setItem(bestKey(lang, tot), JSON.stringify({ wpm: s.wpm, accuracy: s.accuracy }));
        setBest({ wpm: s.wpm, accuracy: s.accuracy });
        setIsNewBest(!!prev);
      }
    } catch {}
  }, [cpw, lang]);

  /* timer: runs only after the first keystroke */
  useEffect(() => {
    if (status !== "running") return undefined;
    const id = setInterval(() => {
      const e = (performance.now() - startRef.current) / 1000;
      if (e >= latest.current.total) { clearInterval(id); finish(latest.current.input, latest.current.total); }
      else setElapsed(e);
    }, 200);
    return () => clearInterval(id);
  }, [status, finish]);

  const handleChange = (e) => {
    if (doneRef.current) return;
    const val = e.target.value;
    if (val.length > text.length) return;
    if (status === "idle" && val.length > 0) {
      startRef.current = performance.now();
      setStatus("running");
    }
    latest.current.input = val;
    setInput(val);
    if (val.length === text.length) finish(val, Math.min(total, (performance.now() - startRef.current) / 1000));
  };

  const reset = useCallback((fresh, secs) => {
    doneRef.current = false;
    latest.current.input = "";
    setInput(""); setElapsed(0); setStats(null); setStatus("idle"); setIsNewBest(false);
    if (fresh) setText(buildText(passages, secs, cpw));
    focusInput();
  }, [passages, cpw, focusInput]);

  // Retry: first click replays the same passage, the second click loads a new one.
  const handleRetry = () => {
    if (retries >= 1) { setRetries(0); reset(true, total); }
    else { setRetries(1); reset(false, total); }
  };

  const selectDuration = (sec) => {
    if (status === "running" || sec === total) return;
    setTotal(sec);
    setBest(loadBest(lang, sec));
    setRetries(0);
    reset(true, sec);
  };

  /* ── derived ── */
  const tokens = useMemo(() => tokenize(text), [text]);
  const counts = useMemo(() => score(text, input), [text, input]);
  const curIdx = useMemo(() => {
    for (let i = 0; i < tokens.length; i++) if (input.length < tokens[i].start + tokens[i].text.length) return i;
    return Math.max(0, tokens.length - 1);
  }, [tokens, input.length]);

  // keep the active line in the middle of the 3-line window
  useLayoutEffect(() => {
    const box = boxRef.current;
    const el = box?.querySelector("[data-cur]");
    if (!box || !el) return;
    const lh = parseFloat(getComputedStyle(box).lineHeight) || 30;
    box.scrollTop = Math.max(0, el.offsetTop - lh);
  }, [curIdx, text]);

  const remaining = Math.max(0, Math.ceil(total - elapsed));
  const timeCls = remaining <= total * 0.15 ? "low" : remaining <= total * 0.4 ? "warn" : "";
  const liveWpm = status === "idle" ? 0 : calcWpm(counts.correct, cpw, elapsed);
  const liveAcc = input.length ? Math.round((counts.correct / input.length) * 100) : 100;
  const unitLabel = (d) => `${d.n}${L[d.unit]}`;
  const grade = stats && (grades.find((g) => stats.wpm >= g.min) || grades[grades.length - 1]);
  const handleBack = onBack || (() => window.history.back());

  return (
    <div className={`tp ${fontClass}`} data-pqtheme={theme} data-lang={lang === "hi" ? "hi" : "en"}>
      <style>{THEME_CSS}{CSS}</style>
      <div className="tpr">
        <div className="tpr-top">
          <button className="tp-back" onClick={handleBack}>← {L.back}</button>
          <PqThemeToggle theme={theme} setTheme={setTheme} />
        </div>

        <div className="tpr-head">
          <h1 className="tpr-title">{L.title}</h1>
          <p className="tpr-sub">{layoutName ? L.layoutTip(layoutName) : L.subtitle}</p>
        </div>

        <div className="tpr-label">
          <span>{L.chooseTime}</span>
          <span className="tpr-best">{L.best}: {best ? `${best.wpm} WPM` : "—"}</span>
        </div>
        <div className="tpr-durs" role="radiogroup" aria-label={L.chooseTime}>
          {DURATIONS.map((d) => (
            <button key={d.sec} role="radio" aria-checked={d.sec === total}
              className={`tpr-dur${d.sec === total ? " on" : ""}`}
              disabled={status === "running"} onClick={() => selectDuration(d.sec)}>
              {d.n}<small>{L[d.unit]}</small>
            </button>
          ))}
        </div>

        <div className="tp-card tpr-card">
          <div className="tpr-bar"><div style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} /></div>

          {status !== "done" ? (
            <>
              <div className="tpr-meter">
                <div>
                  <div className={`tpr-time ${timeCls}`} aria-live="off">{fmt(remaining)}</div>
                  <div className="tpr-time-sub">{status === "idle" ? L.timeIdle : L.time}</div>
                </div>
                <div className="tpr-stats">
                  <div><div className="tpr-stat-v" style={{ color: "var(--acb)" }}>{liveWpm}</div><div className="tpr-stat-l">WPM</div></div>
                  <div><div className="tpr-stat-v" style={{ color: "var(--ok)" }}>{liveAcc}%</div><div className="tpr-stat-l">{L.accuracy}</div></div>
                  <div><div className="tpr-stat-v" style={{ color: counts.errors > 5 ? "var(--bad)" : "var(--g2)" }}>{counts.errors}</div><div className="tpr-stat-l">{L.errors}</div></div>
                </div>
                <div className="tpr-retry-wrap">
                  <button className="tp-btn ghost" style={{ minHeight: 40, padding: "0 16px" }} onClick={handleRetry}>↻ {L.retry}</button>
                  {retries === 1 && <span className="tpr-retry-note">{L.retryNote}</span>}
                </div>
              </div>

              <div className={`tpr-box${focused ? " focus" : ""}`}>
                <div ref={boxRef} className={`tpr-text ${lang === "hi" ? "hi" : ""}`}>
                  <div className="tpr-text-in">
                    {tokens.map((tok) => (
                      <Word key={tok.start} text={tok.text} isCur={tok.idx === curIdx}
                        typed={input.slice(tok.start, tok.start + tok.text.length)} />
                    ))}
                  </div>
                </div>
                {!focused && <div className="tpr-focus-hint tp-focus-hint">{L.focus}</div>}
                <textarea ref={inputRef} className="tp-hidden-input" value={input}
                  onChange={handleChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                  onPaste={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}
                  spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off"
                  aria-label={L.inputLabel} />
              </div>
              <p className="tpr-hint">{status === "idle" ? L.hintIdle : L.hintRun}</p>
            </>
          ) : (
            <div className="tpr-res" aria-live="polite">
              <div className="tpr-grade">
                <div className="tpr-grade-i">{grade.icon}</div>
                <div className="tpr-grade-l" style={{ color: grade.color }}>{grade.label}</div>
                <div className="tpr-grade-s">{unitLabel(DURATIONS.find((d) => d.sec === total))} · {L.done}</div>
                {isNewBest && <span className="tpr-pb">🏅 {L.newBest}</span>}
              </div>

              <div className="tpr-big">
                <div><div className="tpr-big-v" style={{ color: "var(--acb)" }}>{stats.wpm}</div><div className="tpr-big-l">WPM</div></div>
                <div><div className="tpr-big-v" style={{ color: "var(--ok)" }}>{stats.accuracy}%</div><div className="tpr-big-l">{L.accuracy}</div></div>
                <div><div className="tpr-big-v" style={{ color: stats.errors > 10 ? "var(--bad)" : "var(--g2)" }}>{stats.errors}</div><div className="tpr-big-l">{L.errors}</div></div>
              </div>

              <div className="tpr-grid">
                <div><b>{stats.totalChars}</b><span>{L.charsTyped}</span></div>
                <div><b style={{ color: "var(--ok)" }}>{stats.correctChars}</b><span>{L.correct}</span></div>
                <div><b style={{ color: stats.errors ? "var(--bad)" : "var(--ok)" }}>{stats.errors}</b><span>{L.wrong}</span></div>
                <div><b>{Math.floor(stats.correctChars / cpw)}</b><span>{L.words}</span></div>
              </div>

              <div className="tpr-cut">
                <div className="tpr-cut-row"><span>{L.cutoffTitle} ({cutoff} WPM)</span><b>{stats.wpm}/{cutoff}</b></div>
                <div className="tpr-cut-bar"><div style={{ width: `${Math.min(100, (stats.wpm / cutoff) * 100)}%` }} /></div>
                <p>{stats.wpm >= cutoff ? L.cutoffPass : L.cutoffMiss(cutoff - stats.wpm)}</p>
              </div>

              {L.note && <div className="tpr-note">⚠ {L.note}</div>}

              <div className="tpr-actions">
                <button className="tp-btn primary" onClick={handleRetry}>↻ {L.retry}</button>
                <span className="tpr-retry-note" style={{ color: "var(--g4)" }}>
                  {retries === 1 ? L.retryNote : L.retryHint}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══ Language config + page ═══ */
const PASSAGES = [
  "The Indian government has taken several steps to improve the infrastructure of the country. Roads, railways, and airways have been developed to connect remote areas with major cities. The economy is growing at a steady pace and new opportunities are being created for the youth of the nation.",
  "Education plays a vital role in the development of any nation. A well educated population can contribute significantly to the growth of the country. The government has launched several schemes to promote literacy and provide quality education to children in rural and urban areas.",
  "Science and technology have transformed the way people live and work. Modern inventions have made life easier and more comfortable for millions of people around the world. The internet has connected people across different countries and has opened new avenues for communication and trade.",
  "Agriculture is the backbone of the Indian economy. A large portion of the population depends on farming for their livelihood. The government has introduced various schemes to help farmers increase their productivity and improve their standard of living through modern techniques.",
  "The constitution of India guarantees fundamental rights to all citizens. Every person has the right to equality before the law regardless of their caste religion or gender. The judiciary plays an important role in protecting these rights and ensuring justice for all people.",
  "Health is the most important asset a person can have. A healthy body and mind are essential for leading a productive and fulfilling life. The government has established hospitals and health centres across the country to provide affordable medical care to all sections of society.",
  "Environmental protection has become one of the most pressing challenges of our time. Pollution and climate change are threatening the natural balance of our planet. It is the responsibility of every citizen to take care of the environment and preserve it for future generations.",
  "Sports play an important role in building character and promoting physical fitness among the youth. The government has been investing in sports infrastructure and training programmes to help Indian athletes compete at the international level and bring glory to the nation.",
];

const CONFIG = {
  lang: "en",
  passages: PASSAGES,
  cpw: 5,
  cutoff: 35,
  grades: [
    { min: 50, label: "Excellent",  color: "var(--ok)",   icon: "🏆" },
    { min: 35, label: "Good",       color: "var(--info)", icon: "🎯" },
    { min: 20, label: "Average",    color: "var(--acb)",  icon: "📈" },
    { min: 0,  label: "Keep going", color: "var(--bad)",  icon: "💪" },
  ],
  L: {
    back: "Back", title: "Timed Practice", subtitle: "Pick a time, then just start typing. The timer begins with your first keystroke.",
    chooseTime: "Choose time", best: "Best", sec: "s", min: " min",
    time: "Time left", timeIdle: "Starts when you type", accuracy: "Accuracy", errors: "Errors",
    retry: "Retry", retryNote: "Retry again for a new passage", retryHint: "Retry replays this passage. Retry twice for a new one.",
    focus: "Click here to start typing", inputLabel: "Typing area",
    hintIdle: "Read the first line, then start typing. Accuracy first, speed will follow.", hintRun: "Keep going. Backspace fixes mistakes.",
    done: "Practice complete", newBest: "New personal best!",
    charsTyped: "Typed", correct: "Correct", wrong: "Wrong", words: "Words",
    cutoffTitle: "SSC cut-off",
    cutoffPass: "🎉 You've crossed the SSC cut-off. Keep it up!",
    cutoffMiss: (n) => `${n} more WPM to reach the SSC CHSL cut-off`,
    note: null,
  },
};

export default function EnglishPractice({ duration = 1, onBack, themeState }) {
  const location = useLocation();
  const navigate = useNavigate();
  const minutes = location.state?.duration || duration;
  return (
    <TimedPractice
      config={CONFIG}
      initialSeconds={minutes * 60}
      themeState={themeState}
      onBack={onBack || (() => navigate(-1))}
    />
  );
}
