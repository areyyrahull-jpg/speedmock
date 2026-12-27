import { useState, useRef, useCallback, memo } from "react";
import { useNavigate } from "react-router-dom";
import { PqThemeToggle } from "../../services/usePqTheme";
import HindiExercises from "./hindiexercise";
import { THEME_CSS, useThemeState } from "./typingShared";

/* ─── KEYBOARD LAYOUT DATA ───────────────────────────────────────── */
const fingerRows = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L",";"],
  ["Z","X","C","V","B","N","M",",",".","/"],
];

const fingerMap = {
  Q:0,A:0,Z:0, W:1,S:1,X:1, E:2,D:2,C:2, R:3,F:3,V:3,T:3,G:3,
  Y:4,H:4,B:4,U:4,J:4,N:4,M:4, I:5,K:5,",":5, O:6,L:6,".":6, P:7,";":7,"/":7,
};

/* Kruti Dev key → Hindi character mapping */
const krutiMap = {
  Q:"ौ", W:"ै", E:"ा", R:"ी", T:"ू", Y:"ब", U:"ह", I:"ग", O:"द", P:"ज",
  A:"ो", S:"े", D:"्", F:"ि", G:"ु", H:"प", J:"र", K:"क", L:"त", ";":"च",
  Z:".", X:"थ", C:"म", V:"न", B:"व", N:"ल", M:"स", ",":",",
};

/* Mangal / Inscript key → Hindi character mapping */
const mangalMap = {
  Q:"औ", W:"ऐ", E:"आ", R:"ई", T:"ऊ", Y:"भ", U:"ङ", I:"घ", O:"ध", P:"झ",
  A:"ओ", S:"ए", D:"अ", F:"इ", G:"उ", H:"फ", J:"ड", K:"ख", L:"थ", ";":"छ",
  Z:"'", X:"ठ", C:"ण", V:"ञ", B:"ब", N:"ळ", M:"श", ",":":",
};

const LEFT_COLOR = "#e91e8c";
const RIGHT_COLOR = "#0288d1";

const fingerData = [
  { id:0, name:"Left Pinky",   short:"कनिष्ठा",  hand:"Left",  color:"#e91e8c", keys:["Q","A","Z"],                 homeKey:"A", strength:40, tip:"सबसे कमज़ोर उंगली — हल्के स्पर्श से टाइप करें। A पर हमेशा टिकी रहे।" },
  { id:1, name:"Left Ring",    short:"अनामिका", hand:"Left",  color:"#f06292", keys:["W","S","X"],                 homeKey:"S", strength:55, tip:"दूसरी कमज़ोर उंगली। Home row के पास रखें, ज़्यादा मत खींचें।" },
  { id:2, name:"Left Middle",  short:"मध्यमा",   hand:"Left",  color:"#ba68c8", keys:["E","D","C"],                 homeKey:"D", strength:75, tip:"सबसे मज़बूत बाईं उंगली। D (्) हलन्त के लिए — हिंदी में बहुत ज़रूरी।" },
  { id:3, name:"Left Index",   short:"तर्जनी",   hand:"Left",  color:"#9575cd", keys:["R","F","V","T","G"],         homeKey:"F", strength:85, tip:"सबसे versatile — 5 keys। F पर उभरी हुई पट्टी है — बिना देखे पहचानें।" },
  { id:4, name:"Right Index",  short:"तर्जनी",   hand:"Right", color:"#0288d1", keys:["Y","H","B","U","J","N","M"], homeKey:"J", strength:85, tip:"दाईं तरफ की सबसे काम की उंगली। J पर उभरी पट्टी है। सबसे ज़्यादा keys cover करती है।" },
  { id:5, name:"Right Middle", short:"मध्यमा",   hand:"Right", color:"#00acc1", keys:["I","K",","],                 homeKey:"K", strength:75, tip:"I (ग/घ) और K (क/ख) बहुत use होते हैं। K पर हमेशा ready रखें।" },
  { id:6, name:"Right Ring",   short:"अनामिका", hand:"Right", color:"#26a69a", keys:["O","L","."],                 homeKey:"L", strength:55, tip:"O (द/ध) और L (त/थ) हिंदी में बहुत common। Ring finger को train करें।" },
  { id:7, name:"Right Pinky",  short:"कनिष्ठा",  hand:"Right", color:"#5c6bc0", keys:["P",";","/"],                 homeKey:";", strength:40, tip:"सबसे कमज़ोर दाईं उंगली। P (ज) और ; (च) कम use होते हैं।" },
];

const proTips = [
  { icon:"🏠", title:"Home Row पहले सीखें",        level:"ज़रूरी",      levelColor:"#ef4444", body:"ASDF (बाईं) और JKL; (दाईं) आपकी home keys हैं। हर keystroke के बाद उंगलियाँ यहीं वापस आनी चाहिए। F और J पर उभरी पट्टी महसूस करें।" },
  { icon:"👁️", title:"Screen देखते रहें",          level:"ज़रूरी",      levelColor:"#ef4444", body:"Keyboard की तरफ देखना सबसे बड़ी गलती है। Muscle memory बनने में 2-3 हफ्ते लगते हैं — लेकिन एक बार बन गई तो speed खुद बढ़ेगी।" },
  { icon:"्",  title:"Halant (्) Master करें",     level:"हिंदी खास",   levelColor:"#f59e0b", body:"D key पर हलन्त (्) है — हिंदी typing की सबसे बड़ी challenge। 'क्त', 'स्त', 'न्त' जैसे combinations daily practice करें।" },
  { icon:"ा",  title:"मात्राएं पहले याद करें",     level:"हिंदी खास",   levelColor:"#f59e0b", body:"ा (E), ि (F), ी (R), ु (G), ू (T), े (S), ै (W), ो (A), ौ (Q) — ये 9 मात्राएं हिंदी text का 40% हैं। इन्हें blindly type करना सीखें।" },
  { icon:"🎯", title:"Accuracy पहले, Speed बाद",   level:"ज़रूरी",      levelColor:"#ef4444", body:"गलत type करने से अच्छा है धीरे-धीरे सही करें। हर error mentally register होता है और rhythm तोड़ता है। 95%+ accuracy target रखें।" },
  { icon:"⚡", title:"Steady Rhythm बनाएं",        level:"महत्वपूर्ण",  levelColor:"#f59e0b", body:"एक consistent tempo से type करें। रुक-रुककर type करने से WPM कम होता है। Metronome की तरह एक regular beat maintain करें।" },
  { icon:"🧘", title:"Hands Relax रखें",           level:"स्वास्थ्य",   levelColor:"#22c55e", body:"कलाई और बाँहों में tension होने से speed कम होती है। Wrists level रखें, desk पर टिकाएं नहीं। हर 30 मिनट में हाथ हिलाएं।" },
  { icon:"🖥️", title:"सही Posture रखें",           level:"स्वास्थ्य",   levelColor:"#22c55e", body:"सीधे बैठें, screen आँखों के level पर हो, कोहनी 90° पर। Typing करते वक्त wrists desk को न छुएं — RSI से बचें।" },
  { icon:"📈", title:"रोज़ 15 मिनट Practice",      level:"Routine",     levelColor:"#4db6f7", body:"Short daily sessions सबसे effective हैं। नींद में brain motor memory consolidate करता है। 30 दिन रोज़ 15 मिनट — WPM double हो जाएगा।" },
  { icon:"🏆", title:"Weekly Progress Track करें", level:"Advanced",    levelColor:"#ce93d8", body:"हर हफ्ते 1 मिनट का test लें और WPM record करें। 1-2 WPM की भी improvement motivate करती है। Improvement देखना ही सबसे बड़ा boost है।" },
];

const LEVELS = [
  { label:"ज़रूरी", color:"#ef4444" }, { label:"हिंदी खास", color:"#f59e0b" }, { label:"महत्वपूर्ण", color:"#f59e0b" },
  { label:"स्वास्थ्य", color:"#22c55e" }, { label:"Routine", color:"#4db6f7" }, { label:"Advanced", color:"#ce93d8" },
];

const exercises = [
  { title:"Home Row Drill",   keys:"ो े ् ि ु | प र क त", desc:"केवल home row keys को random order में type करें। हिंदी typing की नींव यहीं से शुरू होती है।", duration:"2 min", difficulty:"Beginner" },
  { title:"मात्रा Drill",     keys:"ा ि ी ु ू े ै ो ौ",  desc:"नौ मात्राओं को बार-बार type करें। ये हिंदी text का 40% हैं — इन्हें blindly type करना ज़रूरी है।", duration:"3 min", difficulty:"Beginner" },
  { title:"Halant Practice",  keys:"क् त् स् न् ल् र्",   desc:"D key (हलन्त) के साथ consonant combinations। यही हिंदी typing की सबसे बड़ी challenge है।", duration:"3 min", difficulty:"Intermediate" },
  { title:"Common Words",     keys:"और में है का की",     desc:"हिंदी के 100 सबसे common words को repeat करें। Pure muscle memory building।", duration:"4 min", difficulty:"Intermediate" },
  { title:"Full Sentence",    keys:"Complete sentences",  desc:"पूरे वाक्य type करें — मात्राएं, हलन्त, पूर्ण विराम सब साथ। Accuracy पर focus।", duration:"5 min", difficulty:"Intermediate" },
  { title:"SSC Speed Drill",  keys:"Full Hindi paragraphs", desc:"Real SSC Hindi passage को maximum comfortable speed पर copy करें। कोई गलती नहीं।", duration:"5 min", difficulty:"Advanced" },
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
    { id:0, name:"कनिष्ठा",  cx:38,  cy:80, rx:11, ry:36, tip:"Q A Z" },
    { id:1, name:"अनामिका",   cx:68,  cy:68, rx:12, ry:42, tip:"W S X" },
    { id:2, name:"मध्यमा", cx:100, cy:62, rx:12, ry:46, tip:"E D C" },
    { id:3, name:"तर्जनी",  cx:132, cy:68, rx:13, ry:42, tip:"R F V T G" },
  ];
  const rightFingers = [
    { id:4, name:"तर्जनी",  cx:48,  cy:68, rx:13, ry:42, tip:"Y H B U J N M" },
    { id:5, name:"मध्यमा", cx:80,  cy:62, rx:12, ry:46, tip:"I K ," },
    { id:6, name:"अनामिका",   cx:112, cy:68, rx:12, ry:42, tip:"O L ." },
    { id:7, name:"कनिष्ठा",  cx:142, cy:80, rx:11, ry:36, tip:"P ; /" },
  ];
  const fingers = hand === "left" ? leftFingers : rightFingers;
  const base = hand === "left" ? LEFT_COLOR : RIGHT_COLOR;
  const thumbX = hand === "left" ? 158 : 22;
  const palmFill = base + "10";
  const palmStroke = base + "33";

  return (
    <div className="tt-hand">
      <div className="tt-hand-l" style={{ color: base }}>{hand === "left" ? "👈 बाईं हाथ" : "दाईं हाथ 👉"}</div>
      <svg viewBox="0 0 200 210" role="img" aria-label={`${hand} hand diagram`} style={{ width:"100%", height:"auto", overflow:"visible" }}>
        <rect x="28" y="120" width="144" height="70" rx="18" ry="18" fill={palmFill} stroke={palmStroke} strokeWidth="1.5" />
        <ellipse cx={thumbX} cy={145} rx={14} ry={24} fill={base + "22"} stroke={base + "55"} strokeWidth="1.5" />
        <text x={thumbX} y={149} textAnchor="middle" style={{ fontSize:"8px", fill:base, fontWeight:700, fontFamily:"'Outfit',sans-serif" }}>अंगूठा</text>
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
        <text x="100" y="199" textAnchor="middle" style={{ fontSize:"7px", fill:"var(--g4)", fontWeight:600, fontFamily:"'Outfit',sans-serif" }}>{hand === "left" ? "बाईं हाथ" : "दाईं हाथ"}</text>
      </svg>
    </div>
  );
});

/* ─── INTERACTIVE KEYBOARD (English key + Hindi character) ───────── */
const InteractiveKeyboard = memo(function InteractiveKeyboard({ activeFingers, hoveredFinger, onKeyHover, charMap }) {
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
                  height: "clamp(32px,9.2vw,54px)",
                }}>
                {fd.homeKey === key && <i className="tt-bump" style={{ background: isActive ? fd.color : "var(--g6)" }} />}
                <span className="tt-key-e" style={{ color: isActive ? (isHovered ? "rgba(255,255,255,.75)" : fd.color) : "var(--g6)" }}>{key}</span>
                <span className="tt-key-h" style={{ color: isActive ? (isHovered ? "#fff" : fd.color) : "var(--g6)" }}>{charMap[key] || key}</span>
              </div>
            );
          })}
        </div>
      ))}
      <div className="tt-space">
        <span>👍</span><span className="tt-space-t">SPACE — दोनों अंगूठे</span><span>👍</span>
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

/* Hindi additions */
.tt-hi-font{font-family:'Noto Sans Devanagari','Mangal',sans-serif}
.tt-key-h{font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:clamp(.66rem,2.3vw,.95rem);font-weight:700;line-height:1}
.tt-key-e{font-family:'Bebas Neue',sans-serif;font-size:clamp(.45rem,1.5vw,.62rem);letter-spacing:.5px;line-height:1;opacity:.75}
.tt-chip-h{font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:.8rem;font-weight:700;color:var(--fc);line-height:1}
.tt-card-keys span{display:flex;flex-direction:column;align-items:center;gap:0;line-height:1.1}
.tt-card-keys small{font-family:'Bebas Neue',sans-serif;font-size:.7rem;letter-spacing:1px;opacity:.7}
.tt-card-keys em{font-style:normal;font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:.95rem;font-weight:700}
.tt-switch{display:inline-grid;grid-template-columns:1fr 1fr;border:1px solid var(--g6);border-radius:12px;overflow:hidden;margin-bottom:24px;max-width:100%}
.tt-sw{min-height:44px;padding:0 20px;background:var(--g8);border:0;border-right:1px solid var(--g6);color:var(--g4);font-size:.84rem;font-weight:700;transition:background .15s,color .15s}
.tt-sw:last-child{border-right:0}
.tt-sw.on{background:color-mix(in srgb,var(--acb) 13%,transparent);color:var(--acb)}
.tt-hk{flex-direction:column;gap:0;height:clamp(32px,10vw,42px)}
.tt-hk b{font-family:'Noto Sans Devanagari','Mangal',sans-serif;font-size:.85rem;line-height:1}
.tt-hk i{font-style:normal;font-family:'Bebas Neue',sans-serif;font-size:.6rem;opacity:.7;line-height:1}
.tt-exc-k.hi{font-family:'Noto Sans Devanagari','Mangal',sans-serif;letter-spacing:1px;font-size:1.05rem;font-weight:700}
@media (max-width:640px){.tt-switch{display:grid;width:100%}.tt-sw{padding:0 8px}}
`;

/* ─── MAIN PAGE ──────────────────────────────────────────────────── */
export default function HindiTypingTips({ onBack, themeState, layout: initialLayout = "kruti" }) {
  const navigate = useNavigate();
  const [theme, setTheme] = useThemeState(themeState);
  const [activeTab, setActiveTab] = useState("placement");
  const [layout, setLayout] = useState(initialLayout === "mangal" ? "mangal" : "kruti");
  const [hoveredFinger, setHoveredFinger] = useState(null);
  const [selectedFinger, setSelectedFinger] = useState(null);
  const [showExercises, setShowExercises] = useState(false);
  const [sliding, setSliding] = useState(false);
  const kbRef = useRef(null);

  const charMap = layout === "kruti" ? krutiMap : mangalMap;
  const layoutName = layout === "kruti" ? "Kruti Dev" : "Mangal";
  const activeFingers = selectedFinger !== null ? [selectedFinger] : [];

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
        <HindiExercises onBack={backFromExercises} themeState={themeState} />
      </div>
    );
  }

  const chip = (f) => (
    <button key={f.id} className={`tt-chip${selectedFinger === f.id ? " on" : ""}`} style={{ "--fc": f.color }}
      aria-pressed={selectedFinger === f.id} onClick={() => pickFinger(f.id, false)}>
      <span className="tt-chip-n tt-hi-font">{f.short}</span>
      <span className="tt-chip-k">{f.homeKey}</span>
      <span className="tt-chip-h">{charMap[f.homeKey] || f.homeKey}</span>
    </button>
  );

  return (
    <div className="tp tt" data-pqtheme={theme} data-lang="hi">
      <style>{THEME_CSS}{CSS}</style>
      <div className={sliding ? "tt-anim-out" : undefined}>

        <div className="tt-hdr">
          <div className="tt-top">
            <button className="tp-back" onClick={onBack || (() => navigate("/hindihome"))}>← वापस जाएं</button>
            <PqThemeToggle theme={theme} setTheme={setTheme} />
          </div>
          <div className="tt-badge">🇮🇳 Hindi Typing Guide</div>
          <h1 className="tt-title">Finger Placement<br /><em>& Hindi Tips</em></h1>
          <p className="tt-sub">
            सही उंगली से सही key दबाना सीखें, <strong>Kruti Dev और Mangal</strong> दोनों layout के लिए। <strong>30+ WPM</strong> SSC और Railway exams के लिए ज़रूरी है।
          </p>
          <div className="tt-switch" role="group" aria-label="Keyboard layout">
            <button className={`tt-sw${layout === "kruti" ? " on" : ""}`} aria-pressed={layout === "kruti"} onClick={() => setLayout("kruti")}>🔤 Kruti Dev</button>
            <button className={`tt-sw${layout === "mangal" ? " on" : ""}`} aria-pressed={layout === "mangal"} onClick={() => setLayout("mangal")}>🔠 Mangal / Inscript</button>
          </div>
        </div>

        <div className="tt-wrap">
          <div className="tt-target">
            <span className="tt-target-i">🎯</span>
            <div>
              <div className="tt-target-t">SSC Hindi Typing Target</div>
              <div className="tt-target-d tt-hi-font">SSC CHSL / MTS के लिए 30 WPM minimum। 75%+ accuracy ज़रूरी। 35+ WPM safe रहने के लिए target करें।</div>
            </div>
            <div className="tt-stats">
              {[{ v:"30", l:"Min WPM" }, { v:"75%", l:"Min Accuracy" }, { v:"15 Min", l:"Test Duration" }].map((s) => (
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

        <div className="tt-content tt-hi-font">

          {/* ── FINGER PLACEMENT ── */}
          {activeTab === "placement" && (
            <div className="tt-place">
              <div>
                <h2 className="tt-h2">8 Finger Zones — {layoutName}</h2>
                <p className="tt-hint">किसी finger पर tap करें — keyboard पर उसकी keys highlight होंगी।</p>
                <div className="tt-cards">
                  {fingerData.map((f) => (
                    <button key={f.id} className={`tt-card${selectedFinger === f.id ? " on" : ""}${hoveredFinger === f.id ? " hv" : ""}`}
                      style={{ "--fc": f.color }} aria-pressed={selectedFinger === f.id}
                      onClick={() => pickFinger(f.id, true)} onMouseEnter={() => onHover(f.id)} onMouseLeave={() => onHover(null)}>
                      <div className="tt-card-h"><span className="tt-card-n">{f.name}</span><span className="tt-card-hand">{f.hand === "Left" ? "बाईं" : "दाईं"}</span></div>
                      <div className="tt-card-home">Home key: <b>{f.homeKey}</b> — <b>{charMap[f.homeKey] || f.homeKey}</b></div>
                      <div className="tt-card-keys">{f.keys.map((k) => <span key={k}><small>{k}</small><em>{charMap[k] || k}</em></span>)}</div>
                      <div className="tt-card-tip">{f.tip}</div>
                      <div className="tt-str">
                        <div className="tt-str-row"><span>Finger Strength</span><b>{f.strength}%</b></div>
                        <div className="tt-str-bar"><div style={{ width: `${f.strength}%` }} /></div>
                      </div>
                    </button>
                  ))}
                  {selectedFinger !== null && <button className="tt-clear" onClick={() => setSelectedFinger(null)}>✕ सभी Keys दिखाएं</button>}
                </div>
              </div>

              <div className="tt-kbcol">
                <div className="tt-kbwrap" ref={kbRef}>
                  <div className="tt-kb-t">{layoutName} Keyboard</div>
                  <div className="tt-kb-s">Finger चुनें — उसकी keys highlight होंगी</div>

                  <div className="tt-chips">
                    <div className="tt-chips-l">बाईं हाथ</div>
                    <div className="tt-chips-g">{fingerData.slice(0, 4).map(chip)}</div>
                    <div className="tt-chips-l">दाईं हाथ</div>
                    <div className="tt-chips-g">{fingerData.slice(4).map(chip)}</div>
                  </div>

                  <InteractiveKeyboard activeFingers={activeFingers} hoveredFinger={hoveredFinger} onKeyHover={onHover} charMap={charMap} />

                  <div className="tt-hands">
                    <div className="tt-hands-t">हाथ की स्थिति (Hand Position)</div>
                    <div className="tt-hands-g">
                      <HandDiagram hand="left" hoveredFinger={hoveredFinger} selectedFinger={selectedFinger} onFingerHover={onHover} onFingerClick={pickFromDiagram} />
                      <HandDiagram hand="right" hoveredFinger={hoveredFinger} selectedFinger={selectedFinger} onFingerHover={onHover} onFingerClick={pickFromDiagram} />
                    </div>
                    <div className="tt-hands-n">किसी उंगली पर tap करें → ऊपर keyboard पर उसकी keys highlight होंगी</div>
                  </div>

                  <div className="tt-legend">
                    {fingerData.map((f) => (
                      <span key={f.id}><i style={{ background: f.color }} />{f.name.replace("Left ", "बाईं ").replace("Right ", "दाईं ")}</span>
                    ))}
                  </div>
                </div>

                <div className="tt-homerow">
                  <div className="tt-homerow-t">🏠 Home Row — आपका Anchor</div>
                  <div className="tt-homerow-k">
                    {["A","S","D","F","·","J","K","L",";"].map((k, i) => (
                      <div key={i} className={`tt-hk${k === "·" ? " gap" : ""}${k === "F" || k === "J" ? " bump" : ""}`}>
                        {k !== "·" && <><i>{k}</i><b>{charMap[k] || k}</b></>}
                      </div>
                    ))}
                  </div>
                  <p>F और J पर <strong>उभरी पट्टी</strong> है — बिना देखे पहचानें। हर keystroke के बाद यहीं वापस आएं।</p>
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
                💡 <strong>कैसे करें:</strong> Beginner से शुरू करें और तभी आगे बढ़ें जब 95%+ accuracy आ जाए। हर exercise को बिना रुके पूरा करें।
              </div>
              <div className="tt-ex">
                {exercises.map((e, i) => {
                  const c = DIFF_COLOR[e.difficulty];
                  return (
                    <div key={e.title} className="tt-exc" style={{ animationDelay: `${i * 0.07}s` }}>
                      <div className="tt-exc-k hi">{e.keys}</div>
                      <div>
                        <div className="tt-exc-t">{e.title}</div>
                        <div className="tt-exc-d">{e.desc}</div>
                        <div className="tt-exc-m">
                          <span className="tt-pill" style={{ background: c + "18", color: c, borderColor: c + "33" }}>{e.difficulty}</span>
                          <span className="tt-pill">⏱ {e.duration}</span>
                        </div>
                      </div>
                      <button className="tt-go" onClick={goToExercises}>शुरू करें →</button>
                    </div>
                  );
                })}
              </div>
              <div className="tt-cta">
                <button className="tt-go" onClick={goToExercises}>💪 Full Exercise Page खोलें →</button>
                <p>पहले keystroke पर timer शुरू होगा — कोई countdown नहीं</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
