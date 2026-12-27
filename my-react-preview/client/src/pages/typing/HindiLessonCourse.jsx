import { useState, useEffect, useRef, useCallback, useMemo, memo } from "react";
import { useNavigate } from "react-router-dom";
import { PqThemeToggle } from "../../services/usePqTheme";
import {
  HINDI_MODULES, TIERS, FINGER_COLORS, FINGER_LABELS, KEYBOARD_LAYOUT, UNLOCK_THRESHOLD, renderHindi,
} from "./hindiLessonData";
import { THEME_CSS, useThemeState, Stars } from "./typingShared";

/* ═══════════════════════════════════════════════════════════════════
   LEVEL SYSTEM — every lesson has 7 levels (timed sprints) of rising
   difficulty. Level text is built from the lesson's own drills/keys,
   so hindiLessonData needs no changes. Tweak LEVEL_SPECS to retune.
   Accuracy counts only the FIRST attempt at each character.
═══════════════════════════════════════════════════════════════════ */
const STORAGE_KEY = "speedmock_typing_progress_hi";
const LEVELS = 7;
const LEVEL_SPECS = [
  { name: "वार्म-अप",       hint: "एक-एक कुंजी, बार-बार",           wpm: 8,  secs: 45, guide: "full" },
  { name: "कुंजी जोड़ियाँ", hint: "दो कुंजियों के जोड़े",            wpm: 10, secs: 45, guide: "full" },
  { name: "छोटे शब्द",      hint: "छोटे शब्द",                     wpm: 12, secs: 45, guide: "full" },
  { name: "शब्द प्रवाह",    hint: "मिले-जुले शब्द, सिर्फ़ कीबोर्ड",   wpm: 15, secs: 45, guide: "keys" },
  { name: "वाक्यांश",       hint: "लंबी पंक्तियाँ, सिर्फ़ कीबोर्ड",    wpm: 17, secs: 50, guide: "keys" },
  { name: "पूरा ड्रिल",     hint: "पूरा lesson, गाइड बंद",          wpm: 20, secs: 55, guide: "off" },
  { name: "मास्टरी",        hint: "लंबा text, सख़्त लक्ष्य",          wpm: 23, secs: 60, guide: "off" },
];
const MIN_CHARS = 20; // a level needs at least this many typed characters to count
const TIER_SCALE = { beginner: 1, intermediate: 1.4, advanced: 1.8 };
const BASE_TIER = TIERS[0].id;

function goalsFor(levelNo, tierId) {
  const base = Math.min(UNLOCK_THRESHOLD?.accuracy ?? 85, 94);
  const pass = Math.min(base + Math.floor((levelNo - 1) / 3) * 2, 96);
  const wpm = Math.round(LEVEL_SPECS[levelNo - 1].wpm * (TIER_SCALE[tierId] ?? 1));
  return { pass, two: { acc: Math.min(97, pass + 3), wpm: Math.ceil(wpm * 0.7) }, three: { acc: 98, wpm } };
}
function starsFor(res, g) {
  if ((res.attempted ?? MIN_CHARS) < MIN_CHARS || res.accuracy < g.pass) return 0;
  if (res.accuracy >= g.three.acc && res.wpm >= g.three.wpm) return 3;
  if (res.accuracy >= g.two.acc && res.wpm >= g.two.wpm) return 2;
  return 1;
}

/* deterministic level text (same lesson → same text every time) */
function hashSeed(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fill = (arr, n, r) => { let out = []; while (out.length < n) out = out.concat(shuffle(arr, r)); return out.slice(0, n); };
const trimTo = (t, max) => { if (t.length <= max) return t.trim(); const cut = t.lastIndexOf(" ", max); return t.slice(0, cut > 0 ? cut : max).trim(); };

function buildLevels(lesson) {
  const r = rng(hashSeed(lesson.id));
  const drills = (lesson.drills || []).map((d) => String(d.keys || "").trim()).filter(Boolean);
  const all = drills.join(" ") || "ASDF JKL;";
  const words = [...new Set(all.split(/\s+/).filter(Boolean))];
  const chars = [...new Set(all.replace(/\s/g, "").toUpperCase().split(""))];
  const keys = (lesson.newKeys?.length ? lesson.newKeys : chars).filter((k) => k && k.trim()).slice(0, 8);
  const ks = keys.length ? keys : ["F", "J"];
  const pool = [...new Set([...ks, ...chars])];
  const short = words.filter((w) => w.length <= 4);
  const tok = ks.map((k) => k.repeat(3));
  const pairOne = () => {
    const a = ks[Math.floor(r() * ks.length)], b = pool[Math.floor(r() * pool.length)];
    return r() < 0.5 ? a + b : b + a;
  };
  const firstHalf = drills.slice(0, Math.max(1, Math.ceil(drills.length / 2))).join(" ");
  const gens = [
    () => shuffle([...tok, ...tok], r).join(" "),
    () => Array.from({ length: 12 }, pairOne).join(" "),
    () => fill(short.length >= 6 ? short : words, 12, r).join(" "),
    () => fill(words, 16, r).join(" "),
    (i) => (i === 0 && firstHalf.length >= 40 ? firstHalf : fill(words, 10, r).join(" ")),
    (i) => (i === 0 ? all : fill(words, 16, r).join(" ")),
    (i) => (i === 0 ? `${fill(words, 12, r).join(" ")} ${all}` : fill(words, 22, r).join(" ")),
  ];
  return gens.map((g, idx) => {
    const need = Math.ceil((LEVEL_SPECS[idx].secs / 60) * 80 * 5); // enough for a very fast typist
    let out = "", i = 0;
    while (out.length < need && i < 80) out += (out ? " " : "") + g(i++);
    return trimTo(out, need + 60);
  });
}

/* progress: { [lessonId]: { levels: { [n]: { stars, best:{wpm,accuracy} } } } } */
function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    const out = {};
    for (const [id, e] of Object.entries(raw)) {
      if (e?.levels) out[id] = e;
      else if (e?.completed) // lessons finished before levels existed stay finished
        out[id] = { levels: Object.fromEntries(Array.from({ length: LEVELS }, (_, i) => [i + 1, { stars: 1, best: e.best || null }])) };
    }
    return out;
  } catch { return {}; }
}
const saveProgress = (p) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch {} };

function summarize(entry) {
  let stars = 0, passed = 0, bestWpm = null, bestAcc = null;
  for (let n = 1; n <= LEVELS; n++) {
    const l = entry?.levels?.[n];
    if (!l) continue;
    stars += l.stars || 0;
    if ((l.stars || 0) >= 1) passed++;
    if (l.best) { bestWpm = Math.max(bestWpm ?? 0, l.best.wpm); bestAcc = Math.max(bestAcc ?? 0, l.best.accuracy); }
  }
  const done = passed === LEVELS;
  const ratio = stars / (LEVELS * 3);
  return { stars, passed, done, bestWpm, bestAcc, overall: done ? (ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1) : 0 };
}

/* ═══ typing guide: hands + keyboard with the Hindi character on every key ═══ */
const LEFT_FINGERS = [
  { f: "left_pinky", len: 50, angle: -18 }, { f: "left_ring", len: 62, angle: -7 },
  { f: "left_middle", len: 68, angle: 3 },  { f: "left_index", len: 60, angle: 13 },
];
const RIGHT_FINGERS = [
  { f: "right_index", len: 60, angle: -13 }, { f: "right_middle", len: 68, angle: -3 },
  { f: "right_ring", len: 62, angle: 7 },    { f: "right_pinky", len: 50, angle: 18 },
];
const SKIN = "224,172,133";

const TypingGuide = memo(function TypingGuide({ nextKey, lessonKeys, layout, mode }) {
  const mainFinger = nextKey ? KEYBOARD_LAYOUT.keyFinger[nextKey] || null : null;
  const shiftFinger = null;

  const hand = (fingers, thumbSide) => (
    <div style={{ position: "relative", width: 150, height: 128 }}>
      <div style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: 104, height: 58, borderRadius: "46% 46% 34% 34%",
        background: `linear-gradient(160deg, rgba(${SKIN},0.5), rgba(${SKIN},0.32))`, border: `1px solid rgba(${SKIN},0.6)`, boxShadow: "0 6px 14px rgba(0,0,0,0.25)" }} />
      <div style={{ position: "absolute", bottom: 8, [thumbSide]: -2, width: 24, height: 42, borderRadius: 50, transformOrigin: "bottom center",
        transform: `rotate(${thumbSide === "left" ? -48 : 48}deg)`,
        background: mainFinger === "thumbs" ? FINGER_COLORS.thumbs : `rgba(${SKIN},0.4)`,
        border: mainFinger === "thumbs" ? `1.5px solid ${FINGER_COLORS.thumbs}` : `1px solid rgba(${SKIN},0.55)`,
        boxShadow: mainFinger === "thumbs" ? `0 0 14px ${FINGER_COLORS.thumbs}bb` : "none", transition: "all .18s ease" }} />
      <div style={{ position: "absolute", bottom: 34, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 5 }}>
        {fingers.map(({ f, len, angle }) => {
          const active = f === mainFinger || f === shiftFinger;
          const color = FINGER_COLORS[f];
          return (
            <div key={f} title={FINGER_LABELS[f]} style={{
              width: 19, height: active ? len + 10 : len, borderRadius: 50, transformOrigin: "bottom center", position: "relative",
              transform: `rotate(${angle}deg) translateY(${active ? -6 : 0}px)`,
              background: active ? `linear-gradient(180deg, ${color}, ${color}cc)` : `linear-gradient(180deg, rgba(${SKIN},0.55), rgba(${SKIN},0.32))`,
              border: active ? `1.5px solid ${color}` : `1px solid rgba(${SKIN},0.6)`,
              boxShadow: active ? `0 0 16px ${color}${f === shiftFinger ? "88" : "cc"}` : "0 2px 4px rgba(0,0,0,0.15)", transition: "all .18s ease" }}>
              <div style={{ position: "absolute", top: 3, left: "50%", transform: "translateX(-50%)", width: 9, height: 9, borderRadius: "50%",
                background: active ? "rgba(255,255,255,0.55)" : `rgba(${SKIN},0.7)` }} />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="lc-guide">
      {mode === "full" && (
        <>
          <div className="lc-hands">{hand(LEFT_FINGERS, "right")}{hand(RIGHT_FINGERS, "left")}</div>
          <div className="lc-use">
            {mainFinger && (
              <span style={{ color: FINGER_COLORS[mainFinger] }}>
                “{renderHindi(nextKey, layout)}” के लिए — {FINGER_LABELS[mainFinger]} ({nextKey} कुंजी)
              </span>
            )}
          </div>
        </>
      )}
      <div className="lc-kb">
        {KEYBOARD_LAYOUT.rows.map((row, ri) => (
          <div key={ri} className="lc-kb-row">
            {row.map((k) => {
              const color = FINGER_COLORS[KEYBOARD_LAYOUT.keyFinger[k] || "left_index"];
              const isNext = k === nextKey, inLesson = lessonKeys.includes(k);
              return (
                <div key={k} className="lc-key lc-key-hi" style={{
                  background: isNext ? color : inLesson ? color + "33" : color + "14", color: isNext ? "#fff" : color,
                  border: isNext ? `1.5px solid ${color}` : `1px solid ${color}22`, boxShadow: isNext ? `0 0 11px ${color}bb` : "none" }}>
                  <span className="lc-key-h">{renderHindi(k, layout)}</span>
                  <span className="lc-key-e">{k}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
});

/* full key → character chart for the active layout (collapsible) */
function FullKeyboardReference({ layout, collapsible = false }) {
  const [open, setOpen] = useState(!collapsible);
  return (
    <div className="tp-card lc-ref">
      <button className="lc-ref-h" onClick={() => collapsible && setOpen((o) => !o)} aria-expanded={open}>
        <span>⌨️ पूरा कीबोर्ड गाइड — {layout === "mangal" ? "Mangal / Inscript" : "Kruti Dev"}</span>
        {collapsible && <span className="lc-ref-c">{open ? "▲" : "▼"}</span>}
      </button>
      {open && (
        <div className="lc-ref-b">
          <div className="lc-kb">
            {KEYBOARD_LAYOUT.rows.map((row, ri) => (
              <div key={ri} className="lc-kb-row">
                {row.map((k) => {
                  const f = KEYBOARD_LAYOUT.keyFinger[k] || "left_index";
                  const c = FINGER_COLORS[f];
                  return (
                    <div key={k} title={FINGER_LABELS[f]} className="lc-key lc-key-hi" style={{ background: c + "16", color: c, border: `1px solid ${c}44` }}>
                      <span className="lc-key-h">{renderHindi(k, layout)}</span><span className="lc-key-e">{k}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="lc-ref-leg">
            {Object.entries(FINGER_LABELS).map(([f, label]) => (
              <span key={f}><i style={{ background: FINGER_COLORS[f] }} />{label}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══ one level: a timed sprint. Timer starts on the first keystroke. ═══ */
const WINDOW_WORDS = 12;
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

function LevelRunner({ keysText, layout, seconds, goals, lessonKeys, guideMode, onComplete }) {
  const content = useMemo(() => renderHindi(keysText, layout), [keysText, layout]); // what the learner must produce
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [guideOn, setGuideOn] = useState(guideMode !== "off");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [hud, setHud] = useState({ attempted: 0, correct: 0, streak: 0, best: 0 });

  const ref = useRef(null);
  const t0 = useRef(0);
  const doneRef = useRef(false);
  const inputRef = useRef("");
  const firstRef = useRef([]);   // first attempt at each position: 1 right / 0 wrong
  const hudRef = useRef({ attempted: 0, correct: 0, streak: 0, best: 0 });

  useEffect(() => { const id = setTimeout(() => ref.current?.focus(), 60); return () => clearTimeout(id); }, []);

  const finish = useCallback((val, secs) => {
    if (doneRef.current) return;
    doneRef.current = true;
    let net = 0;
    for (let i = 0; i < val.length; i++) if (val[i] === content[i]) net++;
    const h = hudRef.current;
    onComplete({
      wpm: Math.round(net / 5 / (Math.max(secs, 1) / 60)),
      accuracy: h.attempted ? Math.round((h.correct / h.attempted) * 100) : 0,
      attempted: h.attempted, mistakes: h.attempted - h.correct, bestStreak: h.best,
    });
  }, [content, onComplete]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const e = (performance.now() - t0.current) / 1000;
      if (e >= seconds) { clearInterval(id); finish(inputRef.current, seconds); }
      else setElapsed(e);
    }, 200);
    return () => clearInterval(id);
  }, [running, seconds, finish]);

  // The field holds the already-mapped Devanagari. New physical keys are mapped through renderHindi;
  // shorter values (backspace) are taken as they are.
  const handleChange = (e) => {
    if (doneRef.current) return;
    const raw = e.target.value;
    const prev = inputRef.current;
    let next = raw;
    if (raw.length > prev.length) {
      next = prev + renderHindi(raw.slice(prev.length), layout);
      if (next.length > content.length) next = next.slice(0, content.length);
    }
    if (next.length > prev.length) {
      // Only the first attempt at a position counts. Backspace + retype never changes accuracy.
      const h = hudRef.current, f = firstRef.current;
      for (let i = prev.length; i < next.length; i++) {
        if (f[i] !== undefined) continue;
        const ok = next[i] === content[i];
        f[i] = ok ? 1 : 0;
        h.attempted++;
        if (ok) { h.correct++; h.streak++; if (h.streak > h.best) h.best = h.streak; } else h.streak = 0;
      }
      setHud({ ...h });
    }
    inputRef.current = next;
    setInput(next);
    if (!t0.current && next.length > 0) { t0.current = performance.now(); setRunning(true); }
    if (next.length === content.length) finish(next, Math.min(seconds, (performance.now() - t0.current) / 1000));
  };

  const caretToEnd = (e) => { const t = e.target, n = t.value.length; if (t.selectionStart !== n || t.selectionEnd !== n) t.setSelectionRange(n, n); };
  const guardKeys = (e) => {
    if (["ArrowLeft", "ArrowUp", "Home", "PageUp", "Delete"].includes(e.key) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a")) e.preventDefault();
  };

  const tokens = useMemo(() => {
    const re = /\S+\s*/g, out = [];
    let m;
    while ((m = re.exec(content)) !== null) out.push({ text: m[0], start: m.index });
    return out;
  }, [content]);

  const curIdx = useMemo(() => {
    for (let i = 0; i < tokens.length; i++) if (input.length < tokens[i].start + tokens[i].text.length) return i;
    return Math.max(0, tokens.length - 1);
  }, [tokens, input.length]);

  const net = useMemo(() => { let c = 0; for (let i = 0; i < input.length; i++) if (input[i] === content[i]) c++; return c; }, [input, content]);

  const remaining = Math.max(0, Math.ceil(seconds - elapsed));
  const liveAcc = hud.attempted ? Math.round((hud.correct / hud.attempted) * 100) : 100;
  const liveWpm = running ? Math.round(net / 5 / (Math.max(elapsed, 4) / 60)) : 0;
  const liveStars = running && elapsed >= 6 ? starsFor({ accuracy: liveAcc, wpm: liveWpm, attempted: hud.attempted }, goals) : 0;
  const cheer = hud.streak >= 50 ? "🔥 रुकना मुश्किल!" : hud.streak >= 25 ? "⚡ ज़बरदस्त!" : hud.streak >= 10 ? "✨ बढ़िया स्ट्रीक" : "";
  const kc = keysText[input.length];
  const nextKey = kc && kc !== " " ? kc.toUpperCase() : null;
  const timeCls = running && remaining <= 10 ? " low" : "";

  return (
    <div>
      {guideMode !== "off" || guideOn ? (
        <TypingGuide nextKey={nextKey} lessonKeys={lessonKeys} layout={layout} mode={guideMode === "off" ? "keys" : guideMode} />
      ) : null}

      <div className="lc-hud">
        <div><b className={`lc-hud-time${timeCls}`}>{fmtTime(remaining)}</b><span>{running ? "शेष समय" : "टाइप करें"}</span></div>
        <div><b style={{ color: "var(--acb)" }}>{liveWpm}</b><span>WPM</span></div>
        <div><b style={{ color: "var(--ok)" }}>{liveAcc}%</b><span>सटीकता</span></div>
        <div><b>{hud.streak}</b><span>स्ट्रीक</span></div>
      </div>
      <div className="lc-run-bar">
        <div className="lc-bar"><div style={{ width: `${Math.min(100, (elapsed / seconds) * 100)}%`, transition: "width .2s linear" }} /></div>
        <Stars count={liveStars} size="1.15rem" />
        {guideMode === "off" && <button className="lc-mini" onClick={() => setGuideOn((v) => !v)}>{guideOn ? "गाइड छुपाएं" : "गाइड दिखाएं"}</button>}
      </div>
      <div className="lc-cheer" aria-live="polite">{cheer}</div>

      <div className={`lc-text-box${focused ? " focus" : ""}`}>
        <div className="lc-text hi">
          {tokens.slice(curIdx, curIdx + WINDOW_WORDS).map((tok) => (
            <span key={tok.start}>
              {tok.text.split("").map((ch, ci) => {
                const i = tok.start + ci;
                let cls = "c";
                if (i < input.length) cls = input[i] === ch ? "c c-ok" : "c c-bad";
                else if (i === input.length) cls = "c c-cur";
                return <span key={i} className={cls}>{ch}</span>;
              })}
            </span>
          ))}
        </div>
        {!focused && <div className="tp-focus-hint">टाइप करने के लिए यहाँ क्लिक/टैप करें</div>}
        <textarea ref={ref} className="tp-hidden-input" value={input} onChange={handleChange}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onPaste={(e) => e.preventDefault()} onKeyDown={guardKeys} onKeyUp={caretToEnd} onClick={caretToEnd} onSelect={caretToEnd}
          spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" aria-label="टाइपिंग क्षेत्र" />
      </div>
      <p className="lc-fine">टाइपिंग स्प्रिंट: {seconds} सेकंड। गलती सुधार सकते हैं, पर सटीकता पहली कोशिश से गिनी जाती है।</p>
    </div>
  );
}

/* ═══ lesson player: level map + runner + result ═══ */
function LessonPlayer({ lesson, tierId, layout, entry, isSubscribed, nextLesson, onLevelDone, onOpenLesson }) {
  const levelsText = useMemo(() => buildLevels(lesson), [lesson]);
  const sum = summarize(entry);
  const starsOf = (n) => entry?.levels?.[n]?.stars || 0;
  const isOpen = (n) => isSubscribed || n === 1 || starsOf(n - 1) >= 1;

  const firstTodo = useMemo(() => {
    for (let n = 1; n <= LEVELS; n++) if (starsOf(n) < 1) return n;
    return 1;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [levelNo, setLevelNo] = useState(firstTodo);
  const [phase, setPhase] = useState("play");
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const goals = goalsFor(levelNo, tierId);
  const spec = LEVEL_SPECS[levelNo - 1];
  const text = levelsText[levelNo - 1];
  const lessonKeys = useMemo(
    () => (lesson.newKeys?.length ? lesson.newKeys : [...new Set(text.replace(/\s/g, "").toUpperCase().split(""))]),
    [lesson, text]
  );

  const pick = (n) => { if (!isOpen(n)) return; setLevelNo(n); setPhase("play"); setAttempt((a) => a + 1); };

  const handleComplete = useCallback((res) => {
    const g = goalsFor(levelNo, tierId);
    const stars = starsFor(res, g);
    onLevelDone(lesson.id, levelNo, res, stars);
    setResult({ ...res, stars });
    setPhase("result");
  }, [levelNo, tierId, lesson.id, onLevelDone]);

  const hasNext = levelNo < LEVELS;
  const lessonFinished = sum.done && result?.stars >= 1 && levelNo === LEVELS;

  return (
    <div className="lc-player">
      <div className="tp-card lc-lhead">
        <div>
          <h2 className="lc-ltitle">{lesson.title}</h2>
          <p className="lc-linst">{lesson.instruction}</p>
        </div>
        <div className="lc-lscore">
          <Stars count={sum.overall} size="1.5rem" />
          <span>{sum.stars}/{LEVELS * 3} ★ · {sum.passed}/{LEVELS} लेवल</span>
        </div>
      </div>

      <div className="lc-levels" role="tablist" aria-label="Levels">
        {Array.from({ length: LEVELS }, (_, i) => {
          const n = i + 1, open = isOpen(n);
          return (
            <button key={n} role="tab" aria-selected={n === levelNo} disabled={!open}
              className={`lc-lv${n === levelNo ? " on" : ""}${starsOf(n) >= 1 ? " done" : ""}`} onClick={() => pick(n)}>
              <span className="lc-lv-n">{open ? n : "🔒"}</span>
              <Stars count={starsOf(n)} size=".8rem" />
              <span className="lc-lv-name">{LEVEL_SPECS[i].name}</span>
            </button>
          );
        })}
      </div>

      <div className="lc-goals">
        <span className="lc-goals-t">लेवल {levelNo} · {spec.hint} · {spec.secs} सेकंड</span>
        <span className="lc-goal"><Stars count={1} max={1} size=".8rem" /> {goals.pass}% सटीकता</span>
        <span className="lc-goal"><Stars count={2} max={2} size=".8rem" /> {goals.two.acc}% · {goals.two.wpm} WPM</span>
        <span className="lc-goal"><Stars count={3} size=".8rem" /> {goals.three.acc}% · {goals.three.wpm} WPM</span>
      </div>

      <div style={{ marginBottom: 14 }}><FullKeyboardReference layout={layout} collapsible /></div>

      {phase === "play" ? (
        <LevelRunner key={`${levelNo}-${attempt}`} keysText={text} layout={layout} seconds={spec.secs} goals={goals} lessonKeys={lessonKeys} guideMode={spec.guide} onComplete={handleComplete} />
      ) : (
        <div className="tp-card lc-res">
          <div className="lc-res-top">
            <Stars count={result.stars} size="2.6rem" pop />
            <div className="tp-display lc-res-t" style={{ color: result.stars ? "var(--ok)" : "var(--bad)" }}>
              {lessonFinished ? "Lesson पूर्ण!" : result.stars === 3 ? "शानदार!" : result.stars ? "लेवल पास" : "बस थोड़ा और"}
            </div>
          </div>
          <div className="lc-res-stats">
            <div><b style={{ color: "var(--acb)" }}>{result.wpm}</b><span>WPM</span></div>
            <div><b style={{ color: "var(--ok)" }}>{result.accuracy}%</b><span>सटीकता</span></div>
            <div><b>{result.bestStreak}</b><span>सबसे लंबी स्ट्रीक</span></div>
            <div><b>{result.stars}/3</b><span>स्टार</span></div>
          </div>
          {result.stars === 0 && <p className="lc-res-note">{result.attempted < MIN_CHARS ? `लेवल गिना जाने के लिए कम से कम ${MIN_CHARS} अक्षर टाइप करें।` : `स्टार के लिए ${goals.pass}% सटीकता चाहिए। धीरे और साफ़ टाइप करें। सुधारने पर भी गलतियाँ (${result.mistakes}) गिनी जाती हैं।`}</p>}
          {result.stars > 0 && result.stars < 3 && (
            <p className="lc-res-note">
              {result.stars === 1 ? `2 स्टार के लिए ${goals.two.acc}% और ${goals.two.wpm} WPM चाहिए।` : `3 स्टार के लिए ${goals.three.acc}% और ${goals.three.wpm} WPM चाहिए।`}
            </p>
          )}
          {lessonFinished && (
            <div className="lc-res-final">
              कुल रेटिंग <Stars count={summarize(entry).overall} size="1.3rem" /> · {summarize(entry).stars}/{LEVELS * 3} stars
            </div>
          )}
          <div className="lc-res-actions">
            <button className="tp-btn ghost" onClick={() => pick(levelNo)}>↻ लेवल दोबारा</button>
            {result.stars > 0 && hasNext && <button className="tp-btn primary" onClick={() => pick(levelNo + 1)}>अगला लेवल →</button>}
            {lessonFinished && nextLesson && <button className="tp-btn primary" onClick={() => onOpenLesson(nextLesson)}>अगला lesson →</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══ side panels ═══ */
function AdSlot({ h }) {
  const navigate = useNavigate();
  return (
    <div className="lc-ad" style={{ height: h }}>
      <span>विज्ञापन</span>
      <button onClick={() => navigate("/subscription")}>⭐ Premium से विज्ञापन हटाएं</button>
    </div>
  );
}

function PremiumPanel({ doneCount, total, starsEarned, starsMax }) {
  return (
    <div className="lc-prem">
      <div className="lc-prem-h">⭐ प्रीमियम सक्रिय</div>
      <p>कोई विज्ञापन नहीं, और हर lesson व लेवल unlocked है।</p>
      <div className="lc-prem-row"><span>पूरे lessons</span><b>{doneCount}/{total}</b></div>
      <div className="lc-bar"><div style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} /></div>
      <div className="lc-prem-row"><span>स्टार</span><b>{starsEarned}/{starsMax}</b></div>
    </div>
  );
}

const LessonCard = memo(function LessonCard({ lesson, sum, unlocked, color, onClick }) {
  return (
    <button className={`lc-lesson${unlocked ? "" : " locked"}${sum.done ? " done" : ""}`} onClick={() => onClick(lesson, unlocked)}>
      <div className="lc-lesson-top">
        <span className="lc-lesson-ic">{sum.done ? "✅" : unlocked ? "▶️" : "🔒"}</span>
        <span className="lc-lesson-t" style={sum.passed ? { color } : undefined}>{lesson.title}</span>
      </div>
      <div className="lc-lesson-mid">
        <Stars count={sum.overall} size="1.05rem" />
        <span>{sum.stars}/{LEVELS * 3}</span>
      </div>
      <div className="lc-lesson-bot">
        {unlocked ? (
          <>
            <span>{sum.passed}/{LEVELS} लेवल</span>
            {sum.bestWpm != null && <span>सर्वश्रेष्ठ {sum.bestWpm} WPM</span>}
          </>
        ) : <span>पिछला lesson पूरा करें</span>}
      </div>
    </button>
  );
});

/* ═══ main ═══ */
export default function HindiLessonCourse({ onBack, layout = "kruti", isSubscribed = false, themeState }) {
  const [theme, setTheme] = useThemeState(themeState);
  const navigate = useNavigate();
  const [progress, setProgress] = useState(loadProgress);
  const [activeTier, setActiveTier] = useState(BASE_TIER);
  const [activeModuleId, setActiveModuleId] = useState(null);
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef();

  const flash = useCallback((msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const lessonsByTier = useMemo(() => {
    const m = {};
    HINDI_MODULES.forEach((mod) => { (m[mod.tier] = m[mod.tier] || []).push(...mod.lessons); });
    return m;
  }, []);
  const lessonMeta = useMemo(() => {
    const m = {};
    HINDI_MODULES.forEach((mod) => mod.lessons.forEach((l) => { m[l.id] = { lesson: l, mod }; }));
    return m;
  }, []);

  const sums = useMemo(() => {
    const m = {};
    for (const id of Object.keys(lessonMeta)) m[id] = summarize(progress[id]);
    return m;
  }, [progress, lessonMeta]);

  const tierComplete = useCallback((tierId) => (lessonsByTier[tierId] || []).every((l) => sums[l.id]?.done), [lessonsByTier, sums]);
  const baseDone = tierComplete(BASE_TIER);
  const tierUnlocked = (tierId) => isSubscribed || tierId === BASE_TIER || baseDone;

  const isLessonUnlocked = useCallback((lesson, tierId) => {
    if (isSubscribed) return true;
    if (tierId !== BASE_TIER && !baseDone) return false;
    const list = lessonsByTier[tierId] || [];
    const i = list.findIndex((l) => l.id === lesson.id);
    return i <= 0 || !!sums[list[i - 1].id]?.done;
  }, [isSubscribed, baseDone, lessonsByTier, sums]);

  // open the module that holds the next unfinished lesson
  const pickModule = useCallback((tierId) => {
    const mods = HINDI_MODULES.filter((m) => m.tier === tierId);
    return (mods.find((m) => m.lessons.some((l) => !sums[l.id]?.done)) || mods[0])?.id ?? null;
  }, [sums]);
  useEffect(() => { setActiveModuleId(pickModule(BASE_TIER)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const totals = useMemo(() => {
    const ids = Object.keys(lessonMeta);
    return {
      lessons: ids.length,
      done: ids.filter((id) => sums[id].done).length,
      stars: ids.reduce((a, id) => a + sums[id].stars, 0),
      starsMax: ids.length * LEVELS * 3,
    };
  }, [sums, lessonMeta]);

  const handleLevelDone = useCallback((lessonId, levelNo, res, stars) => {
    setProgress((prev) => {
      const entry = prev[lessonId] || { levels: {} };
      const old = entry.levels[levelNo] || { stars: 0, best: null };
      const best = !old.best || res.wpm > old.best.wpm ? { wpm: res.wpm, accuracy: res.accuracy } : old.best;
      const next = { ...prev, [lessonId]: { ...entry, levels: { ...entry.levels, [levelNo]: { stars: Math.max(old.stars, stars), best } } } };
      saveProgress(next);
      return next;
    });
  }, []);

  const openLesson = useCallback((lesson, unlocked, tierId) => {
    if (unlocked) { setActiveLessonId(lesson.id); window.scrollTo?.({ top: 0 }); return; }
    const list = lessonsByTier[tierId] || [];
    const prev = list[list.findIndex((l) => l.id === lesson.id) - 1];
    flash(tierId !== BASE_TIER && !baseDone
      ? "इस लेवल के लिए पहले Beginner के सभी lessons पूरे करें।"
      : `इस lesson के लिए पहले “${prev?.title ?? "पिछला lesson"}” के सभी लेवल पास करें।`);
  }, [lessonsByTier, baseDone, flash]);

  const side = isSubscribed
    ? <PremiumPanel doneCount={totals.done} total={totals.lessons} starsEarned={totals.stars} starsMax={totals.starsMax} />
    : <><AdSlot h={250} /><AdSlot h={380} /></>;

  /* ── PLAY VIEW ── */
  const meta = activeLessonId ? lessonMeta[activeLessonId] : null;
  if (meta) {
    const { lesson, mod } = meta;
    const list = lessonsByTier[mod.tier] || [];
    const idx = list.findIndex((l) => l.id === lesson.id);
    const nxt = list[idx + 1];
    const nextOk = nxt && isLessonUnlocked(nxt, mod.tier) ? nxt : null;
    return (
      <div className="tp" data-pqtheme={theme} data-lang="hi">
        <style>{THEME_CSS}{CSS}</style>
        <div className="lc-play-top">
          <button className="tp-back" onClick={() => setActiveLessonId(null)}>← सभी Lessons</button>
          <span className="lc-crumb"><b>{mod.title}</b> · Lesson {idx + 1} of {list.length}</span>
          <div style={{ marginLeft: "auto" }}><PqThemeToggle theme={theme} setTheme={setTheme} /></div>
        </div>
        <div className="lc-wrap lc-shell">
          <aside className="lc-side">{side}</aside>
          <LessonPlayer key={lesson.id} lesson={lesson} tierId={mod.tier} layout={layout} entry={progress[lesson.id]} isSubscribed={isSubscribed}
            nextLesson={nextOk} onLevelDone={handleLevelDone} onOpenLesson={(l) => setActiveLessonId(l.id)} />
        </div>
        {!isSubscribed && <div className="lc-adbar"><AdSlot h={60} /></div>}
      </div>
    );
  }

  /* ── BROWSE VIEW ── */
  const modules = HINDI_MODULES.filter((m) => m.tier === activeTier);
  return (
    <div className="tp" data-pqtheme={theme} data-lang="hi">
      <style>{THEME_CSS}{CSS}</style>
      <div className="lc-wrap">
        <div className="lc-top">
          <button className="tp-back" onClick={onBack}>← Hindi Typing पर वापस</button>
          <PqThemeToggle theme={theme} setTheme={setTheme} />
        </div>

        <header className="lc-hero">
          <h1 className="lc-title">Practice Course</h1>
          <p className="lc-sub">हर lesson में 7 लेवल हैं जो धीरे-धीरे कठिन होते जाते हैं। हर लेवल में 3 स्टार तक कमाएँ — हर keystroke पर सही उंगली दिखाई जाएगी।</p>
          <div className="lc-overall">
            <div className="lc-overall-row">
              <span>कोर्स प्रगति</span>
              <span><b>{totals.done}/{totals.lessons}</b> lessons · <b>★ {totals.stars}/{totals.starsMax}</b></span>
            </div>
            <div className="lc-bar"><div style={{ width: `${totals.lessons ? (totals.done / totals.lessons) * 100 : 0}%` }} /></div>
          </div>
          <div style={{ marginTop: 18, maxWidth: 560 }}><FullKeyboardReference layout={layout} collapsible /></div>
        </header>

        <div className="lc-shell">
          <aside className="lc-side">{side}</aside>
          <div>
            <div className="lc-tiers">
              {TIERS.map((t) => {
                const list = lessonsByTier[t.id] || [];
                const done = list.filter((l) => sums[l.id]?.done).length;
                const open = tierUnlocked(t.id);
                return (
                  <button key={t.id} className={`lc-tier${t.id === activeTier ? " on" : ""}${open ? "" : " locked"}`}
                    onClick={(e) => {
                      e.currentTarget.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" });
                      if (!open) return flash("Intermediate और Advanced के लिए पहले Beginner के सभी lessons पूरे करें।");
                      setActiveTier(t.id); setActiveModuleId(pickModule(t.id));
                    }}>
                    <div className="lc-tier-row"><span>{open ? "" : "🔒 "}{t.label}</span><small>{done}/{list.length}</small></div>
                    <div className="lc-tier-blurb">{open ? t.blurb : "पहले Beginner पूरा करें"}</div>
                  </button>
                );
              })}
            </div>

            {notice && (
              <div className="lc-notice" role="status">
                <span>🔒 {notice}</span>
                <button onClick={() => navigate("/subscription")}>Premium से सब unlock करें</button>
              </div>
            )}

            {modules.map((mod) => {
              const isOpen = mod.id === activeModuleId;
              const modDone = mod.lessons.filter((l) => sums[l.id]?.done).length;
              return (
                <section className="tp-card lc-mod" key={mod.id}>
                  <button className="lc-mod-head" aria-expanded={isOpen} onClick={() => setActiveModuleId(isOpen ? null : mod.id)}>
                    <span className="lc-mod-ic" style={{ background: mod.color + "18", border: `1px solid ${mod.color}33` }}>{mod.icon}</span>
                    <span className="lc-mod-txt">
                      <span className="lc-mod-t">{mod.title}</span>
                      <span className="lc-mod-s">{modDone}/{mod.lessons.length} lessons पूर्ण</span>
                    </span>
                    <span className="lc-chev">{isOpen ? "▲" : "▼"}</span>
                  </button>
                  {isOpen && (
                    <div className="lc-lessons">
                      {mod.lessons.map((l) => (
                        <LessonCard key={l.id} lesson={l} sum={sums[l.id]} color={mod.color}
                          unlocked={isLessonUnlocked(l, mod.tier)}
                          onClick={(lesson, unlocked) => openLesson(lesson, unlocked, mod.tier)} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
        {!isSubscribed && <div className="lc-adbar"><AdSlot h={60} /></div>}
      </div>
    </div>
  );
}

/* ═══ styles ═══ */
const CSS = `
.lc-wrap{max-width:1180px;margin:0 auto;padding:18px 20px calc(64px + env(safe-area-inset-bottom))}
.lc-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}
.lc-hero{margin-bottom:24px;animation:tpRise .4s ease both}
.lc-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(2.1rem,6vw,3.4rem);letter-spacing:3px;color:var(--w);line-height:1;margin-bottom:8px}
.lc-sub{font-size:.88rem;color:var(--g4);max-width:560px;line-height:1.65}
.lc-overall{margin-top:18px;max-width:560px}
.lc-overall-row{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:7px;font-size:.74rem;font-weight:600;color:var(--g4)}
.lc-overall-row b{color:var(--acb)}
.lc-bar{flex:1;height:6px;background:var(--g7);border-radius:50px;overflow:hidden}
.lc-bar>div{height:100%;background:linear-gradient(90deg,var(--acd),var(--acb));border-radius:50px;transition:width .3s}

.lc-shell{display:grid;grid-template-columns:210px minmax(0,1fr);gap:22px;align-items:start}
.lc-wrap.lc-shell{padding-top:20px}
.lc-side{position:sticky;top:calc(var(--stick,0px) + 66px);display:flex;flex-direction:column;gap:12px}
.lc-adbar{display:none}
.lc-ad{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:var(--g8);border:1px dashed var(--g6);border-radius:12px;color:var(--g4);font-size:.7rem;font-weight:600;letter-spacing:1px;text-transform:uppercase}
.lc-ad button{background:none;border:1px solid color-mix(in srgb,var(--acb) 40%,transparent);border-radius:50px;padding:5px 12px;color:var(--acb);font-size:.62rem;font-weight:700;text-transform:none;letter-spacing:0}
.lc-prem{background:linear-gradient(160deg,var(--g8),var(--g75));border:1px solid color-mix(in srgb,var(--acb) 35%,transparent);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:10px}
.lc-prem-h{font-size:.8rem;font-weight:800;color:var(--acb)}
.lc-prem p{font-size:.72rem;color:var(--g4);line-height:1.55}
.lc-prem-row{display:flex;justify-content:space-between;font-size:.68rem;color:var(--g4);text-transform:uppercase;letter-spacing:.5px}
.lc-prem-row b{color:var(--w)}

.lc-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
.lc-tier{text-align:left;padding:13px 14px;border-radius:14px;border:1.5px solid var(--g6);background:var(--g8);color:var(--g3);font-weight:700;font-size:.86rem;transition:border-color .15s,background .15s}
.lc-tier.on{border-color:var(--acb);color:var(--acb);background:color-mix(in srgb,var(--acb) 8%,transparent)}
.lc-tier.locked{opacity:.6}
.lc-tier-row{display:flex;justify-content:space-between;align-items:center;gap:8px}
.lc-tier-row small{font-size:.68rem;color:var(--g4);font-weight:600}
.lc-tier-blurb{font-size:.68rem;color:var(--g4);font-weight:500;margin-top:3px}

.lc-notice{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;padding:12px 14px;border-radius:12px;font-size:.8rem;line-height:1.5;color:var(--g2);
  background:color-mix(in srgb,var(--acb) 9%,transparent);border:1px solid color-mix(in srgb,var(--acb) 28%,transparent);animation:tpRise .25s ease both}
.lc-notice button{background:none;border:0;color:var(--acb);font-size:.76rem;font-weight:700;padding:4px 0}

.lc-mod{margin-bottom:14px;overflow:hidden}
.lc-mod-head{width:100%;display:flex;align-items:center;gap:12px;padding:14px 16px;background:none;border:0;text-align:left;color:inherit}
.lc-mod-ic{width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:1.1rem;flex-shrink:0}
.lc-mod-txt{flex:1;min-width:0;display:flex;flex-direction:column}
.lc-mod-t{font-family:'Bebas Neue',sans-serif;font-size:1.05rem;letter-spacing:1.5px;color:var(--w)}
.lc-mod-s{font-size:.7rem;color:var(--g4)}
.lc-chev{color:var(--g4);font-size:.75rem}
.lc-lessons{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;padding:0 14px 14px}
.lc-lesson{text-align:left;display:flex;flex-direction:column;gap:9px;padding:14px;border-radius:14px;background:var(--g75);border:1.5px solid var(--g6);color:inherit;transition:border-color .15s,transform .15s}
.lc-lesson.done{border-color:color-mix(in srgb,var(--ok) 45%,transparent)}
.lc-lesson.locked{opacity:.55;cursor:not-allowed}
.lc-lesson-top{display:flex;align-items:center;gap:9px}
.lc-lesson-t{font-size:.86rem;font-weight:700;color:var(--w);overflow-wrap:anywhere}
.lc-lesson-mid{display:flex;align-items:center;justify-content:space-between;font-size:.7rem;color:var(--g4);font-weight:600}
.lc-lesson-bot{display:flex;justify-content:space-between;gap:8px;font-size:.68rem;color:var(--g4)}

/* play */
.lc-play-top{position:sticky;top:var(--stick,0px);z-index:40;display:flex;align-items:center;gap:12px;padding:10px 20px;background:color-mix(in srgb,var(--g9) 92%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--g6)}
.lc-crumb{font-size:.76rem;color:var(--g4);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lc-crumb b{color:var(--w)}
.lc-player{min-width:0;max-width:900px;width:100%;margin:0 auto}
.lc-lhead{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:18px 20px;margin-bottom:14px}
.lc-ltitle{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.6rem;letter-spacing:2px;color:var(--w)}
.lc-linst{font-size:.82rem;color:var(--g3);line-height:1.6;margin-top:4px;max-width:520px}
.lc-lscore{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:.72rem;color:var(--g4);font-weight:600}
.lc-levels{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-bottom:12px}
.lc-lv{min-width:0}
.lc-lv{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 4px;border-radius:12px;border:1.5px solid var(--g6);background:var(--g8);color:var(--g3);transition:border-color .15s,background .15s}
.lc-lv.on{border-color:var(--acb);background:color-mix(in srgb,var(--acb) 10%,transparent)}
.lc-lv.done .lc-lv-n{color:var(--ok)}
.lc-lv:disabled{opacity:.45;cursor:not-allowed}
.lc-lv-n{font-family:'Bebas Neue',sans-serif;font-size:1.3rem;line-height:1;color:var(--w)}
.lc-lv-name{font-size:.58rem;font-weight:600;color:var(--g4);text-align:center;line-height:1.2}
.lc-goals{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:14px;padding:10px 14px;border-radius:12px;background:var(--g8);border:1px solid var(--g6);font-size:.72rem;color:var(--g4)}
.lc-goals-t{font-weight:700;color:var(--g2);margin-right:auto}
.lc-goal{display:inline-flex;align-items:center;gap:5px;font-weight:600}

.lc-guide{background:var(--g8);border:1.5px solid var(--g6);border-radius:16px;padding:16px 18px;margin-bottom:14px}
.lc-hands{display:flex;align-items:flex-end;justify-content:center;gap:10px;margin-bottom:8px}
.lc-use{text-align:center;margin-bottom:14px;min-height:22px;font-size:.86rem;font-weight:700}
.lc-kb{display:flex;flex-direction:column;gap:clamp(3px,1vw,5px);align-items:center;width:100%}
.lc-kb-row{display:flex;gap:clamp(2px,.7vw,5px)}
.lc-key{width:clamp(19px,6.2vw,30px);height:clamp(19px,6.2vw,30px);border-radius:clamp(4px,1.2vw,7px);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:clamp(.5rem,1.8vw,.7rem);font-weight:700;text-transform:uppercase;transition:all .15s}
.lc-space{width:min(190px,80%);height:clamp(16px,4.5vw,22px);margin-top:3px;border-radius:6px}
.lc-run-bar{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.lc-live{font-size:.7rem;font-weight:700;color:var(--ok);white-space:nowrap}
.lc-mini{background:none;border:1px solid var(--g6);border-radius:8px;padding:4px 10px;color:var(--g3);font-size:.68rem;font-weight:600;white-space:nowrap}
.lc-text-box{position:relative;background:var(--g8);border:1.5px solid var(--g6);border-radius:14px;padding:22px 24px;min-height:7em;cursor:text;transition:border-color .2s,box-shadow .2s}
.lc-text-box.focus{border-color:var(--acb);box-shadow:0 0 0 3px color-mix(in srgb,var(--acb) 12%,transparent)}
.lc-text{font-family:'Courier Prime',monospace;font-size:clamp(1.1rem,4.6vw,1.5rem);line-height:2.05;overflow-wrap:anywhere;user-select:none}

.lc-res{padding:24px 20px;text-align:center;animation:tpRise .35s ease both}
.lc-res-top{display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:16px}
.lc-res-t{font-size:1.7rem}
.lc-res-stats{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--g6);border-radius:12px;overflow:hidden;margin-bottom:14px}
.lc-res-stats>div{padding:14px 6px;background:var(--g75)}
.lc-res-stats>div+div{border-left:1px solid var(--g6)}
.lc-res-stats b{display:block;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.9rem;line-height:1;color:var(--w)}
.lc-res-stats span{font-size:.6rem;color:var(--g4);text-transform:uppercase;letter-spacing:1px}
.lc-res-note{font-size:.8rem;color:var(--g4);line-height:1.6;margin-bottom:12px}
.lc-res-final{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;padding:10px;border-radius:12px;background:color-mix(in srgb,var(--star) 12%,transparent);font-size:.82rem;font-weight:700;color:var(--w)}
.lc-res-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}

.lc-hud{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr;gap:8px;margin:2px 0 10px}
.lc-hud>div{background:var(--g8);border:1px solid var(--g6);border-radius:12px;padding:10px 6px;text-align:center}
.lc-hud b{display:block;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.7rem;letter-spacing:1px;line-height:1;color:var(--w);font-variant-numeric:tabular-nums}
.lc-hud span{display:block;margin-top:3px;font-size:.58rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--g4)}
.lc-hud-time.low{color:var(--bad)!important}
.lc-cheer{min-height:22px;margin:2px 0 6px;text-align:center;font-size:.86rem;font-weight:800;color:var(--acb)}
.lc-fine{margin-top:10px;text-align:center;font-size:.72rem;color:var(--g4);line-height:1.5}
@media (hover:hover){
  .lc-tier:not(.locked):hover{border-color:var(--acb)}
  .lc-lesson:not(.locked):hover{border-color:var(--acb);transform:translateY(-2px)}
  .lc-lv:not(:disabled):hover{border-color:var(--acb)}
}

@media (max-width:900px){
  .lc-shell{grid-template-columns:minmax(0,1fr)}
  .lc-side{display:none}
  .lc-adbar{display:block;margin-top:20px;padding:0 14px}
}
@media (max-width:640px){
  .lc-wrap{padding:14px 14px calc(56px + env(safe-area-inset-bottom))}
  .lc-play-top{padding:8px 14px}
  .lc-crumb{display:none}
  .lc-tiers{display:flex;gap:8px;overflow-x:auto;margin:0 -14px 16px;padding:0 14px 4px;scrollbar-width:none;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}
  .lc-tiers::-webkit-scrollbar{display:none}
  .lc-tier{flex:0 0 auto;min-width:148px;padding:11px 14px;scroll-snap-align:start}
  .lc-tier-blurb{display:none}
  .lc-lessons{grid-template-columns:1fr;padding:0 12px 12px}
  .lc-lhead{padding:14px;flex-direction:column;align-items:flex-start}
  .lc-lscore{align-items:flex-start}
  .lc-levels{gap:4px}
  .lc-lv{padding:8px 0}
  .lc-lv .tp-stars{font-size:.62rem!important;gap:1px}
  .lc-lv-n{font-size:1.15rem}
  .lc-lv-name{display:none}
  .lc-goals{padding:10px 12px}
  .lc-goals-t{flex-basis:100%}
  .lc-hands{zoom:.7;margin-bottom:0}
  .lc-guide{padding:12px 10px}
  .lc-text-box{padding:16px 14px}
  .lc-hud{gap:6px}
  .lc-hud b{font-size:1.4rem}
  .lc-res-stats b{font-size:1.5rem}
  .lc-res-actions .tp-btn{flex:1 1 100%}
}

/* Hindi additions */
.lc-key.lc-key-hi{width:clamp(21px,6.6vw,34px);height:clamp(27px,8.2vw,42px);flex-direction:column;gap:1px;text-transform:none}
.lc-key-h{font-size:clamp(.62rem,2.3vw,1rem);font-weight:700;line-height:1}
.lc-key-e{font-size:clamp(.3rem,1vw,.5rem);font-weight:600;opacity:.7;line-height:1;text-transform:uppercase;font-family:'Outfit',sans-serif}
.lc-text.hi{font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:clamp(1.2rem,5vw,1.65rem);line-height:2.2;font-family:'Noto Sans Devanagari','Mangal',sans-serif}
.lc-ref{overflow:hidden}
.lc-ref-h{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:none;border:0;color:var(--w);font-size:.82rem;font-weight:700;text-align:left}
.lc-ref-c{color:var(--g4);font-size:.75rem}
.lc-ref-b{padding:4px 12px 14px;border-top:1px solid var(--g6)}
.lc-ref-b .lc-kb{margin-top:12px}
.lc-ref-leg{display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:center;margin-top:12px}
.lc-ref-leg span{display:inline-flex;align-items:center;gap:5px;font-size:.62rem;color:var(--g4)}
.lc-ref-leg i{width:8px;height:8px;border-radius:50%}
`;
