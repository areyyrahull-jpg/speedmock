import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePqTheme, PqThemeToggle } from "../../services/usePqTheme";

/* ═══ Theme + fonts (built in, so this page needs no other file) ═══ */
/* Fonts are loaded once (not re-@imported on every render) */
if (typeof document !== "undefined" && !document.getElementById("tp-fonts")) {
  const l = document.createElement("link");
  l.id = "tp-fonts";
  l.rel = "stylesheet";
  l.href =
    "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;500;600;700;800&family=Courier+Prime:wght@400;700&family=Noto+Sans+Devanagari:wght@400;600&display=swap";
  document.head.appendChild(l);
}

/** Pages receive [theme, setTheme] from the hub so every tab stays in sync;
 *  standalone usage falls back to the hook. */
function useThemeState(external) {
  const own = usePqTheme();
  return external || own;
}

/* One palette for all typing pages. `data-lang="hi"` swaps pink for orange. */
const THEME_CSS = `
.tp{
  --g9:#0e0e12;--g8:#18181f;--g75:#1e1e28;--g7:#252532;--g6:#32323f;--g4:#7a7a90;--g3:#9a9ab0;--g2:#c8c8d8;--w:#ffffff;
  --ac:#e91e8c;--acb:#ff3aaa;--acd:#b5005f;
  --ok:#22c55e;--bad:#ef4444;--info:#4db6f7;--star:#fbbf24;
  min-height:100vh;min-height:100dvh;background:var(--g9);color:var(--g2);
  font-family:'Outfit',sans-serif;-webkit-tap-highlight-color:transparent;
  background-image:radial-gradient(ellipse 60% 35% at 50% 0%,color-mix(in srgb,var(--acb) 9%,transparent),transparent 60%);
}
.tp[data-lang="hi"]{--ac:#ff6f00;--acb:#ffa726;--acd:#e65100}
.tp[data-pqtheme="light"]{
  --g9:#f5f5f8;--g8:#ffffff;--g75:#eeeef4;--g7:#e4e4ec;--g6:#d4d4df;--g4:#6b6b80;--g3:#5a5a70;--g2:#1a1a2e;--w:#1a1a2e;
  --ac:#c026d3;--acb:#d946ef;--acd:#9c1abf;--ok:#059669;--bad:#dc2626;--info:#0284c7;--star:#f59e0b;
}
.tp[data-pqtheme="light"][data-lang="hi"]{--ac:#b45309;--acb:#d97706;--acd:#92400e}
.tp[data-pqtheme="yellow"]{
  --g9:#f4ecd8;--g8:#ede0c4;--g75:#e8dab8;--g7:#ddd0a8;--g6:#d0c090;--g4:#7a6a50;--g3:#5a4a34;--g2:#2e1f0a;--w:#2e1f0a;
  --ac:#b45309;--acb:#d97706;--acd:#92400e;--ok:#047857;--bad:#b91c1c;--info:#0369a1;--star:#d97706;
}
.tp *,.tp *::before,.tp *::after{box-sizing:border-box}
.tp h1,.tp h2,.tp h3,.tp p{margin:0}
.tp button{font-family:inherit;cursor:pointer}
.tp button:focus-visible{outline:2px solid var(--acb);outline-offset:2px}
.tp-display{font-family:'Bebas Neue',sans-serif;font-weight:400;letter-spacing:2px}

/* theme toggle */
.tp .pq-theme-toggle{display:flex;align-items:center;gap:3px;background:var(--g8);border:1px solid var(--g6);border-radius:999px;padding:3px;flex-shrink:0}
.tp .pq-theme-btn{width:30px;height:30px;border-radius:50%;border:0;background:transparent;font-size:14px;display:flex;align-items:center;justify-content:center;opacity:.5;transition:opacity .15s,background .15s}
.tp .pq-theme-btn.active{opacity:1;background:color-mix(in srgb,var(--w) 10%,transparent);box-shadow:0 0 0 1px var(--g6)}

/* shared bits */
.tp-back{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0;background:none;border:0;color:var(--g4);font-size:.84rem;font-weight:600;transition:color .15s}
.tp-card{background:var(--g8);border:1px solid var(--g6);border-radius:18px}
.tp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 22px;border-radius:12px;border:1px solid transparent;font-size:.88rem;font-weight:700;transition:transform .15s,box-shadow .15s,border-color .15s,color .15s}
.tp-btn.primary{background:linear-gradient(135deg,var(--acb),var(--acd));color:#fff;box-shadow:0 4px 18px color-mix(in srgb,var(--acb) 35%,transparent)}
.tp-btn.ghost{background:transparent;border-color:var(--g6);color:var(--g3)}
.tp-btn:disabled{opacity:.5;cursor:not-allowed}
.tp-stars{display:inline-flex;gap:2px;line-height:1}
.tp-star{color:var(--g6)}
.tp-star.on{color:var(--star)}
.tp-star.pop{animation:tpPop .45s cubic-bezier(.34,1.56,.64,1) both}

/* typed characters */
.tp .c{color:var(--g4)}
.tp .c-ok{color:var(--ok)}
.tp .c-bad{color:var(--bad);background:color-mix(in srgb,var(--bad) 18%,transparent);border-radius:2px}
.tp .c-cur{color:var(--w);border-bottom:2px solid var(--acb)}

/* invisible textarea laid over the text: click/tap anywhere to type, soft keyboards just work */
.tp-hidden-input{position:absolute;inset:0;width:100%;height:100%;opacity:0;resize:none;border:0;outline:0;background:transparent;color:transparent;caret-color:transparent;font-size:16px;z-index:2;cursor:text}
.tp-focus-hint{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;text-align:center;padding:12px;border-radius:inherit;pointer-events:none;
  background:color-mix(in srgb,var(--g75) 72%,transparent);backdrop-filter:blur(2px);font-size:.9rem;font-weight:700;color:var(--g3)}

@keyframes tpPop{0%{opacity:0;transform:scale(.3) rotate(-25deg)}100%{opacity:1;transform:none}}
@keyframes tpRise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media (hover:hover){
  .tp-back:hover{color:var(--acb)}
  .tp-btn.primary:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 8px 26px color-mix(in srgb,var(--acb) 50%,transparent)}
  .tp-btn.ghost:hover:not(:disabled){border-color:var(--acb);color:var(--acb)}
}
@media (prefers-reduced-motion:reduce){
  .tp *,.tp *::before,.tp *::after{animation:none!important;transition:none!important}
}
`;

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
  const firstRef = useRef([]);                          // first attempt at each position: 1 = right, 0 = wrong
  const tallyRef = useRef({ attempted: 0, correct: 0 }); // accuracy is built only from first attempts
  const latest = useRef({ text, input: "", total });
  latest.current.text = text;
  latest.current.total = total;

  const focusInput = useCallback(() => requestAnimationFrame(() => inputRef.current?.focus()), []);
  useEffect(() => { focusInput(); }, [focusInput]);

  const finish = useCallback((val, secs) => {
    if (doneRef.current) return;
    doneRef.current = true;
    const { text: t, total: tot } = latest.current;
    const { correct: net } = score(t, val);              // characters that are right in the final text (for speed)
    const { attempted, correct } = tallyRef.current;     // first attempts (for accuracy)
    const s = {
      wpm: calcWpm(net, cpw, secs),
      accuracy: attempted ? Math.round((correct / attempted) * 100) : 100,
      errors: attempted - correct, correctChars: correct, totalChars: attempted, netChars: net,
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
    // Accuracy counts only the FIRST attempt at each position. Backspacing and retyping never changes it.
    const prev = latest.current.input;
    if (val.length > prev.length) {
      const f = firstRef.current, tl = tallyRef.current;
      for (let i = prev.length; i < val.length; i++) {
        if (f[i] === undefined) {
          const ok = val[i] === text[i];
          f[i] = ok ? 1 : 0;
          tl.attempted++;
          if (ok) tl.correct++;
        }
      }
    }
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
    firstRef.current = [];
    tallyRef.current = { attempted: 0, correct: 0 };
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
  const liveWpm = status === "idle" ? 0 : calcWpm(counts.correct, cpw, Math.max(elapsed, 4)); // smooth the first seconds
  const tally = tallyRef.current;
  const liveAcc = tally.attempted ? Math.round((tally.correct / tally.attempted) * 100) : 100;
  const liveErrors = tally.attempted - tally.correct;

  // keep the caret at the end and block moves that would let people edit earlier text
  const caretToEnd = (e) => { const t = e.target, n = t.value.length; if (t.selectionStart !== n || t.selectionEnd !== n) t.setSelectionRange(n, n); };
  const guardKeys = (e) => {
    if (["ArrowLeft", "ArrowUp", "Home", "PageUp", "Delete"].includes(e.key) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a")) e.preventDefault();
  };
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
                  <div><div className="tpr-stat-v" style={{ color: liveErrors > 5 ? "var(--bad)" : "var(--g2)" }}>{liveErrors}</div><div className="tpr-stat-l">{L.errors}</div></div>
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
                  onKeyDown={guardKeys} onKeyUp={caretToEnd} onClick={caretToEnd} onSelect={caretToEnd}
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
                <div><b>{Math.floor(stats.netChars / cpw)}</b><span>{L.words}</span></div>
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
  "भारत सरकार ने देश के विकास के लिए अनेक महत्वपूर्ण कदम उठाए हैं। सड़कों, रेलवे और हवाई मार्गों का विकास किया गया है ताकि दूरदराज के क्षेत्रों को प्रमुख शहरों से जोड़ा जा सके। अर्थव्यवस्था निरंतर प्रगति कर रही है और युवाओं के लिए नए अवसर सृजित हो रहे हैं।",
  "शिक्षा किसी भी राष्ट्र के विकास में महत्वपूर्ण भूमिका निभाती है। एक शिक्षित जनसंख्या देश की प्रगति में महत्वपूर्ण योगदान दे सकती है। सरकार ने साक्षरता को बढ़ावा देने और ग्रामीण तथा शहरी क्षेत्रों के बच्चों को गुणवत्तापूर्ण शिक्षा प्रदान करने के लिए अनेक योजनाएं शुरू की हैं।",
  "विज्ञान और प्रौद्योगिकी ने लोगों के जीवन और कार्य करने के तरीके को बदल दिया है। आधुनिक आविष्कारों ने दुनिया भर के लाखों लोगों के जीवन को आसान और अधिक आरामदायक बना दिया है। इंटरनेट ने विभिन्न देशों के लोगों को जोड़ा है और संचार तथा व्यापार के नए रास्ते खोले हैं।",
  "कृषि भारतीय अर्थव्यवस्था की रीढ़ है। जनसंख्या का एक बड़ा हिस्सा अपनी आजीविका के लिए खेती पर निर्भर है। सरकार ने किसानों को आधुनिक तकनीकों के माध्यम से उनकी उत्पादकता बढ़ाने और जीवन स्तर सुधारने में मदद करने के लिए विभिन्न योजनाएं शुरू की हैं।",
  "भारत का संविधान सभी नागरिकों को मौलिक अधिकारों की गारंटी देता है। प्रत्येक व्यक्ति को जाति, धर्म या लिंग की परवाह किए बिना कानून के समक्ष समानता का अधिकार है। न्यायपालिका इन अधिकारों की रक्षा करने और सभी लोगों के लिए न्याय सुनिश्चित करने में महत्वपूर्ण भूमिका निभाती है।",
  "स्वास्थ्य सबसे महत्वपूर्ण संपत्ति है जो एक व्यक्ति के पास हो सकती है। एक स्वस्थ शरीर और मन एक उत्पादक और संतोषजनक जीवन जीने के लिए आवश्यक है। सरकार ने समाज के सभी वर्गों को किफायती चिकित्सा सेवा प्रदान करने के लिए पूरे देश में अस्पताल और स्वास्थ्य केंद्र स्थापित किए हैं।",
  "पर्यावरण संरक्षण हमारे समय की सबसे गंभीर चुनौतियों में से एक बन गया है। प्रदूषण और जलवायु परिवर्तन हमारे ग्रह के प्राकृतिक संतुलन को खतरे में डाल रहे हैं। प्रत्येक नागरिक की जिम्मेदारी है कि वह पर्यावरण की देखभाल करे और इसे भावी पीढ़ियों के लिए सुरक्षित रखे।",
  "खेल चरित्र निर्माण और युवाओं में शारीरिक स्वास्थ्य को बढ़ावा देने में महत्वपूर्ण भूमिका निभाते हैं। सरकार भारतीय एथलीटों को अंतरराष्ट्रीय स्तर पर प्रतिस्पर्धा करने में मदद करने के लिए खेल बुनियादी ढांचे और प्रशिक्षण कार्यक्रमों में निवेश कर रही है।",
];

const CONFIG = {
  lang: "hi",
  fontClass: "tp-hi",
  passages: PASSAGES,
  cpw: 4.5, // average Hindi word ≈ 4.5 characters
  cutoff: 30,
  grades: [
    { min: 40, label: "शानदार!",      color: "var(--ok)",   icon: "🏆" },
    { min: 30, label: "अच्छा!",        color: "var(--info)", icon: "🎯" },
    { min: 18, label: "ठीक है",        color: "var(--acb)",  icon: "📈" },
    { min: 0,  label: "कोशिश जारी!", color: "var(--bad)",  icon: "💪" },
  ],
  L: {
    back: "वापस", title: "टाइमड अभ्यास", subtitle: "समय चुनें और टाइप करना शुरू करें। पहली कुंजी दबाते ही टाइमर चालू हो जाएगा।",
    layoutTip: (name) => `सुनिश्चित करें कि आपका सिस्टम ${name} पर सेट है। पहली कुंजी दबाते ही टाइमर शुरू होगा।`,
    chooseTime: "समय चुनें", best: "सर्वश्रेष्ठ", sec: " सेक", min: " मिनट",
    time: "शेष समय", timeIdle: "टाइप करते ही शुरू", accuracy: "सटीकता", errors: "गलतियाँ",
    retry: "फिर से करें", retryNote: "फिर से दबाने पर नया अनुच्छेद आएगा", retryHint: "एक बार दबाने पर यही अनुच्छेद, दो बार दबाने पर नया।",
    focus: "टाइप करने के लिए यहाँ क्लिक करें", inputLabel: "टाइपिंग क्षेत्र",
    hintIdle: "पहली पंक्ति पढ़ें और टाइप करना शुरू करें। पहले सटीकता, फिर गति।", hintRun: "टाइप करते रहें। गलती सुधार सकते हैं, पर सटीकता पहली कोशिश से गिनी जाती है।",
    done: "अभ्यास पूर्ण", newBest: "नया व्यक्तिगत रिकॉर्ड!",
    charsTyped: "टाइप किए", correct: "सही", wrong: "गलत", words: "शब्द",
    cutoffTitle: "SSC कट-ऑफ",
    cutoffPass: "🎉 आपने SSC हिंदी टाइपिंग कट-ऑफ पार कर लिया है!",
    cutoffMiss: (n) => `SSC CHSL हिंदी कट-ऑफ तक पहुँचने के लिए ${n} और WPM चाहिए`,
    note: "SSC नियम: मात्रा की गलती = आधी गलती (Half Error)। 10 आधी गलतियाँ = 1 पूरी गलती।",
  },
};

export default function HindiPractice({ duration = 1, layout = "kruti", onBack, themeState }) {
  const location = useLocation();
  const navigate = useNavigate();
  const minutes = location?.state?.duration || duration;
  const lay = location?.state?.layout || layout;
  return (
    <TimedPractice
      config={CONFIG}
      initialSeconds={minutes * 60}
      layoutName={lay === "kruti" ? "Kruti Dev" : "Mangal / Inscript"}
      themeState={themeState}
      onBack={onBack || (() => navigate("/hindihome"))}
    />
  );
}
