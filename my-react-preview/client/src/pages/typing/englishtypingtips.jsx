import { useState, useRef, useCallback, memo } from "react";
import { useNavigate } from "react-router-dom";
import { PqThemeToggle } from "../../services/usePqTheme";
import EnglishExercises from "./englishexercise";
import { THEME_CSS, useThemeState } from "./typingShared";

/* ─── DATA ───────────────────────────────────────────────────────── */
const fingerRows = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L",";"],
  ["Z","X","C","V","B","N","M",",",".","/"],
];

const fingerMap = {
  Q:0,A:0,Z:0, W:1,S:1,X:1, E:2,D:2,C:2, R:3,F:3,V:3,T:3,G:3,
  Y:4,H:4,B:4,U:4,J:4,N:4,M:4, I:5,K:5,",":5, O:6,L:6,".":6, P:7,";":7,"/":7,
};

const LEFT_COLOR = "#e91e8c";
const RIGHT_COLOR = "#0288d1";

const fingerData = [
  { id:0, name:"Left Pinky",   short:"Pinky",  hand:"Left",  color:"#e91e8c", keys:["Q","A","Z"],                 homeKey:"A", strength:40, tip:"Lightest finger — keep it relaxed. Anchor on A at all times." },
  { id:1, name:"Left Ring",    short:"Ring",   hand:"Left",  color:"#f06292", keys:["W","S","X"],                 homeKey:"S", strength:55, tip:"Second weakest. Keep it close to home row. Don't overextend." },
  { id:2, name:"Left Middle",  short:"Middle", hand:"Left",  color:"#ba68c8", keys:["E","D","C"],                 homeKey:"D", strength:75, tip:"Strongest left finger. E is the most used letter in English." },
  { id:3, name:"Left Index",   short:"Index",  hand:"Left",  color:"#9575cd", keys:["R","F","V","T","G"],         homeKey:"F", strength:85, tip:"Most versatile — covers 5 keys. F has the bump for home row reference." },
  { id:4, name:"Right Index",  short:"Index",  hand:"Right", color:"#0288d1", keys:["Y","H","B","U","J","N","M"], homeKey:"J", strength:85, tip:"Mirror of left index. J has the bump. Covers the widest range." },
  { id:5, name:"Right Middle", short:"Middle", hand:"Right", color:"#00acc1", keys:["I","K",","],                 homeKey:"K", strength:75, tip:"I is one of the top 10 most used letters. Keep this finger ready." },
  { id:6, name:"Right Ring",   short:"Ring",   hand:"Right", color:"#26a69a", keys:["O","L","."],                 homeKey:"L", strength:55, tip:"O is very common. Ring finger needs regular strength training." },
  { id:7, name:"Right Pinky",  short:"Pinky",  hand:"Right", color:"#5c6bc0", keys:["P",";","/"],                 homeKey:";", strength:40, tip:"Weakest right finger. ; and / are rare — don't stress about these." },
];

const proTips = [
  { icon:"🏠", title:"Master the Home Row",        level:"Essential", levelColor:"#ef4444", body:"ASDF (left) and JKL; (right) are your home keys. Your fingers must return here after every keystroke. The F and J keys have raised bumps — feel them without looking." },
  { icon:"👁️", title:"Eyes on Screen Always",      level:"Essential", levelColor:"#ef4444", body:"Looking at the keyboard is the single biggest barrier to speed improvement. Your eyes should always be on the text you're typing. Muscle memory takes 2–3 weeks to build." },
  { icon:"🎯", title:"Accuracy Before Speed",      level:"Important", levelColor:"#f59e0b", body:"Typing fast with errors is slower than typing slow with accuracy. Each error costs you time to mentally register it. Aim for 95%+ accuracy before worrying about WPM." },
  { icon:"⚡", title:"Consistent Rhythm",          level:"Important", levelColor:"#f59e0b", body:"Type at a steady tempo — like a metronome. Experienced typists don't burst and pause. They maintain a consistent cadence that maximises both speed and accuracy." },
  { icon:"🧘", title:"Relax Your Hands",           level:"Health",    levelColor:"#22c55e", body:"Tension in your wrists, arms, or shoulders dramatically reduces speed and causes strain. Keep wrists level and floating. Shake your hands loose before a long session." },
  { icon:"🖥️", title:"Correct Posture",            level:"Health",    levelColor:"#22c55e", body:"Sit upright, screen at eye level, elbows at 90°. Your wrists should not rest on the desk while typing — only when pausing. Bad posture leads to RSI over time." },
  { icon:"📈", title:"Practice 15–20 Min Daily",   level:"Routine",   levelColor:"#4db6f7", body:"Short daily sessions beat long irregular ones. Your brain consolidates motor memory during sleep. 15 minutes every day for 30 days will double your WPM." },
  { icon:"🔤", title:"Practice Weak Keys",         level:"Routine",   levelColor:"#4db6f7", body:"Identify which keys cause you to slow down or look at the keyboard. Drill those specific keys in isolation — single key rows, then combinations. Target your weakest links." },
  { icon:"📏", title:"Use All 10 Fingers",         level:"Advanced",  levelColor:"#ce93d8", body:"Even if you type fast with 6 or 8 fingers, you have a hard ceiling. Training all 10 fingers is the only way to reach 50+ WPM consistently for SSC exams." },
  { icon:"🏆", title:"Track Progress Weekly",      level:"Advanced",  levelColor:"#ce93d8", body:"Take a 1-minute test every week and record your WPM and accuracy. Seeing improvement — even 1–2 WPM per week — is the biggest motivation boost to keep practicing." },
];

const LEVELS = [
  { label:"Essential", color:"#ef4444" }, { label:"Important", color:"#f59e0b" }, { label:"Health", color:"#22c55e" },
  { label:"Routine", color:"#4db6f7" },   { label:"Advanced", color:"#ce93d8" },
];

const exercises = [
  { title:"Home Row Drill",     keys:"ASDF JKL;",              desc:"Type only home row keys in random patterns for 2 minutes. Foundation of all typing.", duration:"2 min", difficulty:"Beginner" },
  { title:"Top Row Extension",  keys:"QWER UIOP",              desc:"Reach to top row and return to home. Focus on snapping back to home keys.", duration:"2 min", difficulty:"Beginner" },
  { title:"Bottom Row Stretch", keys:"ZXCV NM,.",              desc:"Most typists struggle here. Slow and deliberate — accuracy first.", duration:"2 min", difficulty:"Beginner" },
  { title:"Common Digraphs",    keys:"TH HE IN ER AN",         desc:"These 5 pairs make up 30% of English text. Drill until they feel automatic.", duration:"3 min", difficulty:"Intermediate" },
  { title:"Full Word Practice", keys:"the and that have for",  desc:"Type the 100 most common English words repeatedly. Pure muscle memory building.", duration:"5 min", difficulty:"Intermediate" },
  { title:"SSC Speed Drill",    keys:"Full paragraphs",        desc:"Copy real SSC passage text at maximum comfortable speed. No errors allowed.", duration:"5 min", difficulty:"Advanced" },
];
const DIFF_COLOR = { Beginner:"#22c55e", Intermediate:"#f59e0b", Advanced:"#ef4444" };

const TABS = [
  { id:"placement", label:"Finger Placement", short:"Placement", icon:"🖐️" },
  { id:"tips",      label:"Pro Tips",         short:"Pro Tips",  icon:"💡" },
  { id:"exercises", label:"Exercises",        short:"Exercises", icon:"💪" },
];

/* ─── HAND DIAGRAM ───────────────────────────────────────────────── */
const HandDiagram = memo(function HandDiagram({ hand, hoveredFinger, onFingerHover, selectedFinger, onFingerClick }) {
  const leftFingers = [
    { id:0, name:"Pinky",  cx:38,  cy:80, rx:11, ry:36, tip:"Q A Z" },
    { id:1, name:"Ring",   cx:68,  cy:68, rx:12, ry:42, tip:"W S X" },
    { id:2, name:"Middle", cx:100, cy:62, rx:12, ry:46, tip:"E D C" },
    { id:3, name:"Index",  cx:132, cy:68, rx:13, ry:42, tip:"R F V T G" },
  ];
  const rightFingers = [
    { id:4, name:"Index",  cx:48,  cy:68, rx:13, ry:42, tip:"Y H B U J N M" },
    { id:5, name:"Middle", cx:80,  cy:62, rx:12, ry:46, tip:"I K ," },
    { id:6, name:"Ring",   cx:112, cy:68, rx:12, ry:42, tip:"O L ." },
    { id:7, name:"Pinky",  cx:142, cy:80, rx:11, ry:36, tip:"P ; /" },
  ];
  const fingers = hand === "left" ? leftFingers : rightFingers;
  const base = hand === "left" ? LEFT_COLOR : RIGHT_COLOR;
  const thumbX = hand === "left" ? 158 : 22;
  const palmFill = base + "10";
  const palmStroke = base + "33";

  return (
    <div className="tt-hand">
      <div className="tt-hand-l" style={{ color: base }}>{hand === "left" ? "👈 Left Hand" : "Right Hand 👉"}</div>
      <svg viewBox="0 0 200 210" role="img" aria-label={`${hand} hand diagram`} style={{ width:"100%", height:"auto", overflow:"visible" }}>
        <rect x="28" y="120" width="144" height="70" rx="18" ry="18" fill={palmFill} stroke={palmStroke} strokeWidth="1.5" />
        <ellipse cx={thumbX} cy={145} rx={14} ry={24} fill={base + "22"} stroke={base + "55"} strokeWidth="1.5" />
        <text x={thumbX} y={149} textAnchor="middle" style={{ fontSize:"8px", fill:base, fontWeight:700, fontFamily:"'Outfit',sans-serif" }}>Thumb</text>
        <text x={thumbX} y={160} textAnchor="middle" style={{ fontSize:"7px", fill:base + "99", fontFamily:"'Outfit',sans-serif" }}>SPACE</text>

        {fingers.map((f) => {
          const fd = fingerData[f.id];
          const active = hoveredFinger === f.id || selectedFinger === f.id;
          return (
            <g key={f.id} onMouseEnter={() => onFingerHover(f.id)} onMouseLeave={() => onFingerHover(null)} onClick={() => onFingerClick(f.id)} style={{ cursor:"pointer" }}>
              <ellipse cx={f.cx} cy={f.cy} rx={f.rx} ry={f.ry}
                fill={active ? fd.color + "44" : fd.color + "18"} stroke={active ? fd.color : fd.color + "55"} strokeWidth={active ? 2 : 1.5}
                style={{ transition:"all .18s", filter: active ? `drop-shadow(0 0 6px ${fd.color}88)` : "none" }} />
              <text x={f.cx} y={f.cy - 8} textAnchor="middle" style={{ fontSize:"7.5px", fill: fd.color, fontWeight:700, fontFamily:"'Outfit',sans-serif" }}>{f.name}</text>
              <text x={f.cx} y={f.cy + 6} textAnchor="middle" style={{ fontSize:"6.5px", fill: active ? fd.color : fd.color + "aa", fontFamily:"'Bebas Neue',sans-serif", letterSpacing:"1px" }}>
                {f.tip.split(" ").slice(0, 3).join(" ")}
              </text>
              {[0.65, 0.82].map((frac, ki) => (
                <circle key={ki} cx={f.cx} cy={f.cy + f.ry * frac - 4} r={2.5} fill={active ? fd.color + "66" : fd.color + "22"} stroke={active ? fd.color + "88" : fd.color + "33"} strokeWidth="1" />
              ))}
            </g>
          );
        })}

        {fingers.map((f) => {
          const fd = fingerData[f.id];
          const on = selectedFinger === f.id || hoveredFinger === f.id;
          return (
            <g key={`home-${f.id}`}>
              <rect x={f.cx - 12} y={128} width={24} height={16} rx={4} fill={on ? fd.color + "33" : fd.color + "11"} stroke={on ? fd.color + "88" : fd.color + "33"} strokeWidth="1" />
              <text x={f.cx} y={140} textAnchor="middle" style={{ fontSize:"7px", fill: on ? fd.color : fd.color + "bb", fontWeight:800, fontFamily:"'Bebas Neue',sans-serif", letterSpacing:".5px" }}>{fd.homeKey}</text>
            </g>
          );
        })}

        <text x="100" y="162" textAnchor="middle" style={{ fontSize:"6px", fill:"var(--g4)", fontWeight:700, fontFamily:"'Outfit',sans-serif", letterSpacing:"1.5px" }}>HOME ROW</text>
        <rect x="55" y="184" width="90" height="22" rx="11" fill={palmFill} stroke={palmStroke} strokeWidth="1" />
        <text x="100" y="199" textAnchor="middle" style={{ fontSize:"7px", fill:"var(--g4)", fontWeight:600, fontFamily:"'Outfit',sans-serif" }}>{hand === "left" ? "Left Hand" : "Right Hand"}</text>
      </svg>
    </div>
  );
});

/* ─── INTERACTIVE KEYBOARD ───────────────────────────────────────── */
const InteractiveKeyboard = memo(function InteractiveKeyboard({ activeFingers, hoveredFinger, onKeyHover }) {
  return (
    <div className="tt-kb">
      {fingerRows.map((row, ri) => (
        <div key={ri} className="tt-kb-row" style={{ marginLeft: ri === 1 ? "var(--ind1)" : ri === 2 ? "var(--ind2)" : 0 }}>
          {row.map((key) => {
            const fi = fingerMap[key] ?? 0;
            const fd = fingerData[fi];
            const isActive = activeFingers.length === 0 || activeFingers.includes(fi);
            const isHovered = hoveredFinger === fi;
            return (
              <div key={key} className="tt-key" onMouseEnter={() => onKeyHover(fi)} onMouseLeave={() => onKeyHover(null)}
                style={{
                  background: isActive ? (isHovered ? fd.color : fd.color + "28") : "var(--g75)",
                  border: `1.5px solid ${isActive ? (isHovered ? fd.color : fd.color + "66") : "var(--g7)"}`,
                  boxShadow: isHovered ? `0 0 16px ${fd.color}88, 0 4px 12px rgba(0,0,0,.3)` : "0 2px 6px rgba(0,0,0,.18)",
                  transform: isHovered ? "translateY(-4px) scale(1.08)" : "none",
                }}>
                {fd.homeKey === key && <i className="tt-bump" style={{ background: isActive ? fd.color : "var(--g6)" }} />}
                <span className="tt-key-c" style={{ color: isActive ? (isHovered ? "#fff" : fd.color) : "var(--g6)" }}>{key}</span>
                <span className="tt-key-s" style={{ color: isActive ? (isHovered ? "rgba(255,255,255,.75)" : fd.color + "bb") : "var(--g7)" }}>
                  {fi < 4 ? "L·" : "R·"}{fi % 4 === 0 ? "Pinky" : fi % 4 === 1 ? "Ring" : fi % 4 === 2 ? "Mid" : "Idx"}
                </span>
              </div>
            );
          })}
        </div>
      ))}
      <div className="tt-space">
        <span>👍</span><span className="tt-space-t">SPACE — Both Thumbs</span><span>👍</span>
      </div>
    </div>
  );
});

const CSS = `
.tt{--f:var(--ac);--fb:var(--acb);--fd:var(--acd);--ind1:clamp(6px,3vw,14px);--ind2:clamp(10px,5vw,28px);padding-bottom:calc(56px + env(safe-area-inset-bottom))}
.tt-anim-in{animation:ttIn .35s cubic-bezier(.25,.46,.45,.94) both}
.tt-anim-out{animation:ttOut .32s ease both}
@keyframes ttIn{from{opacity:0;transform:translateX(48px)}to{opacity:1;transform:none}}
@keyframes ttOut{from{opacity:1;transform:none}to{opacity:0;transform:translateX(-48px)}}

/* header */
.tt-hdr{padding:18px 5% 0;animation:tpRise .45s ease both}
.tt-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.tt-badge{display:inline-flex;align-items:center;gap:8px;background:color-mix(in srgb,var(--acb) 10%,transparent);border:1px solid color-mix(in srgb,var(--acb) 30%,transparent);border-radius:50px;padding:5px 14px;margin-bottom:14px;font-size:.66rem;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--acb)}
.tt-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(2.2rem,9vw,4.5rem);letter-spacing:3px;color:var(--w);line-height:1;margin-bottom:10px}
.tt-title em{font-style:normal;color:var(--acb)}
.tt-sub{font-size:.88rem;color:var(--g4);line-height:1.7;max-width:560px;margin-bottom:24px}
.tt-sub strong{color:var(--g2)}

/* SSC banner */
.tt-wrap{padding:0 5%}
.tt-target{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:16px;align-items:center;background:color-mix(in srgb,var(--acb) 7%,var(--g8));border:1px solid color-mix(in srgb,var(--acb) 25%,transparent);border-radius:16px;padding:18px 20px;margin-bottom:22px}
.tt-target-i{font-size:2rem}
.tt-target-t{font-family:'Bebas Neue',sans-serif;font-size:1.2rem;letter-spacing:2px;color:var(--acb);margin-bottom:3px}
.tt-target-d{font-size:.78rem;color:var(--g3);line-height:1.55}
.tt-stats{display:flex;gap:18px}
.tt-stat{text-align:center}
.tt-stat b{display:block;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.6rem;letter-spacing:1.5px;color:var(--acb);line-height:1}
.tt-stat span{font-size:.58rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--g4)}

/* tabs */
.tt-tabs{display:flex;border-bottom:1px solid var(--g6);padding:0 5%}
.tt-tab{display:flex;align-items:center;gap:8px;padding:13px 22px;background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;font-size:.86rem;font-weight:600;color:var(--g4);transition:color .2s}
.tt-tab.on{color:var(--acb);border-bottom-color:var(--ac)}
.tt-tab .s{display:none}
.tt-content{padding:30px 5%}
.tt-h2{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.4rem;letter-spacing:2px;color:var(--w);margin-bottom:4px}
.tt-hint{font-size:.78rem;color:var(--g4);line-height:1.6;margin-bottom:16px}

/* placement */
.tt-place{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);gap:30px;align-items:start}
.tt-cards{display:flex;flex-direction:column;gap:10px}
.tt-card{position:relative;overflow:hidden;text-align:left;border-radius:14px;padding:16px 18px;border:1.5px solid var(--g6);background:var(--g8);color:inherit;transition:transform .2s,border-color .2s,background .2s}
.tt-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--fc);opacity:.35;transition:opacity .2s}
.tt-card.on::before,.tt-card.hv::before{opacity:1}
.tt-card.on{background:color-mix(in srgb,var(--fc) 9%,var(--g8));border-color:color-mix(in srgb,var(--fc) 45%,transparent);box-shadow:0 8px 24px color-mix(in srgb,var(--fc) 12%,transparent)}
.tt-card.hv{border-color:color-mix(in srgb,var(--fc) 25%,transparent)}
.tt-card-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.tt-card-n{font-family:'Bebas Neue',sans-serif;font-size:1.1rem;letter-spacing:1.5px;color:var(--w)}
.tt-card-hand{font-size:.62rem;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--fc);background:color-mix(in srgb,var(--fc) 12%,transparent);border:1px solid color-mix(in srgb,var(--fc) 30%,transparent);border-radius:50px;padding:2px 9px}
.tt-card-home{font-size:.66rem;font-weight:600;color:var(--g4);margin-bottom:6px}
.tt-card-home b{color:var(--fc)}
.tt-card-keys{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}
.tt-card-keys span{padding:3px 10px;border-radius:6px;font-family:'Bebas Neue',sans-serif;font-size:.9rem;letter-spacing:1px;color:var(--fc);background:color-mix(in srgb,var(--fc) 14%,transparent);border:1px solid color-mix(in srgb,var(--fc) 30%,transparent)}
.tt-card-tip{font-size:.76rem;color:var(--g3);line-height:1.55}
.tt-str{margin-top:9px}
.tt-str-row{display:flex;justify-content:space-between;margin-bottom:4px;font-size:.58rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--g4)}
.tt-str-row b{color:var(--fc)}
.tt-str-bar{height:4px;background:var(--g7);border-radius:50px;overflow:hidden}
.tt-str-bar div{height:100%;border-radius:50px;background:linear-gradient(90deg,color-mix(in srgb,var(--fc) 55%,transparent),var(--fc));transition:width .4s}
.tt-clear{margin-top:4px;min-height:44px;background:none;border:1px solid var(--g6);border-radius:10px;padding:0 16px;color:var(--g4);font-size:.78rem;font-weight:600}

.tt-kbcol{min-width:0}
.tt-kbwrap{background:var(--g8);border:1px solid var(--g6);border-radius:20px;padding:24px 20px;position:sticky;top:calc(var(--stick,0px) + 16px);scroll-margin-top:calc(var(--stick,0px) + 12px)}
.tt-kb-t{font-family:'Bebas Neue',sans-serif;font-size:1.1rem;letter-spacing:2px;color:var(--w);margin-bottom:4px}
.tt-kb-s{font-size:.72rem;color:var(--g4);margin-bottom:16px}
.tt-chips{display:none;margin-bottom:16px}
.tt-chips-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.tt-chips-l{font-size:.6rem;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--g4);margin:8px 0 5px}
.tt-chip{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:1px;padding:10px 2px 7px;min-height:52px;border-radius:11px;border:1.5px solid var(--g6);background:var(--g75);color:var(--g3);transition:border-color .15s,background .15s}
.tt-chip::before{content:"";position:absolute;top:0;left:0;right:0;height:3px;background:var(--fc)}
.tt-chip.on{border-color:var(--fc);background:color-mix(in srgb,var(--fc) 15%,var(--g75));color:var(--w)}
.tt-chip-n{font-size:.66rem;font-weight:700}
.tt-chip-k{font-family:'Bebas Neue',sans-serif;font-size:1.25rem;line-height:1;color:var(--fc)}

/* keyboard */
.tt-kb{display:flex;flex-direction:column;gap:clamp(3px,1vw,6px);align-items:center;width:100%}
.tt-kb-row{display:flex;gap:clamp(2px,.8vw,5px)}
.tt-key{position:relative;flex-shrink:0;width:clamp(22px,7vw,44px);height:clamp(26px,8vw,50px);border-radius:clamp(6px,1.5vw,10px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;transition:all .18s ease}
.tt-key-c{font-family:'Bebas Neue',sans-serif;font-size:clamp(.7rem,2.3vw,1rem);letter-spacing:1px;line-height:1}
.tt-key-s{font-size:clamp(.34rem,1vw,.46rem);font-weight:700;letter-spacing:.5px;white-space:nowrap}
.tt-bump{position:absolute;bottom:4px;width:6px;height:2px;border-radius:1px}
.tt-space{display:flex;align-items:center;justify-content:center;gap:clamp(6px,2vw,12px);width:min(280px,92%);height:clamp(32px,9vw,38px);margin-top:2px;border-radius:10px;background:color-mix(in srgb,var(--acb) 7%,transparent);border:1.5px solid color-mix(in srgb,var(--acb) 25%,transparent);font-size:.75rem}
.tt-space-t{font-size:clamp(.5rem,1.7vw,.62rem);font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--g4);white-space:nowrap}

.tt-hands{margin-top:18px;border-top:1px solid var(--g7);padding-top:16px}
.tt-hands-t{font-family:'Bebas Neue',sans-serif;font-size:.9rem;letter-spacing:2px;color:var(--g4);text-align:center;margin-bottom:12px}
.tt-hands-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tt-hand{text-align:center;min-width:0}
.tt-hand-l{font-size:.64rem;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px}
.tt-hands-n{font-size:.68rem;color:var(--g4);text-align:center;margin-top:10px;line-height:1.5}
.tt-legend{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:16px}
.tt-legend span{display:inline-flex;align-items:center;gap:5px;font-size:.64rem;font-weight:600;color:var(--g4)}
.tt-legend i{width:8px;height:8px;border-radius:50%}
.tt-homerow{margin-top:16px;border-radius:14px;padding:16px 18px;background:color-mix(in srgb,var(--acb) 7%,transparent);border:1px solid color-mix(in srgb,var(--acb) 25%,transparent)}
.tt-homerow-t{font-family:'Bebas Neue',sans-serif;font-size:1rem;letter-spacing:2px;color:var(--acb);margin-bottom:10px}
.tt-homerow-k{display:flex;gap:clamp(3px,1.2vw,6px);justify-content:center;margin-bottom:10px}
.tt-hk{width:clamp(24px,8.4vw,38px);height:clamp(28px,9.2vw,38px);display:flex;align-items:center;justify-content:center;border-radius:8px;font-family:'Bebas Neue',sans-serif;font-size:.95rem;color:color-mix(in srgb,var(--acb) 80%,transparent);background:color-mix(in srgb,var(--acb) 10%,transparent);border:1px solid color-mix(in srgb,var(--acb) 25%,transparent)}
.tt-hk.bump{background:color-mix(in srgb,var(--acb) 30%,transparent);border:1.5px solid var(--acb);color:var(--acb)}
.tt-hk.gap{width:clamp(8px,3vw,20px);background:none;border:0}
.tt-homerow p{font-size:.72rem;color:var(--g4);text-align:center;line-height:1.5}
.tt-homerow strong{color:var(--acb)}

/* tips */
.tt-levels{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px}
.tt-level{display:flex;align-items:center;gap:6px;background:var(--g8);border:1px solid var(--g6);border-radius:50px;padding:5px 12px;font-size:.7rem;font-weight:600;color:var(--g3)}
.tt-level i{width:7px;height:7px;border-radius:50%}
.tt-tips{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:14px}
.tt-tip{background:var(--g8);border:1px solid var(--g6);border-radius:16px;padding:20px 18px;animation:tpRise .4s ease both;transition:border-color .2s,transform .2s}
.tt-tip-i{font-size:1.9rem;margin-bottom:10px}
.tt-tip-l{display:inline-block;border-radius:50px;padding:2px 10px;font-size:.58rem;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;margin-bottom:8px}
.tt-tip-t{font-family:'Bebas Neue',sans-serif;font-size:1.2rem;letter-spacing:1.5px;color:var(--w);margin-bottom:8px}
.tt-tip-b{font-size:.8rem;color:var(--g3);line-height:1.7}

/* exercises */
.tt-how{background:color-mix(in srgb,var(--info) 9%,transparent);border:1px solid color-mix(in srgb,var(--info) 25%,transparent);border-radius:14px;padding:14px 16px;margin-bottom:20px;font-size:.8rem;color:var(--g3);line-height:1.6}
.tt-how strong{color:var(--w)}
.tt-ex{display:flex;flex-direction:column;gap:12px}
.tt-exc{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:18px;align-items:center;background:var(--g8);border:1px solid var(--g6);border-radius:14px;padding:18px 20px;animation:tpRise .4s ease both;transition:border-color .2s,transform .2s}
.tt-exc-k{min-width:140px;text-align:center;background:var(--g7);border:1px solid var(--g6);border-radius:10px;padding:8px 14px;font-family:'Bebas Neue',sans-serif;font-size:1rem;letter-spacing:2px;color:var(--acb);overflow-wrap:anywhere}
.tt-exc-t{font-family:'Bebas Neue',sans-serif;font-size:1.1rem;letter-spacing:1.5px;color:var(--w);margin-bottom:4px}
.tt-exc-d{font-size:.78rem;color:var(--g3);line-height:1.6;margin-bottom:8px}
.tt-exc-m{display:flex;gap:8px;flex-wrap:wrap}
.tt-pill{border-radius:50px;padding:3px 10px;font-size:.62rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;border:1px solid var(--g6);background:color-mix(in srgb,var(--g2) 6%,transparent);color:var(--g3)}
.tt-go{min-height:44px;padding:0 20px;border:0;border-radius:50px;background:linear-gradient(135deg,var(--acb),var(--acd));color:#fff;font-size:.8rem;font-weight:700;white-space:nowrap}
.tt-cta{margin-top:26px;text-align:center}
.tt-cta .tt-go{min-height:50px;padding:0 36px;font-size:1rem;box-shadow:0 4px 24px color-mix(in srgb,var(--acb) 38%,transparent)}
.tt-cta p{font-size:.72rem;color:var(--g4);margin-top:10px}

@media (hover:hover){
  .tt-card:hover{transform:translateX(4px)}
  .tt-tip:hover{border-color:color-mix(in srgb,var(--acb) 35%,transparent);transform:translateY(-4px)}
  .tt-exc:hover{border-color:color-mix(in srgb,var(--acb) 35%,transparent);transform:translateX(4px)}
  .tt-clear:hover{border-color:var(--acb)}
  .tt-go:hover{transform:translateY(-2px)}
}

/* ── tablet / phone ── */
@media (max-width:900px){
  .tt-place{grid-template-columns:minmax(0,1fr);gap:22px}
  .tt-kbcol{order:-1}
  .tt-kbwrap{position:static}
  .tt-chips{display:block}
  .tt-target{grid-template-columns:auto minmax(0,1fr)}
  .tt-stats{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .tt-stat{padding:10px 4px;border-radius:12px;background:color-mix(in srgb,var(--g9) 55%,transparent);border:1px solid var(--g6)}
}
@media (max-width:640px){
  .tt-hdr{padding-top:12px}
  .tt-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:0 3%}
  .tt-tab{justify-content:center;gap:6px;padding:12px 4px;font-size:.78rem}
  .tt-tab .f{display:none}.tt-tab .s{display:inline}
  .tt-content{padding:22px 4% 0}
  .tt-wrap{padding:0 4%}.tt-hdr{padding-left:4%;padding-right:4%}
  .tt-target{padding:14px;gap:10px 12px}
  .tt-kbwrap{padding:16px 10px}
  .tt-key-s{display:none}
  .tt-key{height:clamp(28px,8.4vw,40px)}
  .tt-hands-g{gap:4px}
  .tt-exc{grid-template-columns:minmax(0,1fr);gap:12px;padding:16px}
  .tt-exc-k{min-width:0;width:100%}
  .tt-exc .tt-go{width:100%}
  .tt-tip{padding:16px 14px}
}
`;

/* ─── MAIN PAGE ──────────────────────────────────────────────────── */
export default function EnglishTypingTips({ onBack, themeState }) {
  const navigate = useNavigate();
  const [theme, setTheme] = useThemeState(themeState);
  const [activeTab, setActiveTab] = useState("placement");
  const [hoveredFinger, setHoveredFinger] = useState(null);
  const [selectedFinger, setSelectedFinger] = useState(null);
  const [showExercises, setShowExercises] = useState(false);
  const [sliding, setSliding] = useState(false);
  const kbRef = useRef(null);

  const activeFingers = selectedFinger !== null ? [selectedFinger] : [];

  // hover effects only on devices that have a real hover (a tap would leave them stuck)
  const onHover = useCallback((id) => {
    if (window.matchMedia?.("(hover:hover)").matches) setHoveredFinger(id);
  }, []);

  const pickFinger = useCallback((id, scroll) => {
    setSelectedFinger((cur) => {
      const next = cur === id ? null : id;
      if (scroll && next !== null && window.matchMedia?.("(max-width:900px)").matches) {
        requestAnimationFrame(() => kbRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
      return next;
    });
  }, []);
  const pickFromDiagram = useCallback((id) => pickFinger(id, false), [pickFinger]);

  const swap = (to) => { setSliding(true); setTimeout(() => { setShowExercises(to); setSliding(false); }, 320); };
  const goToExercises = () => swap(true);
  const backFromExercises = () => swap(false);

  if (showExercises) {
    return (
      <div className="tt-anim-in">
        <style>{THEME_CSS}{CSS}</style>
        <EnglishExercises onBack={backFromExercises} themeState={themeState} />
      </div>
    );
  }

  const chip = (f) => (
    <button key={f.id} className={`tt-chip${selectedFinger === f.id ? " on" : ""}`} style={{ "--fc": f.color }}
      aria-pressed={selectedFinger === f.id} onClick={() => pickFinger(f.id, false)}>
      <span className="tt-chip-n">{f.short}</span><span className="tt-chip-k">{f.homeKey}</span>
    </button>
  );

  return (
    <div className="tp tt" data-pqtheme={theme}>
      <style>{THEME_CSS}{CSS}</style>
      <div className={sliding ? "tt-anim-out" : undefined}>

        <div className="tt-hdr">
          <div className="tt-top">
            <button className="tp-back" onClick={onBack || (() => navigate("/englishhome"))}>← Back</button>
            <PqThemeToggle theme={theme} setTheme={setTheme} />
          </div>
          <div className="tt-badge">⌨ English Typing Guide</div>
          <h1 className="tt-title">Finger Placement<br /><em>& Speed Tips</em></h1>
          <p className="tt-sub">
            Master the <strong>correct finger for every key</strong>, learn pro techniques used by fast typists, and follow structured exercises to hit <strong>35+ WPM</strong> for SSC exams.
          </p>
        </div>

        <div className="tt-wrap">
          <div className="tt-target">
            <span className="tt-target-i">🎯</span>
            <div>
              <div className="tt-target-t">SSC Typing Target</div>
              <div className="tt-target-d">SSC CHSL requires 35 WPM at 80%+ accuracy. SSC CPO requires 35 WPM. Reach 40+ WPM to stay safe.</div>
            </div>
            <div className="tt-stats">
              {[{ v:"35", l:"Min WPM" }, { v:"80%", l:"Min Accuracy" }, { v:"15 Min", l:"Test Duration" }].map((s) => (
                <div className="tt-stat" key={s.l}><b>{s.v}</b><span>{s.l}</span></div>
              ))}
            </div>
          </div>
        </div>

        <div className="tt-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={activeTab === t.id} className={`tt-tab${activeTab === t.id ? " on" : ""}`} onClick={() => setActiveTab(t.id)}>
              <span aria-hidden>{t.icon}</span><span className="f">{t.label}</span><span className="s">{t.short}</span>
            </button>
          ))}
        </div>

        <div className="tt-content">

          {/* ── FINGER PLACEMENT ── */}
          {activeTab === "placement" && (
            <div className="tt-place">
              <div>
                <h2 className="tt-h2">8 Finger Zones</h2>
                <p className="tt-hint">Tap any finger to highlight its keys on the keyboard.</p>
                <div className="tt-cards">
                  {fingerData.map((f) => (
                    <button key={f.id} className={`tt-card${selectedFinger === f.id ? " on" : ""}${hoveredFinger === f.id ? " hv" : ""}`}
                      style={{ "--fc": f.color }} aria-pressed={selectedFinger === f.id}
                      onClick={() => pickFinger(f.id, true)} onMouseEnter={() => onHover(f.id)} onMouseLeave={() => onHover(null)}>
                      <div className="tt-card-h"><span className="tt-card-n">{f.name}</span><span className="tt-card-hand">{f.hand}</span></div>
                      <div className="tt-card-home">Home key: <b>{f.homeKey}</b></div>
                      <div className="tt-card-keys">{f.keys.map((k) => <span key={k}>{k}</span>)}</div>
                      <div className="tt-card-tip">{f.tip}</div>
                      <div className="tt-str">
                        <div className="tt-str-row"><span>Finger Strength</span><b>{f.strength}%</b></div>
                        <div className="tt-str-bar"><div style={{ width: `${f.strength}%` }} /></div>
                      </div>
                    </button>
                  ))}
                  {selectedFinger !== null && <button className="tt-clear" onClick={() => setSelectedFinger(null)}>✕ Clear Selection — Show All Keys</button>}
                </div>
              </div>

              <div className="tt-kbcol">
                <div className="tt-kbwrap" ref={kbRef}>
                  <div className="tt-kb-t">Interactive Keyboard</div>
                  <div className="tt-kb-s">Pick a finger to highlight its keys</div>

                  <div className="tt-chips">
                    <div className="tt-chips-l">Left hand</div>
                    <div className="tt-chips-g">{fingerData.slice(0, 4).map(chip)}</div>
                    <div className="tt-chips-l">Right hand</div>
                    <div className="tt-chips-g">{fingerData.slice(4).map(chip)}</div>
                  </div>

                  <InteractiveKeyboard activeFingers={activeFingers} hoveredFinger={hoveredFinger} onKeyHover={onHover} />

                  <div className="tt-hands">
                    <div className="tt-hands-t">Hand Position Guide</div>
                    <div className="tt-hands-g">
                      <HandDiagram hand="left" hoveredFinger={hoveredFinger} selectedFinger={selectedFinger} onFingerHover={onHover} onFingerClick={pickFromDiagram} />
                      <HandDiagram hand="right" hoveredFinger={hoveredFinger} selectedFinger={selectedFinger} onFingerHover={onHover} onFingerClick={pickFromDiagram} />
                    </div>
                    <div className="tt-hands-n">Tap any finger on the diagram to highlight its keys above</div>
                  </div>

                  <div className="tt-legend">
                    {fingerData.map((f) => (
                      <span key={f.id}><i style={{ background: f.color }} />{f.name.replace("Left ", "L. ").replace("Right ", "R. ")}</span>
                    ))}
                  </div>
                </div>

                <div className="tt-homerow">
                  <div className="tt-homerow-t">🏠 Home Row — Your Anchor</div>
                  <div className="tt-homerow-k">
                    {["A","S","D","F","·","J","K","L",";"].map((k, i) => (
                      <div key={i} className={`tt-hk${k === "·" ? " gap" : ""}${k === "F" || k === "J" ? " bump" : ""}`}>{k === "·" ? "" : k}</div>
                    ))}
                  </div>
                  <p>F and J have <strong>raised bumps</strong> — feel them without looking. Always return here.</p>
                </div>
              </div>
            </div>
          )}

          {/* ── PRO TIPS ── */}
          {activeTab === "tips" && (
            <>
              <div className="tt-levels">
                {LEVELS.map((l) => <div key={l.label} className="tt-level"><i style={{ background: l.color }} />{l.label}</div>)}
              </div>
              <div className="tt-tips">
                {proTips.map((t, i) => (
                  <div key={t.title} className="tt-tip" style={{ animationDelay: `${i * 0.05}s` }}>
                    <div className="tt-tip-i">{t.icon}</div>
                    <div className="tt-tip-l" style={{ background: t.levelColor + "18", color: t.levelColor, border: `1px solid ${t.levelColor}33` }}>{t.level}</div>
                    <div className="tt-tip-t">{t.title}</div>
                    <div className="tt-tip-b">{t.body}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ── EXERCISES ── */}
          {activeTab === "exercises" && (
            <>
              <div className="tt-how">
                💡 <strong>How to use these exercises:</strong> Start from Beginner and only move up when you can complete the drill at 95%+ accuracy. Do each exercise for its full duration without stopping.
              </div>
              <div className="tt-ex">
                {exercises.map((e, i) => {
                  const c = DIFF_COLOR[e.difficulty];
                  return (
                    <div key={e.title} className="tt-exc" style={{ animationDelay: `${i * 0.07}s` }}>
                      <div className="tt-exc-k">{e.keys}</div>
                      <div>
                        <div className="tt-exc-t">{e.title}</div>
                        <div className="tt-exc-d">{e.desc}</div>
                        <div className="tt-exc-m">
                          <span className="tt-pill" style={{ background: c + "18", color: c, borderColor: c + "33" }}>{e.difficulty}</span>
                          <span className="tt-pill">⏱ {e.duration}</span>
                        </div>
                      </div>
                      <button className="tt-go" onClick={goToExercises}>Start →</button>
                    </div>
                  );
                })}
              </div>
              <div className="tt-cta">
                <button className="tt-go" onClick={goToExercises}>💪 Open Full Exercise Page →</button>
                <p>Timer starts on your first keystroke — no countdown</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
