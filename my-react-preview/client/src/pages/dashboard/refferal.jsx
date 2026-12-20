import { useState, useEffect, useCallback, useMemo, useRef, memo } from "react";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TARGET = 2;

const STEPS = [
  { icon: "📋", n: "01", title: "Share your code", desc: "Send your referral code or link to friends preparing for SSC or Railway exams." },
  { icon: "👥", n: "02", title: "Friends sign up", desc: "Your friend registers on SpeedMock using your code or link." },
  { icon: "💳", n: "03", title: "They subscribe", desc: "When 2 referred friends buy a paid plan, 1 free month is added to your account automatically." },
];

/* ─── helpers ─── */
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("speedmock_auth_token")}` });

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function maskMobile(m) {
  if (!m) return "••••••••••";
  const s = String(m);
  return `${s.slice(0, 2)}••••••${s.slice(-2)}`;
}

function timeAgo(d) {
  const t = new Date(d).getTime();
  if (!t) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/* ─── parts ─── */
const ProgressRing = memo(function ProgressRing({ value, target }) {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const dash = Math.min(1, value / target) * circ;
  return (
    <div className="rf-ring">
      <svg width="80" height="80" viewBox="0 0 80 80" style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <defs>
          <linearGradient id="rfGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e91e8c" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={r} strokeWidth="7" fill="none" stroke="var(--rf-bg4)" />
        <circle cx="40" cy="40" r={r} strokeWidth="7" fill="none" stroke="url(#rfGrad)" strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`} style={{ transition: "stroke-dasharray .8s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div className="rf-ring-text">
        <div className="rf-ring-val">{value}</div>
        <div className="rf-ring-unit">of {target}</div>
      </div>
    </div>
  );
});

const ReferralItem = memo(function ReferralItem({ r }) {
  const done = r.status === "converted";
  return (
    <div className="rf-item">
      <div className="rf-avatar">{r.name?.charAt(0)?.toUpperCase() || "?"}</div>
      <div className="rf-item-info">
        <div className="rf-item-name rf-ellipsis">{r.name || "Friend"}</div>
        <div className="rf-item-date">
          +91 {maskMobile(r.mobile)} · Joined {timeAgo(r.created_at)}
          {r.converted_at && ` · Subscribed ${timeAgo(r.converted_at)}`}
        </div>
      </div>
      <div className={`rf-status ${done ? "converted" : "pending"}`}>{done ? "✓ Subscribed" : "Pending"}</div>
    </div>
  );
});

const Stat = ({ value, label, color }) => (
  <div className="rf-stat" style={color && { borderColor: `${color}33` }}>
    <div className="rf-stat-val" style={color && { color }}>{value}</div>
    <div className="rf-stat-lbl">{label}</div>
  </div>
);

/* ─── main ─── */
export default function ReferralCard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(""); // "code" | "link" | "share" | "fail"
  const timer = useRef();

  const load = useCallback(async (silent = false, signal) => {
    if (!silent) { setLoading(true); setError(""); }
    try {
      const res = await fetch(`${API}/referral/me`, { headers: authHeaders(), signal });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error();
      setData(json);
      setError("");
    } catch (e) {
      if (e.name === "AbortError") return;
      if (!silent) setError("Couldn't load your referral data.");
    } finally {
      if (!silent && !signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    load(false, ctrl.signal);
    // refresh quietly when the user returns to the tab (picks up new conversions)
    const onVisible = () => document.visibilityState === "visible" && load(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      ctrl.abort();
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const showFlash = useCallback((key) => {
    setFlash(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlash(""), 2000);
  }, []);

  const code = data?.code;
  const stats = data?.stats ?? { total: 0, converted: 0, pending: 0 };
  const referralLink = code ? `${window.location.origin}/signup?ref=${encodeURIComponent(code)}` : "";

  const { cycle, nextAt, freeMonths } = useMemo(() => {
    const c = stats.converted % TARGET;
    return {
      cycle: c,
      nextAt: TARGET - c,
      freeMonths: stats.freeMonths ?? Math.floor(stats.converted / TARGET), // prefer server value
    };
  }, [stats.converted, stats.freeMonths]);

  const copyCode = useCallback(async () => showFlash((await copyText(code)) ? "code" : "fail"), [code, showFlash]);
  const copyLink = useCallback(async () => showFlash((await copyText(referralLink)) ? "link" : "fail"), [referralLink, showFlash]);

  const share = useCallback(async () => {
    const text = `Join SpeedMock — India's SSC & Railway exam prep platform! Sign up with my referral code ${code} and get started.\n\n${referralLink}`;
    if (navigator.share) {
      try { await navigator.share({ title: "Join SpeedMock", text, url: referralLink }); } catch {}
    } else {
      showFlash((await copyText(text)) ? "share" : "fail");
    }
  }, [code, referralLink, showFlash]);

  if (loading) {
    return (
      <div className="rf">
        <style>{CSS}</style>
        <div style={{ padding: 24 }}>
          {[80, 60, 100, 70, 55].map((w, i) => <div key={i} className="rf-skel" style={{ width: `${w}%` }} />)}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rf">
        <style>{CSS}</style>
        <div className="rf-empty" style={{ padding: 32 }}>
          <div>{error || "Something went wrong."}</div>
          <button className="rf-btn" style={{ marginTop: 14 }} onClick={() => load()}>Try again</button>
        </div>
      </div>
    );
  }

  const referrals = data.referrals || [];
  const head =
    cycle === 0 && stats.converted > 0 ? "Free month earned 🎉 — invite 2 more for the next"
    : cycle === 0 ? "Invite 2 friends to subscribe"
    : "1 more friend to subscribe — almost there!";

  return (
    <div className="rf">
      <style>{CSS}</style>

      {data.pendingRewards?.length > 0 && (
        <div className="rf-reward">
          <span className="rf-reward-icon">🎁</span>
          <div>
            <div className="rf-reward-head">You earned a free month!</div>
            <div className="rf-reward-sub">Your subscription has been extended by 1 month. Keep referring!</div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="rf-header">
        <div className="rf-title-row">
          <div className="rf-icon">🎯</div>
          <div style={{ minWidth: 0 }}>
            <h2 className="rf-title">Refer & Earn</h2>
            <p className="rf-sub">
              When <strong style={{ color: "var(--rf-t)" }}>2 of your friends buy a subscription</strong>, you get{" "}
              <strong style={{ color: "var(--rf-f)" }}>1 month free</strong>, added to your account automatically.
            </p>
          </div>
        </div>
        <button className="rf-dash" onClick={() => navigate("/dashboard")}>
          <span aria-hidden>📊</span> Dashboard
        </button>
      </div>

      {/* CODE */}
      <div className="rf-section">
        <div className="rf-label">Your referral code</div>
        <div className="rf-code-row">
          <div className="rf-code-wrap">
            <div className="rf-code-box">
              <div className="rf-code-text rf-ellipsis">{code}</div>
              <button className="rf-copy" onClick={copyCode} aria-label="Copy referral code">{flash === "code" ? "✅" : "📋"}</button>
            </div>
            {flash === "code" && <div className="rf-toast">Copied!</div>}
          </div>
          <button className="rf-btn" onClick={share}>📤 Share</button>
        </div>

        <div className="rf-link-row">
          <span className="rf-link-text">{referralLink}</span>
          <button className="rf-link-copy" onClick={copyLink}>{flash === "link" ? "✅ Copied" : "Copy link"}</button>
        </div>
        {flash === "share" && <div className="rf-note-ok">Share text copied. Paste it anywhere.</div>}
        {flash === "fail" && <div className="rf-note-err">Couldn't copy. Please copy it manually.</div>}
      </div>

      {/* PROGRESS */}
      <div className="rf-section">
        <div className="rf-label rf-line">Progress to next free month</div>
        <div className="rf-progress">
          <ProgressRing value={cycle} target={TARGET} />
          <div className="rf-progress-info">
            <div className="rf-progress-head">{head}</div>
            <div className="rf-progress-desc">
              {nextAt} more friend{nextAt > 1 ? "s" : ""} need{nextAt === 1 ? "s" : ""} to buy a subscription to unlock your next free month.
            </div>
            <div className="rf-bar"><div style={{ width: `${(cycle / TARGET) * 100}%` }} /></div>
            <div className="rf-meta">
              <span>{cycle}/{TARGET} this cycle</span>
              <span>{stats.converted} paid referrals</span>
            </div>
          </div>
        </div>

        <div className="rf-stats">
          <Stat value={stats.total} label="Friends joined" />
          <Stat value={stats.converted} label="Subscribed" color="#22c55e" />
          <Stat value={stats.pending} label="Pending" color="#f59e0b" />
          <Stat value={freeMonths} label="Free months" color="#a855f7" />
        </div>
      </div>

      {/* LIST */}
      <div className="rf-section">
        <div className="rf-label rf-line">
          Friends you referred
          <span className="rf-count">{referrals.length} total</span>
        </div>
        {referrals.length === 0 ? (
          <div className="rf-empty">
            <div style={{ fontSize: 34, marginBottom: 8 }}>👥</div>
            No referrals yet. Share your code to get started!
          </div>
        ) : (
          <div className="rf-list">
            {referrals.map((r, i) => <ReferralItem key={r.id ?? i} r={r} />)}
          </div>
        )}
      </div>

      {/* HOW IT WORKS */}
      <div className="rf-section rf-last">
        <div className="rf-label rf-line">How it works</div>
        <div className="rf-steps">
          {STEPS.map((s) => (
            <div key={s.n} className="rf-step">
              <div className="rf-step-num">{s.n}</div>
              <div className="rf-step-icon">{s.icon}</div>
              <div>
                <div className="rf-step-title">{s.title}</div>
                <div className="rf-step-desc">{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="rf-foot">
          Rewards are applied automatically. Every 2 paid referrals = 1 free month, with no limit. Free months stack on top of your current subscription end date.
        </p>
      </div>
    </div>
  );
}

/* ─── styles (static, scoped under .rf) ─── */
const CSS = `
.rf{
  --rf-bg2:var(--bg2,#18181f);--rf-bg3:var(--bg3,#1e1e28);--rf-bg4:var(--bg4,#21212e);
  --rf-b:var(--b,#32323f);--rf-t:var(--t,#fff);--rf-m:var(--m,#7a7a90);
  --rf-f:var(--f,#e91e8c);--rf-fl:var(--fl,#ff3aaa);
  position:relative;overflow:hidden;width:100%;
  background:var(--rf-bg2);border:1px solid var(--rf-b);border-radius:22px;
  color:var(--rf-t);font-family:'Outfit',sans-serif;
  animation:rfRise .4s ease both;
}
.rf *,.rf *::before,.rf *::after{box-sizing:border-box}
.rf button{font-family:inherit}
.rf::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#e91e8c,#a855f7,#f59e0b)}
.rf-ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
@keyframes rfRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes rfShimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes rfToast{0%{opacity:0;transform:translate(-50%,4px)}15%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
.rf-skel{height:14px;border-radius:8px;margin-bottom:14px;background:linear-gradient(90deg,var(--rf-bg3) 25%,var(--rf-bg4) 50%,var(--rf-bg3) 75%);background-size:200% 100%;animation:rfShimmer 1.5s infinite linear}

/* header */
.rf-header{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:26px 30px 22px;border-bottom:1px solid var(--rf-b);background:linear-gradient(135deg,rgba(233,30,140,.06),transparent 70%)}
.rf-title-row{display:flex;align-items:flex-start;gap:14px;min-width:0}
.rf-icon{width:52px;height:52px;border-radius:15px;font-size:26px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,rgba(233,30,140,.18),rgba(168,85,247,.1));border:1px solid rgba(233,30,140,.3)}
.rf-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(1.4rem,5vw,1.8rem);letter-spacing:2.5px;line-height:1.1}
.rf-sub{font-size:.8rem;color:var(--rf-m);margin-top:4px;line-height:1.6;max-width:460px}
.rf-dash{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,var(--rf-f),var(--rf-fl));color:#fff;font-size:.74rem;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;box-shadow:0 4px 16px rgba(233,30,140,.3);transition:transform .2s,box-shadow .2s}

/* sections */
.rf-section{padding:24px 30px;border-bottom:1px solid var(--rf-b)}
.rf-last{border-bottom:0}
.rf-label{font-size:.66rem;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--rf-m);margin-bottom:14px}
.rf-line{display:flex;align-items:center;gap:10px}
.rf-line::after{content:'';flex:1;height:1px;background:var(--rf-b);order:1}
.rf-count{order:2;color:var(--rf-f);font-weight:700;letter-spacing:0;text-transform:none;font-size:.76rem;white-space:nowrap}

/* buttons */
.rf-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border-radius:12px;border:1px solid var(--rf-b);background:var(--rf-bg3);color:var(--rf-t);font-size:.82rem;font-weight:600;cursor:pointer;transition:border-color .2s,color .2s}
.rf button:focus-visible{outline:2px solid var(--rf-fl);outline-offset:2px}
@media(hover:hover){
  .rf-btn:hover{border-color:var(--rf-f);color:var(--rf-f)}
  .rf-dash:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(233,30,140,.5)}
  .rf-copy:hover{background:rgba(233,30,140,.2)}
  .rf-link-copy:hover{color:var(--rf-fl)}
  .rf-item:hover{border-color:var(--rf-b)}
  .rf-step:hover{border-color:rgba(233,30,140,.25)}
}

/* code */
.rf-code-row{display:flex;align-items:stretch;gap:12px}
.rf-code-wrap{position:relative;flex:1;max-width:360px;min-width:0}
.rf-code-box{display:flex;align-items:stretch;height:100%;background:var(--rf-bg3);border:1px solid rgba(233,30,140,.3);border-radius:14px;overflow:hidden}
.rf-code-text{flex:1;padding:12px 18px;font-family:'DM Mono',ui-monospace,monospace;font-size:clamp(1.05rem,4.5vw,1.4rem);font-weight:700;letter-spacing:3px;color:var(--rf-f);align-self:center;user-select:all}
.rf-copy{width:56px;flex-shrink:0;border:0;border-left:1px solid rgba(233,30,140,.2);background:rgba(233,30,140,.1);color:var(--rf-f);font-size:1.1rem;cursor:pointer;min-height:52px;transition:background .2s}
.rf-toast{position:absolute;top:-32px;left:50%;transform:translateX(-50%);background:#22c55e;color:#fff;font-size:.7rem;font-weight:700;padding:4px 12px;border-radius:8px;white-space:nowrap;animation:rfToast 2s ease forwards;pointer-events:none}
.rf-link-row{display:flex;align-items:center;gap:10px;margin-top:12px;padding:6px 6px 6px 14px;background:var(--rf-bg3);border:1px solid var(--rf-b);border-radius:10px}
.rf-link-text{flex:1;min-width:0;font:.7rem 'DM Mono',ui-monospace,monospace;color:var(--rf-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rf-link-copy{flex-shrink:0;min-height:36px;padding:0 10px;border:0;background:none;color:var(--rf-f);font-size:.74rem;font-weight:700;cursor:pointer}
.rf-note-ok,.rf-note-err{font-size:.76rem;margin-top:10px}
.rf-note-ok{color:#22c55e}.rf-note-err{color:#fc8181}

/* progress */
.rf-progress{display:flex;align-items:center;gap:20px;padding:20px 22px;border-radius:16px;border:1px solid rgba(233,30,140,.2);background:linear-gradient(135deg,rgba(233,30,140,.06),var(--rf-bg3) 70%)}
.rf-ring{position:relative;width:80px;height:80px;flex-shrink:0}
.rf-ring-text{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.rf-ring-val{font-family:'Bebas Neue',sans-serif;font-size:1.5rem;color:var(--rf-f);line-height:1}
.rf-ring-unit{font-size:.56rem;color:var(--rf-m);font-weight:700;letter-spacing:1px}
.rf-progress-info{flex:1;min-width:0}
.rf-progress-head{font-size:.94rem;font-weight:800;line-height:1.35}
.rf-progress-desc{font-size:.76rem;color:var(--rf-m);margin-top:4px;line-height:1.6}
.rf-bar{margin-top:12px;height:8px;background:var(--rf-bg4);border-radius:100px;overflow:hidden}
.rf-bar div{height:100%;border-radius:100px;background:linear-gradient(90deg,#e91e8c,#a855f7);transition:width .8s cubic-bezier(.4,0,.2,1)}
.rf-meta{display:flex;justify-content:space-between;gap:8px;font-size:.64rem;color:var(--rf-m);margin-top:5px}
.rf-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:16px}
.rf-stat{padding:14px 10px;border-radius:13px;background:var(--rf-bg3);border:1px solid var(--rf-b);text-align:center;min-width:0}
.rf-stat-val{font-family:'Bebas Neue',sans-serif;font-size:1.8rem;letter-spacing:1px;color:var(--rf-f);line-height:1.1}
.rf-stat-lbl{font-size:.58rem;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--rf-m);margin-top:2px}

/* list */
.rf-list{display:flex;flex-direction:column;gap:8px}
.rf-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--rf-bg3);border:1px solid transparent}
.rf-avatar{width:38px;height:38px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:1rem;font-weight:800;color:var(--rf-f);background:linear-gradient(135deg,rgba(233,30,140,.2),rgba(168,85,247,.15));border:1px solid rgba(233,30,140,.25)}
.rf-item-info{flex:1;min-width:0}
.rf-item-name{font-size:.84rem;font-weight:700}
.rf-item-date{font-size:.7rem;color:var(--rf-m);margin-top:2px;line-height:1.5}
.rf-status{flex-shrink:0;font-size:.62rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:4px 10px;border-radius:100px;white-space:nowrap}
.rf-status.pending{background:rgba(245,158,11,.12);color:#f59e0b;border:1px solid rgba(245,158,11,.2)}
.rf-status.converted{background:rgba(34,197,94,.12);color:#22c55e;border:1px solid rgba(34,197,94,.2)}
.rf-empty{text-align:center;padding:26px 16px;color:var(--rf-m);font-size:.84rem}

/* how it works */
.rf-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.rf-step{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:18px 16px;background:var(--rf-bg3);border:1px solid var(--rf-b);border-radius:14px}
.rf-step-num{position:absolute;top:8px;right:12px;font-family:'Bebas Neue',sans-serif;font-size:2rem;color:rgba(233,30,140,.12)}
.rf-step-icon{font-size:1.7rem}
.rf-step-title{font-size:.84rem;font-weight:800;margin-bottom:4px}
.rf-step-desc{font-size:.72rem;color:var(--rf-m);line-height:1.6}
.rf-foot{margin-top:14px;font-size:.72rem;color:var(--rf-m);line-height:1.8}

/* reward banner */
.rf-reward{display:flex;align-items:center;gap:14px;margin:20px 30px 0;padding:16px 20px;border-radius:14px;background:linear-gradient(135deg,rgba(34,197,94,.1),rgba(34,197,94,.04));border:1px solid rgba(34,197,94,.3)}
.rf-reward-icon{font-size:1.7rem}
.rf-reward-head{font-size:.88rem;font-weight:800;color:#22c55e}
.rf-reward-sub{font-size:.76rem;color:var(--rf-m);margin-top:3px}

/* ── tablet / mobile ── */
@media(max-width:680px){
  .rf{border-radius:16px}
  .rf-header{flex-direction:column;padding:18px 16px;gap:14px}
  .rf-icon{width:44px;height:44px;font-size:22px}
  .rf-dash{width:100%;justify-content:center;min-height:44px}
  .rf-section{padding:18px 16px}
  .rf-code-row{flex-direction:column}
  .rf-code-wrap{max-width:none}
  .rf-btn{width:100%}
  .rf-progress{padding:16px;gap:14px}
  .rf-stats{grid-template-columns:repeat(2,1fr);gap:8px}
  .rf-steps{grid-template-columns:1fr;gap:10px}
  .rf-step{flex-direction:row;text-align:left;align-items:flex-start;padding:14px}
  .rf-reward{margin:14px 16px 0;padding:14px}
}
@media(max-width:420px){
  .rf-progress{flex-direction:column;text-align:center}
  .rf-item{flex-wrap:wrap}
  .rf-status{margin-left:50px}
  .rf-code-text{letter-spacing:2px;padding:12px}
}
@media(prefers-reduced-motion:reduce){
  .rf,.rf *{animation:none!important;transition:none!important}
}
`;
