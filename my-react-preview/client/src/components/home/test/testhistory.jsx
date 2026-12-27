import React, { useState, useEffect, useMemo, useCallback, memo } from "react";
import { RotateCcw, Clock, Calendar, Layers, BookOpen, FileStack, History, Loader2, AlertTriangle, LogIn } from "lucide-react";
import { fetchTestHistory, fetchAttemptDetail } from "../../../services/testApi";
import { useAuth } from "../../../context/AuthContext";
import { useExam } from "../../../context/ExamContext";
import TestScreen from "./TestScreen";
import { resolveExamId } from "./UseTestList";
import { useTheme } from "../../../context/ThemeContext";
import { useNavigate } from "react-router-dom";

/* ── fonts: loaded once, not re-imported on every render ── */
if (typeof document !== "undefined" && !document.getElementById("th-fonts")) {
  const l = document.createElement("link");
  l.id = "th-fonts"; l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap";
  document.head.appendChild(l);
}

/* ── exams (ids match the dashboard's selectedExam) ── */
const EXAMS = {
  cgl:    { name: "SSC CGL",  icon: "📋" },
  cpo:    { name: "SSC CPO",  icon: "🛡️" },
  mts:    { name: "SSC MTS",  icon: "📝" },
  chsl:   { name: "SSC CHSL", icon: "📄" },
  gd:     { name: "SSC GD",   icon: "⭐" },
  ntpc:   { name: "NTPC",     icon: "🚂" },
  groupd: { name: "Group D",  icon: "📦" },
};

// where each kind of test is taken (TestRunner routes, e.g. /test/pyq/<testId>)
const TEST_ROUTE = { PYQ: "pyq", SUBJECT_WISE: "subject", TOPIC_WISE: "topic", FULL: "full" };

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Does this attempt belong to the selected exam?
 *
 *  BUG THAT HID EVERY TEST: the backend sends `examId` as the exam's database UUID
 *  (e.g. "e529465e-8b5c-…"), but this used to compare it with the short dashboard code
 *  ("cgl") or the display name ("SSC CGL"). A UUID never equals either, so every single
 *  attempt was filtered out and the list was always empty.
 *
 *  Now the selected exam's code is translated to its UUID (resolveExamId) and compared
 *  with that. If the UUID can't be worked out, the attempt is shown rather than hidden —
 *  a student should never lose sight of their own tests because of a lookup problem. */
function matchesExam(t, examId, examUuid) {
  const exam = EXAMS[examId];
  if (!exam) return true;
  const raw = t.examId ?? t.exam_id ?? t.exam?.id ?? t.exam?.name ?? t.exam;
  if (raw && typeof raw === "string") {
    if (UUID_RE.test(raw)) {
      if (!examUuid) return true;
      return raw.toLowerCase() === String(examUuid).toLowerCase();
    }
    const n = norm(raw);
    return n === examId || n === norm(exam.name);
  }
  return norm(t.title).includes(norm(exam.name));
}

/** Subjects the user chose for a test, de-duplicated. */
function subjectNames(t) {
  const src = t.subjects || t.sectionBreakdown || t.sections || [];
  const names = src.map((s) => (typeof s === "string" ? s : s?.name ?? s?.subject ?? s?.title)).filter(Boolean);
  return [...new Set(names)];
}

/** Subject-wise tests are titled by their subjects; anything else never stays untitled. */
function displayTitle(t, examName) {
  if (t.type === "subject") {
    const subs = subjectNames(t);
    if (subs.length) return subs.join(" + ");
  }
  return t.title?.trim() || `${examName} ${t.label || "Test"}`.trim();
}

/* ── theme-aware tokens ── */
function getTokens(isDark) {
  return isDark ? {
    bg:"#16171C", bgElevated:"#1C1E25", surface:"#202229", surfaceAlt:"#272A33",
    border:"#34363F", ink:"#F2F2F5", inkSoft:"#9A9CAA", inkFaint:"#6B6D79",
    fuchsia:"#d946ef", fuchsiaBright:"#f472eb", fuchsiaSoft:"rgba(217,70,239,0.14)", fuchsiaBorder:"rgba(217,70,239,0.40)",
    correct:"#3ED9A0", wrong:"#FF5E72", skippedSolid:"#84869C", shadow:"rgba(0,0,0,0.5)",
    glow:"#6E215538", cardShadow:"none",
  } : {
    bg:"#F4F5F7", bgElevated:"#FFFFFF", surface:"#FFFFFF", surfaceAlt:"#F0F1F4",
    border:"#E2E4EA", ink:"#0F1117", inkSoft:"#5A5D6E", inkFaint:"#9395A3",
    fuchsia:"#d946ef", fuchsiaBright:"#c026d3", fuchsiaSoft:"rgba(217,70,239,0.08)", fuchsiaBorder:"rgba(217,70,239,0.30)",
    correct:"#059669", wrong:"#DC2626", skippedSolid:"#6B7280", shadow:"rgba(0,0,0,0.08)",
    glow:"#f5d0fe28", cardShadow:"0 1px 4px rgba(0,0,0,0.08)",
  };
}

const rootVars = (C) => ({
  "--bg": C.bg, "--elev": C.bgElevated, "--surface": C.surface, "--alt": C.surfaceAlt, "--border": C.border,
  "--ink": C.ink, "--soft": C.inkSoft, "--faint": C.inkFaint,
  "--f": C.fuchsia, "--fb": C.fuchsiaBright, "--fs": C.fuchsiaSoft, "--fbd": C.fuchsiaBorder,
  "--ok": C.correct, "--bad": C.wrong, "--skip": C.skippedSolid, "--cardshadow": C.cardShadow,
  "--glow": C.glow,
});

const CSS = `
.th{--hover-shadow:rgba(0,0,0,.25);min-height:100vh;min-height:100dvh;width:100%;background:var(--bg);position:relative;overflow:hidden;font-family:'Inter',sans-serif;color:var(--ink)}
.th *,.th *::before,.th *::after{box-sizing:border-box}
.th button{font-family:inherit}
.th-display{font-family:'Sora','Inter',sans-serif}
.th-mono{font-family:'JetBrains Mono',monospace}
.th-glow{pointer-events:none;position:absolute;top:0;left:0;right:0;height:320px;background:radial-gradient(ellipse 700px 280px at 50% -10%,var(--glow),transparent 70%)}
.th-inner{position:relative}
.th-wrap{max-width:740px;margin:0 auto;padding:40px 20px 60px}

.th-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:6px}
.th-eyebrow{font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:var(--f)}
.th-dash{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,#d946ef,#a21caf);color:#fff;font-size:11px;font-weight:700;letter-spacing:.5px;cursor:pointer;white-space:nowrap;box-shadow:0 4px 16px rgba(217,70,239,.3);transition:transform .2s,box-shadow .2s}
.th-h1{font-family:'Sora','Inter',sans-serif;font-size:clamp(1.75rem,6vw,2.25rem);font-weight:800;margin-bottom:8px;line-height:1.15}
.th-lead{color:var(--soft);font-size:14px;line-height:1.7;margin-bottom:16px;max-width:480px}
.th-exam{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:var(--fs);border:1px solid var(--fbd);color:var(--fb);font-size:12px;font-weight:600;margin-bottom:20px}

.th-note{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:12px;background:var(--alt);border:1px solid var(--border);color:var(--soft);font-size:12px;margin-bottom:20px;line-height:1.5}
.th-note svg{flex-shrink:0;margin-top:1px}

.th-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px}
.th-chip{padding:8px 14px;border-radius:20px;border:1px solid var(--border);background:var(--surface);color:var(--soft);font-weight:600;font-size:12px;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s,border-color .15s}
.th-chip.on{background:var(--f);border-color:var(--f);color:#fff}
.th-chip-n{opacity:.7;margin-left:5px}

.th-list{display:flex;flex-direction:column;gap:12px}
.th-card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:20px 22px;display:flex;flex-direction:column;gap:14px;box-shadow:var(--cardshadow);animation:thRise .3s ease both;transition:transform .15s,border-color .15s,box-shadow .15s}
.th-card-top{display:flex;align-items:flex-start;gap:16px}
.th-card-info{flex:1;min-width:0}
.th-type{display:inline-flex;align-items:center;gap:5px;max-width:100%;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;padding:2px 8px;border-radius:20px;border:1px solid;margin-bottom:8px}
.th-type.full{background:var(--f);color:#fff;border-color:transparent}
.th-type.pyq{background:var(--fs);color:var(--fb);border-color:var(--fbd)}
.th-type.subject,.th-type.topic{background:var(--alt);color:var(--soft);border-color:var(--border)}
.th-title{font-family:'Sora','Inter',sans-serif;font-size:17px;font-weight:700;line-height:1.35;margin-bottom:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.th-meta{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;font-size:12px;color:var(--faint)}
.th-meta span{display:flex;align-items:center;gap:4px}
.th-stats{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:10px;font-size:12px}
.th-sec-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.th-sec-chip{font-size:10px;font-weight:700;padding:3px 8px;border-radius:6px;border:1px solid;max-width:100%;overflow-wrap:anywhere}
.th-actions{display:flex;gap:8px;justify-content:flex-end}
.th-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:8px 16px;border-radius:10px;font-weight:600;font-size:12px;cursor:pointer;transition:background .15s,border-color .15s,color .15s,box-shadow .15s}
.th-btn.ghost{border:1px solid var(--border);background:transparent;color:var(--ink)}
.th-btn.main{border:0;background:var(--f);color:#fff;font-weight:700}
.th-center{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:80px 20px;color:var(--soft);font-size:14px;text-align:center}
.th-empty{text-align:center;padding:48px 0;color:var(--faint);font-size:14px}
.th-back{margin-top:8px;padding:9px 16px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--soft);cursor:pointer;font-size:12px}
.th-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:calc(100vw - 32px);text-align:center;background:var(--elev);color:var(--ink);border:1px solid var(--fbd);padding:10px 18px;border-radius:12px;font-size:13px;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.4);z-index:999}
.th-spin{animation:thSpin 1s linear infinite}
@keyframes thSpin{to{transform:rotate(360deg)}}
@keyframes thRise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

@media (hover:hover){
  .th-dash:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(217,70,239,.5)}
  .th-card:hover{transform:translateY(-2px);border-color:var(--fbd);box-shadow:0 12px 28px -16px var(--hover-shadow)}
  .th-chip:not(.on):hover{border-color:var(--fbd);color:var(--fb)}
  .th-btn.ghost:hover{background:var(--fs);border-color:var(--fbd);color:var(--fb)}
  .th-btn.main:hover{background:var(--fb);box-shadow:0 8px 20px -6px rgba(217,70,239,.5)}
}
.th button:focus-visible{outline:2px solid var(--fb);outline-offset:2px}

/* ── mobile ── */
@media (max-width:600px){
  .th-wrap{padding:20px 14px 40px}
  .th-lead{font-size:13px;margin-bottom:14px}
  .th-exam{margin-bottom:16px}
  .th-chips{flex-wrap:nowrap;overflow-x:auto;margin:0 -14px 18px;padding:0 14px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
  .th-chips::-webkit-scrollbar{display:none}
  .th-card{padding:16px;border-radius:14px;gap:12px}
  .th-card-top{gap:12px}
  .th-title{font-size:15px}
  .th-stats{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px}
  .th-actions .th-btn{flex:1;min-height:44px}
  .th-center{padding:56px 16px}
}
@media (prefers-reduced-motion:reduce){
  .th *{animation:none!important;transition:none!important}
}
`;

const SECTION_COLORS = ["#0ea5e9","#f59e0b","#3ED9A0","#d946ef","#a855f7","#ef4444"];

/* ── demo data (used only if the API is unreachable) ── */
const QA = [
  { text:"Solve for x: 2x + 5 = 17",options:["5","6","7","8"],correct:1,explanation:"2x=12, x=6." },
  { text:"sin(90°) = ?",options:["0","0.5","1","−1"],correct:2,explanation:"sin(90°)=1." },
  { text:"Interior angles of a triangle sum to:",options:["90°","180°","270°","360°"],correct:1,explanation:"Always 180°." },
  { text:"Probability of even on a die:",options:["1/6","1/3","1/2","2/3"],correct:2,explanation:"3/6=1/2." },
  { text:"log₁₀(100)=?",options:["1","2","10","100"],correct:1,explanation:"10²=100." },
];
const GI = [
  { text:"Next: 2,6,12,20,30,?",options:["36","40","42","44"],correct:2,explanation:"Differences:4,6,8,10,12 → 42." },
  { text:"CAT=24-1-20, DOG=?",options:["4-15-7","4-14-7","5-15-7","4-15-8"],correct:0,explanation:"D=4,O=15,G=7." },
  { text:"Odd one out: Apple,Mango,Carrot,Banana",options:["Apple","Mango","Carrot","Banana"],correct:2,explanation:"Carrot is a vegetable." },
  { text:"Find the missing number: 8,27,64,?",options:["100","121","125","216"],correct:2,explanation:"Cubes: 2³,3³,4³,5³=125." },
  { text:"Mirror image of 'b' is:",options:["d","p","q","b"],correct:1,explanation:"Mirror of b is p." },
];

function buildSec(name,bank,pattern) {
  const questions=bank.map((item,i)=>{
    const status=pattern[i]||"skipped";
    const userAnswer=status==="correct"?item.correct:status==="wrong"?(item.correct+1)%item.options.length:null;
    return { number:i+1,text:item.text,options:item.options,correct:item.correct,explanation:item.explanation,status,userAnswer };
  });
  return { name,questions,total:questions.length,
    correct:questions.filter(q=>q.status==="correct").length,
    wrong:questions.filter(q=>q.status==="wrong").length,
    skipped:questions.filter(q=>q.status==="skipped").length };
}
function summarize(sections) {
  const correct=sections.reduce((s,sec)=>s+sec.correct,0);
  const wrong=sections.reduce((s,sec)=>s+sec.wrong,0);
  const skipped=sections.reduce((s,sec)=>s+sec.skipped,0);
  const total=sections.reduce((s,sec)=>s+sec.total,0);
  const attempted=correct+wrong;
  return { correct,wrong,skipped,total,score:correct*4-wrong,maxScore:total*4,
    accuracy:attempted?Math.round(correct/attempted*1000)/10:0 };
}

const DEMO_TESTS=[
  { attemptId:"d1",testId:"d1",examId:"cgl",testType:"FULL",type:"full",label:"Full Paper",title:"SSC CGL Full Mock #12",date:"Jun 15, 2026",duration:"2h 0m",
    sections:[buildSec("Quantitative Aptitude",QA,["correct","wrong","correct","skipped","correct"]),buildSec("General Intelligence",GI,["wrong","correct","correct","skipped","wrong"])] },
  { attemptId:"d2",testId:"d2",examId:"cgl",testType:"PYQ",type:"pyq",label:"Previous Year · 2023",title:"SSC CGL Tier 1 2023",date:"Jun 10, 2026",duration:"1h 0m",
    sections:[buildSec("Quantitative Aptitude",QA,["correct","wrong","correct","correct","skipped"]),buildSec("General Intelligence",GI,["correct","correct","wrong","correct","wrong"])] },
  { attemptId:"d3",testId:"d3",examId:"cgl",testType:"SUBJECT_WISE",type:"subject",label:"Subject Wise",title:"",date:"Jun 8, 2026",duration:"30m",
    sections:[buildSec("General Intelligence",GI,["correct","wrong","correct","correct","skipped"]),buildSec("Quantitative Aptitude",QA,["correct","correct","wrong","skipped","correct"])] },
].map(t=>({...t,summary:summarize(t.sections)}));

/* ── score ring ── */
const ScoreRing = memo(function ScoreRing({ score, maxScore, size=60, C }) {
  const pct = maxScore ? Math.max(0,Math.min(100,Math.round(score/maxScore*100))) : 0;
  const tier = pct>=60?C.correct:pct>=35?C.fuchsia:C.wrong;
  const stroke=Math.max(4,size*0.09), r=(size-stroke)/2;
  const circ=2*Math.PI*r, offset=circ*(1-pct/100);
  return (
    <div style={{ position:"relative",width:size,height:size,flexShrink:0 }}>
      <svg width={size} height={size} style={{ transform:"rotate(-90deg)" }} aria-hidden>
        <circle cx={size/2} cy={size/2} r={r} stroke={C.border} strokeWidth={stroke} fill="none"/>
        <circle cx={size/2} cy={size/2} r={r} stroke={tier} strokeWidth={stroke} fill="none"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"/>
      </svg>
      <div className="th-mono" style={{ position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center" }}>
        <span style={{ fontWeight:600,lineHeight:1,fontSize:size*0.24,color:C.ink }}>{score}</span>
        <span style={{ fontSize:size*0.13,color:C.inkFaint }}>/ {maxScore}</span>
      </div>
    </div>
  );
});

function tierColor(c,t,C) { if(!t)return C.skippedSolid; const p=c/t*100; return p>=60?C.correct:p>=35?C.fuchsia:C.wrong; }

/* ── test card ── */
const TYPE_ICON = { full:FileStack, pyq:History, subject:BookOpen, topic:Layers };

const TestCard = memo(function TestCard({ test, onReview, onReattempt, C }) {
  const type = TYPE_ICON[test.type] ? test.type : "full";
  const TypeIcon = TYPE_ICON[type];
  const { correct,wrong,skipped,score,maxScore,accuracy } = test.summary;
  const bd = (type==="full"||type==="pyq")
    ? (test.sectionBreakdown||test.sections?.map(({name,correct,wrong,skipped,total})=>({name,correct,wrong,skipped,total})))
    : null;
  return (
    <div className="th-card">
      <div className="th-card-top">
        <div className="th-card-info">
          <span className={`th-type ${type}`}><TypeIcon size={11}/> {test.label}</span>
          <div className="th-title">{test.title}</div>
          <div className="th-meta">
            <span><Calendar size={12}/> {test.date}</span>
            <span><Clock size={12}/> {test.duration}</span>
          </div>
          <div className="th-stats th-mono">
            <span style={{ color:C.correct }}>{correct} correct</span>
            <span style={{ color:C.wrong }}>{wrong} wrong</span>
            <span style={{ color:C.skippedSolid }}>{skipped} skipped</span>
            <span style={{ color:C.fuchsiaBright }}>{accuracy}% accuracy</span>
          </div>
          {bd && bd.length > 1 && (
            <div className="th-sec-chips">
              {bd.map(s=>{
                const color=tierColor(s.correct,s.correct+s.wrong,C);
                return (
                  <span key={s.name} className="th-sec-chip th-mono" style={{ background:`${color}1A`,color,borderColor:`${color}55` }}>
                    {s.name} · {s.correct}/{s.total}
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <ScoreRing score={score} maxScore={maxScore} size={56} C={C}/>
      </div>
      <div className="th-actions">
        <button onClick={()=>onReview(test)} className="th-btn ghost">Review paper</button>
        <button onClick={()=>onReattempt(test)} className="th-btn main"><RotateCcw size={13}/> Re-attempt</button>
      </div>
    </div>
  );
});

/* ── history view ── */
const FILTERS=[
  {key:"all",label:"All tests"},{key:"full",label:"Full paper"},
  {key:"pyq",label:"Previous year"},{key:"subject",label:"Subject wise"},{key:"topic",label:"Topic wise"},
];

function HistoryView({ tests, exam, loading, usingDemo, error, onReview, onReattempt, C }) {
  const [filter,setFilter]=useState("all");
  const navigate=useNavigate();
  const filtered=useMemo(()=>filter==="all"?tests:tests.filter(t=>t.type===filter),[tests,filter]);
  const counts=useMemo(()=>{
    const c={all:tests.length};
    tests.forEach(t=>{ c[t.type]=(c[t.type]||0)+1; });
    return c;
  },[tests]);

  return (
    <div className="th-wrap">
      <div className="th-top">
        <div className="th-eyebrow">Your practice record</div>
        <button className="th-dash" onClick={()=>navigate("/dashboard")}>
          <span aria-hidden>📊</span> Go to Dashboard
        </button>
      </div>
      <h1 className="th-h1">Test history</h1>
      <p className="th-lead">
        Previous year papers, subject wise drills, topic wise practice and full paper mocks for your selected exam.
      </p>
      <div className="th-exam"><span aria-hidden>{exam.icon}</span> {exam.name}</div>

      {usingDemo && (
        <div className="th-note">
          <AlertTriangle size={14} color={C.fuchsiaBright}/>
          <span>Showing sample data. Couldn't reach the API{error?` (${error})`:""}.</span>
        </div>
      )}

      <div className="th-chips" role="tablist">
        {FILTERS.map(f=>(
          <button key={f.key} role="tab" aria-selected={filter===f.key}
            className={`th-chip${filter===f.key?" on":""}`} onClick={()=>setFilter(f.key)}>
            {f.label}<span className="th-chip-n">{counts[f.key]||0}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display:"flex",justifyContent:"center",padding:"60px 0" }}>
          <Loader2 size={22} color={C.fuchsia} className="th-spin"/>
        </div>
      ) : (
        <div className="th-list">
          {filtered.map(t=>(
            <TestCard key={t.attemptId} test={t} onReview={onReview} onReattempt={onReattempt} C={C}/>
          ))}
          {filtered.length===0&&(
            <p className="th-empty">
              {filter==="all" ? `No ${exam.name} tests yet. Attempt one to see it here.` : "No tests in this category yet."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ── transform for review screen ── */
function transformAttemptForReview(detail, title) {
  const sections=detail.sections.map((sec,sIdx)=>({
    id:`sec-${sIdx}`,name:sec.name,color:SECTION_COLORS[sIdx%SECTION_COLORS.length],count:sec.total,
  }));
  const questions=detail.sections.flatMap((sec,sIdx)=>
    sec.questions.map(q=>({
      id:`${sIdx}-${q.number}`,number:q.number,sectionId:`sec-${sIdx}`,
      // the real question id — lets the student bookmark a question straight from the review screen
      questionId:q.id,
      text:q.text,options:q.options,explanation:q.explanation,correctIndex:q.correct,
    }))
  );
  const answers={}, correctAnswers={};
  detail.sections.forEach((sec,sIdx)=>{
    sec.questions.forEach(q=>{
      const qId=`${sIdx}-${q.number}`;
      answers[qId]=q.userAnswer;
      correctAnswers[qId]=q.correct;
    });
  });
  return {
    test:{ testName:title||detail.title,durationMins:0,sections,questions },
    reviewData:{ answers,correctAnswers,timePerQ:detail.timePerQ||{} },
  };
}

function Toast({ message, onDone }) {
  useEffect(()=>{ const t=setTimeout(onDone,2400); return()=>clearTimeout(t); },[onDone]);
  return <div className="th-toast" role="status">{message}</div>;
}

function Centered({ icon:Icon, spin, children, C }) {
  return (
    <div className="th-center">
      <Icon size={22} color={C.fuchsiaBright} className={spin?"th-spin":undefined}/>
      {children}
    </div>
  );
}

/* ── page root ── */
export default function TestHistoryPage() {
  const { isAuthenticated, loading:authLoading } = useAuth();
  const { selectedExam } = useExam();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const isDark = theme === "dark";
  const C = useMemo(()=>getTokens(isDark),[isDark]);
  const vars = useMemo(()=>rootVars(C),[C]);

  // keep <html data-theme> in sync with the app theme
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); }, [theme]);

  const [view,setView]=useState("history");
  const [tests,setTests]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(null);
  const [usingDemo,setUsingDemo]=useState(false);

  const [reviewProps,setReviewProps]=useState(null);
  const [reviewLoading,setReviewLoading]=useState(false);
  const [reviewError,setReviewError]=useState(null);
  const [reviewTarget,setReviewTarget]=useState(null);   // { attemptId, title }
  const [reviewLang,setReviewLang]=useState("en");
  const [toast,setToast]=useState(null);
  const clearToast=useCallback(()=>setToast(null),[]);

  // The selected exam's database UUID (the backend labels every attempt with it).
  // undefined = still looking it up · null = couldn't be worked out
  const [examUuid,setExamUuid]=useState(undefined);
  useEffect(()=>{
    let cancelled=false;
    setExamUuid(undefined);
    (async()=>{
      try {
        const id = await resolveExamId(selectedExam);
        if(!cancelled) setExamUuid(id || null);
      } catch { if(!cancelled) setExamUuid(null); }
    })();
    return ()=>{ cancelled=true; };
  },[selectedExam]);

  useEffect(()=>{
    if(authLoading) return;
    if(!isAuthenticated){ setLoading(false); return; }
    let cancelled=false;
    setLoading(true);
    fetchTestHistory()
      .then(d=>{ if(!cancelled) setTests(d); })
      .catch(e=>{ if(!cancelled){ setError(e.message); setUsingDemo(true); setTests(DEMO_TESTS); } })
      .finally(()=>{ if(!cancelled) setLoading(false); });
    return ()=>{ cancelled=true; };
  },[authLoading,isAuthenticated]);

  const exam = EXAMS[selectedExam] || { name:"your exam", icon:"📋" };

  // only the selected exam's attempts, each with a guaranteed title
  const examTests = useMemo(
    ()=>tests.filter(t=>matchesExam(t,selectedExam,examUuid)).map(t=>({...t,title:displayTitle(t,exam.name)})),
    [tests,selectedExam,examUuid,exam.name]
  );

  const loadReview = useCallback(async(target,lang)=>{
    const detail = await fetchAttemptDetail(target.attemptId,lang);
    setReviewProps(transformAttemptForReview(detail,target.title));
  },[]);

  const handleReview=useCallback(async(test)=>{
    const target={ attemptId:test.attemptId,title:test.title };
    setReviewTarget(target); setReviewLang("en");
    setReviewLoading(true); setReviewError(null); setView("review");
    try {
      if(test.sections) setReviewProps(transformAttemptForReview(test,test.title)); // demo data carries its own questions
      else await loadReview(target,"en");
    } catch(e){ setReviewError(e.message); }
    finally{ setReviewLoading(false); }
  },[loadReview]);

  // EN / हि switch inside the review screen (it used to do nothing here)
  const handleReviewLang=useCallback(async(lang)=>{
    setReviewLang(lang);
    if(!reviewTarget||usingDemo) return;
    try { await loadReview(reviewTarget,lang); }
    catch { setToast("Couldn't switch language. Check your connection."); }
  },[reviewTarget,usingDemo,loadReview]);

  // Re-attempt = open the real test runner for this test (instructions → timer → submit).
  // It used to open an empty test screen: history rows don't carry their questions.
  const handleReattempt=useCallback((test)=>{
    if(usingDemo){ setToast("Demo data — connect the API to re-attempt tests."); return; }
    const slug=TEST_ROUTE[test.testType];
    if(!slug||!test.testId){ setToast("This test can't be re-attempted from here."); return; }
    navigate(`/test/${slug}/${test.testId}`);
  },[usingDemo,navigate]);

  const handleBack=useCallback(()=>{ setView("history"); setReviewProps(null); setReviewTarget(null); },[]);

  const shell=(children)=>(
    <div className="th" style={vars}>
      <style>{CSS}</style>
      <div className="th-glow"/>
      <div className="th-inner">{children}</div>
      {toast&&<Toast message={toast} onDone={clearToast}/>}
    </div>
  );

  if(authLoading) return shell(<Centered icon={Loader2} spin C={C}>Checking your session…</Centered>);
  if(!isAuthenticated) return shell(<Centered icon={LogIn} C={C}>Log in to see your test history.</Centered>);

  if(view==="review") {
    if(reviewLoading) return shell(<Centered icon={Loader2} spin C={C}>Loading question paper…</Centered>);
    if(reviewError||!reviewProps) return shell(
      <Centered icon={AlertTriangle} C={C}>
        Couldn't load this attempt{reviewError?`: ${reviewError}`:""}
        <button className="th-back" onClick={handleBack}>← Back to history</button>
      </Centered>
    );
    return shell(
      <TestScreen
        test={reviewProps.test}
        reviewData={reviewProps.reviewData}
        mode="review"
        language={reviewLang}
        onLanguageChange={handleReviewLang}
        onBack={handleBack}
        candidate={{ name:"",id:reviewProps.test.testName||"" }}
      />
    );
  }

  return shell(
    <HistoryView
      tests={examTests} exam={exam} loading={loading||examUuid===undefined} usingDemo={usingDemo} error={error}
      onReview={handleReview} onReattempt={handleReattempt} C={C}
    />
  );
}
