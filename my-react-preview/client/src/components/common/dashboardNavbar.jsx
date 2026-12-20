import { useState, useEffect, useRef, useCallback, useLayoutEffect, memo } from "react";
import { useNavigate } from "react-router-dom";
import LogoComponent from "./logo";

import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import { useExam } from "../../context/ExamContext";
import { useGoal } from "../../context/GoalContext";
// NOTE: removed unused imports (`Settings`, `useLocation`) — importing the whole
// settings page here made it part of the dashboard's bundle for no reason.

// ── Rank system (mirrors ProgressTracker) ──────────────────────────
const RANKS = [
  { rank:1,  name:"Ghost",        emoji:"👻", xp:0     },
  { rank:2,  name:"Rookie",       emoji:"🌱", xp:50    },
  { rank:3,  name:"Grinder",      emoji:"⚙️", xp:150   },
  { rank:4,  name:"Hustler",      emoji:"🔥", xp:350   },
  { rank:5,  name:"Warlord",      emoji:"⚔️", xp:700   },
  { rank:6,  name:"Legend",       emoji:"🏆", xp:1200  },
  { rank:7,  name:"Pro",          emoji:"💜", xp:2000  },
  { rank:8,  name:"Aura",         emoji:"✨", xp:3500  },
  { rank:9,  name:"Sigma",        emoji:"🌀", xp:5500  },
  { rank:10, name:"Mythic",       emoji:"🔮", xp:8000  },
  { rank:11, name:"Zenz",         emoji:"🧘", xp:11000 },
  { rank:12, name:"Phantom",      emoji:"🌫️",xp:15000 },
  { rank:13, name:"Infinite",     emoji:"♾️", xp:20000 },
  { rank:14, name:"Transcendent", emoji:"🌟", xp:28000 },
  { rank:15, name:"GOAT",         emoji:"🐐", xp:40000 },
];
function getRankFromXP(xp) {
  let cur = RANKS[0];
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (xp >= RANKS[i].xp) { cur = RANKS[i]; break; }
  }
  return cur;
}

// Remember the XP across navigations so the navbar doesn't refetch it on every page.
let xpCache = { userId: null, xp: null };

const GOAL_PRESETS = [10, 25, 50, 75, 100, 150, 200];

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
:root {
  --f:#d946ef; --fl:#e879f9; --fd:#a21caf;
  --nb-h: 62px;

  /* DARK theme */
  --bg:#0e0e0e; --bg2:#141414; --bg3:#1c1c1c; --bg4:#242424;
  --t:#f0f0f0; --t2:#c0c0c0; --m:#888; --m2:#444;
  --b:rgba(217,70,239,0.16); --b2:rgba(255,255,255,0.07);
  --card:rgba(255,255,255,0.03);
  --shadow: 0 20px 60px rgba(0,0,0,0.7);
  --overlay: rgba(0,0,0,0.6);
}
/* :root[data-theme] is more specific than a bare :root, so no other stylesheet's
   ":root { ... }" can ever override the light theme again. */
:root[data-theme="light"], [data-theme="light"] {
  --bg:#f4f4f6; --bg2:#ffffff; --bg3:#eeeeee; --bg4:#e4e4e4;
  --t:#111111; --t2:#333333; --m:#666; --m2:#bbb;
  --b:rgba(217,70,239,0.2); --b2:rgba(0,0,0,0.08);
  --card:rgba(0,0,0,0.03);
  --shadow: 0 20px 60px rgba(0,0,0,0.15);
  --overlay: rgba(0,0,0,0.35);
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'DM Sans', sans-serif; background: var(--bg); color: var(--t); transition: background .3s, color .3s; }
button, input { font-family: 'DM Sans', sans-serif; }
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-thumb { background: var(--f); border-radius: 4px; }

/* ═══════════════════════════════════════════
   NAVBAR
═══════════════════════════════════════════ */
.nb {
  position: fixed; top: 0; left: 0; right: 0; z-index: 970;
  height: var(--nb-h);
  display: flex; align-items: center;
  padding: 0 20px 0 16px;
  background: var(--bg2); border-bottom: 1px solid var(--b2);
  transition: background .3s, border-color .3s, box-shadow .3s;
}
.nb.scrolled { box-shadow: 0 4px 32px rgba(0,0,0,0.35); }
[data-theme="light"] .nb { background: rgba(255,255,255,0.95); backdrop-filter: blur(12px); }

/* left cluster — min-width:0 lets it shrink instead of squeezing the logo to nothing */
.nb-left { display: flex; align-items: center; gap: 20px; flex: 1; min-width: 0; }

/* hamburger */
.nb-menu-btn {
  width: 38px; height: 38px; border-radius: 9px;
  background: transparent; border: 1px solid transparent;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  cursor: pointer; transition: all .2s; flex-shrink: 0; margin-right: 12px;
}
.nb-menu-btn:hover { background: rgba(217,70,239,0.08); border-color: var(--b); }
.nb-menu-btn.open { background: rgba(217,70,239,0.1); border-color: var(--b); }
.nb-bar { width: 18px; height: 2px; border-radius: 2px; background: var(--t); transition: all .3s cubic-bezier(.4,0,.2,1); }
.nb-menu-btn.open .nb-bar:nth-child(1) { transform: translateY(7px) rotate(45deg); }
.nb-menu-btn.open .nb-bar:nth-child(2) { opacity: 0; transform: scaleX(0); }
.nb-menu-btn.open .nb-bar:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

/* brand (logo + wordmark) — never allowed to shrink */
.nb-brand { display: flex; align-items: center; flex-shrink: 0; cursor: pointer; }
.pnb-logo-name {
  font-family: 'Bebas Neue', sans-serif;
  font-size: 15px;
  letter-spacing: 3px;
  color: var(--f);
  line-height: 1;
  white-space: nowrap;
  transition: color 0.2s;
  margin-bottom: 0px;
  margin-right: 5px;
  margin-top: 10px;
}
.pnb-logo {
  margin-top: 15px;
  margin-right: 2px;
  flex-shrink: 0;
}

/* center nav */
.nb-center {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 2px;
}
.nb-link {
  position: relative; padding: 7px 13px; border-radius: 7px;
  font-size: 13px; font-weight: 500; color: var(--m);
  background: none; border: none; cursor: pointer;
  transition: color .2s, background .2s; white-space: nowrap;
}
.nb-link:hover { color: var(--t); background: var(--card); }
.nb-link.active { color: var(--f); }
.nb-link.active::after {
  content: ''; position: absolute; bottom: 3px; left: 50%;
  transform: translateX(-50%); width: 18px; height: 2px;
  border-radius: 2px; background: var(--f);
}

/* right cluster */
.nb-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; position: relative; z-index: 100; }

/* ── THEME TOGGLE ── */
.theme-toggle {
  position: relative; width: 54px; height: 28px;
  background: var(--bg3); border: 1px solid var(--b2);
  border-radius: 100px; cursor: pointer; transition: all .3s;
  flex-shrink: 0; overflow: hidden;
}
.theme-toggle:hover { border-color: var(--b); }
.tt-track {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 5px;
}
.tt-sun { font-size: 12px; transition: opacity .3s; }
.tt-moon { font-size: 12px; transition: opacity .3s; }
.tt-thumb {
  position: absolute; top: 3px; width: 22px; height: 22px;
  background: linear-gradient(135deg, var(--f), var(--fd));
  border-radius: 50%; transition: left .3s cubic-bezier(.4,0,.2,1);
  box-shadow: 0 2px 8px rgba(217,70,239,.4);
}
[data-theme="light"] .tt-thumb { left: 29px; }
[data-theme="dark"]  .tt-thumb { left: 3px;  }

/* ── PROFILE ── */
.nb-profile-wrap { position: relative; }
.nb-avatar {
  width: 36px; height: 36px; border-radius: 50%;
  background: linear-gradient(135deg, var(--f), var(--fd));
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; color: #fff; cursor: pointer;
  border: 2px solid transparent; transition: all .2s; flex-shrink: 0;
}
.nb-avatar:hover { border-color: var(--f); box-shadow: 0 0 0 3px rgba(217,70,239,.2); }
.nb-avatar.guest {
  background: var(--bg3); color: var(--m);
  border: 1.5px solid var(--b2); font-size: 16px;
}

/* ── EXAM CHIP (tap/click to change exam) ── */
.nb-exam-chip {
  display: flex; align-items: center; gap: 12px; min-width: 0;
  padding: 8px 12px; border: 1px solid var(--b2); border-radius: 10px;
  transition: all .2s; cursor: pointer;
}
.nb-exam-chip:hover { border-color: var(--b); background: rgba(217,70,239,0.05); }
.nb-exam-chip-icon { font-size: 1.2rem; flex-shrink: 0; }
.nb-exam-chip-text { min-width: 0; }
.nb-exam-chip-label { font-size: 12px; color: var(--m); font-weight: 500; white-space: nowrap; }
.nb-exam-chip-name { font-size: 14px; font-weight: 600; color: var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nb-exam-chip-swap { display: none; color: var(--f); font-size: 13px; font-weight: 700; flex-shrink: 0; }
.nb-exam-btn { font-size: 12px; flex-shrink: 0; }

.nb-profile-dropdown {
  position: fixed; top: var(--nb-h); right: 16px;
  width: 240px; background: var(--bg2);
  border: 1px solid var(--b); border-radius: 14px; padding: 8px;
  box-shadow: var(--shadow);
  opacity: 0; pointer-events: none; transform: translateY(-8px);
  transition: opacity .2s, transform .2s; z-index: 200; min-height: 60px;
  visibility: hidden;
}
.nb-profile-dropdown.open { opacity: 1; pointer-events: all; transform: translateY(0); visibility: visible; }

.pd-header {
  padding: 10px 12px 12px; border-bottom: 1px solid var(--b2); margin-bottom: 6px;
}
.pd-name { font-size: 14px; font-weight: 700; color: var(--t); }
.pd-mobile { font-size: 11px; color: var(--m); margin-top: 2px; }
.pd-plan {
  display: inline-block; margin-top: 7px;
  font-size: 9px; font-weight: 700; padding: 2px 8px; border-radius: 100px;
  letter-spacing: .5px; text-transform: uppercase;
}
.pd-plan.free   { background: rgba(255,255,255,.06); color: var(--m); border: 1px solid var(--b2); }
.pd-plan.active { background: rgba(217,70,239,.12); color: var(--f); border: 1px solid var(--b); }
.pd-plan.expired{ background: rgba(239,68,68,.1); color: #ef4444; border: 1px solid rgba(239,68,68,.25); }

.pd-item {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 12px; border-radius: 9px; cursor: pointer;
  font-size: 13px; color: var(--m); transition: all .15s;
}
.pd-item:hover { background: var(--card); color: var(--t); }
.pd-item.danger:hover { background: rgba(239,68,68,.08); color: #ef4444; }
.pd-item .pi { font-size: 15px; width: 20px; text-align: center; }

.pd-divider { height: 1px; background: var(--b2); margin: 4px 0; }

/* guest profile dropdown */
.pd-guest { padding: 8px 4px; text-align: center; }
.pd-guest p { font-size: 13px; color: var(--m); margin-bottom: 14px; line-height: 1.6; }
.btn-pd-login {
  width: 100%; padding: 9px; border-radius: 8px; cursor: pointer;
  font-size: 13px; font-weight: 600; margin-bottom: 8px;
  background: transparent; border: 1px solid var(--b2); color: var(--t);
  transition: all .2s;
}
.btn-pd-login:hover { border-color: var(--f); color: var(--f); }
.btn-pd-reg {
  width: 100%; padding: 9px; border-radius: 8px; cursor: pointer;
  font-size: 13px; font-weight: 700; border: none; color: #fff;
  background: linear-gradient(135deg, var(--f), var(--fd));
  transition: opacity .2s;
}
.btn-pd-reg:hover { opacity: .9; }

/* ═══════════════════════════════════════════
   LEFT SIDEBAR OVERLAY
═══════════════════════════════════════════ */
.sb-overlay {
  position: fixed; top: var(--nb-h); left: 0; right: 0; bottom: 0; z-index: 950;
  background: var(--overlay); backdrop-filter: blur(3px);
  opacity: 0; pointer-events: none; transition: opacity .3s;
}
.sb-overlay.open { opacity: 1; pointer-events: all; }

/* ── LEFT SIDEBAR ── */
.lsb {
  position: fixed; top: var(--nb-h); left: 0; bottom: 0; z-index: 960;
  width: 300px; background: var(--bg2);
  border-right: 1px solid var(--b);
  display: flex; flex-direction: column;
  transform: translateX(-100%);
  transition: transform .35s cubic-bezier(.4,0,.2,1);
  box-shadow: var(--shadow);
  will-change: transform;
}
.lsb.open { transform: translateX(0); }

.lsb-scroll {
  flex: 1; overflow-y: auto; overflow-x: hidden;
  padding: 0 0 20px;
}
.lsb-scroll::-webkit-scrollbar { width: 3px; }

/* ── SECTION BLOCK ── */
.lsb-section { padding: 16px 14px 4px; }
.lsb-section-title {
  font-size: 9px; font-weight: 700; letter-spacing: 2px;
  text-transform: uppercase; color: var(--m2); margin-bottom: 4px;
  padding: 0 2px;
}
.lsb-item {
  display: flex; align-items: center; gap: 11px;
  padding: 10px 10px; border-radius: 10px; cursor: pointer;
  transition: all .15s; color: var(--m); font-size: 13px; font-weight: 500;
  border: 1px solid transparent;
}
.lsb-item:hover    { background: var(--card); color: var(--t); }
.lsb-item.active   { background: rgba(217,70,239,.1); color: var(--f); border-color: rgba(217,70,239,.2); }
.lsb-item-icon     { font-size: 15px; width: 22px; text-align: center; flex-shrink: 0; }
.lsb-item-badge {
  margin-left: auto; font-size: 9px; font-weight: 700;
  padding: 2px 7px; border-radius: 100px;
  background: rgba(217,70,239,.12); color: var(--f); border: 1px solid rgba(217,70,239,.2);
}
.lsb-item-badge.green {
  background: rgba(34,197,94,.1); color: #22c55e; border-color: rgba(34,197,94,.2);
}

.lsb-divider { height: 1px; background: var(--b2); margin: 10px 14px; }

/* ── DAILY GOAL TOOL ── */
.lsb-goal-card {
  margin: 4px 0; padding: 12px 10px;
  border-radius: 10px; cursor: pointer;
  background: var(--card); border: 1px solid var(--b2);
  transition: all .2s;
}
.lsb-goal-card:hover { border-color: var(--b); background: rgba(217,70,239,.05); }
.lsb-goal-header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.lsb-goal-icon { font-size: 15px; width: 22px; text-align: center; flex-shrink: 0; }
.lsb-goal-title { font-size: 13px; font-weight: 600; color: var(--t); }
.lsb-goal-sub   { font-size: 10px; color: var(--m); margin-top: 1px; }
.goal-track { height: 5px; background: var(--bg3); border-radius: 100px; overflow: hidden; }
.goal-fill  { height: 100%; background: linear-gradient(90deg, var(--f), var(--fl)); border-radius: 100px; transition: width .5s; }
.goal-meta  { display: flex; justify-content: space-between; margin-top: 6px; font-size: 10px; color: var(--m); }
.goal-btns  { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.goal-btn {
  flex: 1 1 auto; min-width: 34px; padding: 5px 0; border-radius: 7px; cursor: pointer;
  font-size: 11px; font-weight: 600; text-align: center;
  border: 1px solid var(--b2); background: transparent; color: var(--m);
  transition: all .2s;
}
.goal-btn:hover         { border-color: var(--b); color: var(--f); }
.goal-btn.selected-goal { background: rgba(217,70,239,.1); border-color: var(--b); color: var(--f); }

/* ─── EXAM OVERLAY ─── */
.exam-overlay {
  position: fixed; inset: 0; z-index: 1000;
  background: #0e0e12;
  transform: translateX(100%);
  transition: transform 0.38s cubic-bezier(0.4,0,0.2,1), visibility 0s linear 0.38s;
  overflow-y: auto; overflow-x: hidden;
  visibility: hidden;
}
.exam-overlay.open { transform: translateX(0); visibility: visible; transition: transform 0.38s cubic-bezier(0.4,0,0.2,1), visibility 0s; }
.exam-overlay-back {
  position: fixed; top: 16px; left: 16px; z-index: 1001;
  display: flex; align-items: center; gap: 8px;
  padding: 9px 18px; border-radius: 9px;
  background: rgba(14,14,18,0.92); backdrop-filter: blur(12px);
  border: 1px solid rgba(233,30,140,0.25);
  color: #f0f0f0; font-size: 13px; font-weight: 600;
  cursor: pointer; transition: all 0.2s; font-family:'DM Sans',sans-serif;
}
.exam-overlay-back:hover {
  background: rgba(233,30,140,0.12);
  border-color: rgba(233,30,140,0.5); color: #ff3aaa;
}

.exam-overlay-content { padding: 60px 20px 20px; max-width: 900px; margin: 0 auto; }
.exam-overlay-title { color: #f0f0f0; margin-bottom: 30px; font-size: 1.8rem; font-weight: 700; }
.exam-group { margin-bottom: 40px; }
.exam-group-title {
  color: #888; font-size: 0.85rem; font-weight: 700;
  letter-spacing: 2px; text-transform: uppercase; margin-bottom: 16px;
}
.exam-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
.exam-card {
  padding: 16px; border-radius: 12px;
  background: #1c1c1c; border: 1.5px solid rgba(255,255,255,0.07);
  cursor: pointer; transition: all 0.2s;
  display: flex; align-items: center; gap: 12px;
}
.exam-card:hover { border-color: var(--b); background: rgba(217,70,239,0.08); }
.exam-card.selected { background: rgba(217,70,239,0.15); border-color: var(--f); }
.exam-card-icon { font-size: 1.8rem; width: 40px; text-align: center; flex-shrink: 0; }
.exam-card-info { flex: 1; min-width: 0; }
.exam-card-name {
  font-size: 0.95rem; font-weight: 600; color: #f0f0f0; margin-bottom: 4px;
  overflow-wrap: break-word;
}
.exam-card-sub { font-size: 0.8rem; color: #888; margin-top: 2px; overflow-wrap: break-word; }
.exam-card-check { font-size: 1.2rem; flex-shrink: 0; color: #f0f0f0; }

/* ═══════════════════════════════════════════
   RESPONSIVE
   Before: only the center nav was hidden and everything else stayed full
   size, so the 60px logo (a flex item that was allowed to shrink) got
   squeezed to nothing. Now the brand can't shrink, the left side can,
   the separate "Change" button is replaced by tapping the exam chip, and
   the logo is rendered smaller (see JSX) instead of CSS-scaled.
═══════════════════════════════════════════ */
@media (max-width: 700px) {
  :root { --nb-h: 56px; }
  .nb-center { display: none; }
  .nb { padding: 0 8px; }
  .nb-left { gap: 6px; }
  .nb-menu-btn { width: 36px; height: 36px; margin-right: 2px; }
  .nb-exam-btn { display: none; }                 /* chip itself is the button now */
  .nb-exam-chip { padding: 5px 9px; gap: 6px; }
  .nb-exam-chip-label { display: none; }
  .nb-exam-chip-name { font-size: 12.5px; max-width: calc(100vw - 250px); }
  .nb-exam-chip-swap { display: inline; }
  .pnb-logo, .pnb-logo-name { margin: 0 !important; }
  .pnb-logo-name { font-size: 13px; letter-spacing: 2px; }
  .nb-right { gap: 6px; }
  .theme-toggle { width: 46px; height: 26px; }
  .tt-thumb { width: 20px; height: 20px; }
  [data-theme="light"] .tt-thumb { left: 23px; }
  .nb-avatar { width: 32px; height: 32px; font-size: 12px; }
  .lsb { width: min(300px, 90vw); }
  /* cheaper rendering on phones */
  [data-theme="light"] .nb { backdrop-filter: none; }
  .sb-overlay { backdrop-filter: none; }
}
@media (max-width: 480px) {
  .pnb-logo-name { display: none; }              /* icon-only brand on narrow phones */
  .nb-exam-chip-name { max-width: calc(100vw - 232px); }
  .nb-profile-dropdown { right: 8px; width: min(240px, calc(100vw - 16px)); }
  .exam-overlay-back { padding: 7px 14px; font-size: 12px; top: 12px; left: 12px; }
  .exam-overlay-content { padding: 52px 14px 20px; }
  .exam-overlay-title { font-size: 1.4rem; margin-bottom: 22px; }
  .exam-group { margin-bottom: 28px; }
  .exam-group-title { font-size: 0.75rem; letter-spacing: 1.5px; margin-bottom: 12px; }
  .exam-grid { grid-template-columns: 1fr; gap: 10px; }
  .exam-card { padding: 13px; gap: 10px; }
  .exam-card-icon { font-size: 1.5rem; width: 34px; }
  .exam-card-name { font-size: 0.9rem; }
  .exam-card-sub { font-size: 0.75rem; }
}
@media (max-width: 340px) {
  .nb-exam-chip-text { display: none; }          /* icon-only chip on the tiniest phones */
}
@media (prefers-reduced-motion: reduce) {
  * { transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
`;

// ─── helpers ──────────────────────────────────────────────────────────────────

// Load the site fonts ONCE with parallel <link> tags instead of an @import
// inside injected CSS (an @import is only discovered after the CSS is parsed,
// so fonts were loading late and re-requested every time the CSS was re-injected).
if (typeof document !== "undefined" && !document.getElementById("sm-fonts")) {
  const pre1 = document.createElement("link");
  pre1.rel = "preconnect"; pre1.href = "https://fonts.googleapis.com";
  const pre2 = document.createElement("link");
  pre2.rel = "preconnect"; pre2.href = "https://fonts.gstatic.com"; pre2.crossOrigin = "";
  const fonts = document.createElement("link");
  fonts.id = "sm-fonts"; fonts.rel = "stylesheet";
  fonts.href = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600;700&family=Outfit:wght@300;400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap";
  document.head.append(pre1, pre2, fonts);
}

// Inject a <style> synchronously BEFORE first paint (useLayoutEffect) so there's
// no flash of unstyled content, and remove it again on unmount.
function useInjectCSS(id, css) {
  useLayoutEffect(() => {
    if (document.getElementById(id)) return undefined;
    const el = document.createElement("style");
    el.id = id;
    el.textContent = css;
    document.head.appendChild(el);
    return () => el.remove();
  }, [id, css]);
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener ? mq.addEventListener("change", onChange) : mq.addListener(onChange);
    return () => {
      mq.removeEventListener ? mq.removeEventListener("change", onChange) : mq.removeListener(onChange);
    };
  }, [query]);
  return matches;
}

// ─── EXAM DATA ────────────────────────────────────────────────────────────────
const ALL_EXAMS = {
  SSC: [
    { id:"cgl",  icon:"📋", bg:"rgba(217,70,239,.15)", name:"SSC CGL",  sub:"Tier I · II · III · DEO" },
    { id:"cpo",  icon:"🛡️", bg:"rgba(99,102,241,.15)", name:"SSC CPO",  sub:"Paper I · II · PET/PST" },
    { id:"mts",  icon:"📝", bg:"rgba(245,158,11,.15)", name:"SSC MTS",  sub:"Paper I · II · Havaldar" },
    { id:"chsl", icon:"📄", bg:"rgba(34,197,94,.15)",  name:"SSC CHSL", sub:"Tier I · II · Typing" },
    { id:"gd",   icon:"⭐", bg:"rgba(239,68,68,.15)",  name:"SSC GD",   sub:"CBT · PET/PST · Medical" },
  ],
  Railway: [
    { id:"ntpc",   icon:"🚂", bg:"rgba(217,70,239,.15)", name:"NTPC",      sub:"CBT 1 · CBT 2 · CBAT" },
    { id:"groupd", icon:"📦", bg:"rgba(34,197,94,.15)",  name:"Group D",   sub:"CBT · PET · Document" },
  ],
};

// find exam by id
const findExam = (id) => {
  for (const grp of Object.values(ALL_EXAMS)) {
    const e = grp.find(x => x.id === id);
    if (e) return e;
  }
  return ALL_EXAMS.SSC[0];
};

// ─── NAVBAR ───────────────────────────────────────────────────────────────────
/**
 * Props:
 *  user         — null | { name, mobile, plan:"free"|"active", expiryDate }
 *  activePage   — string
 *  onNavigate   — fn(page)
 *  onLogin / onRegister / onLogout — fn()
 *
 * (goalTarget / goalDone / onGoalChange were never used here — the navbar reads
 *  them from GoalContext — so they've been dropped from the props.)
 */
function DashboardNavbar({
  user          = null,
  activePage    = "overview",
  onNavigate,
  onLogin,
  onRegister,
  onLogout,
}) {
  const { selectedExam, changeExam: updateExam } = useExam();
  const { t } = useLanguage();
  const { goalTarget, goalDone, updateGoalTarget } = useGoal();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const isMobile = useMediaQuery("(max-width: 700px)");
  const canHover = useMediaQuery("(hover: hover)");

  const [menuOpen,        setMenuOpen]        = useState(false);
  const [sidebarMounted,  setSidebarMounted]  = useState(false); // build the (large) sidebar only once it's first opened
  const [profileOpen,     setProfileOpen]     = useState(false);
  const [showExamOverlay, setShowExamOverlay] = useState(false);
  const [scrolled,        setScrolled]        = useState(false);
  const [customGoal,      setCustomGoal]      = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [userRank,        setUserRank]        = useState(() =>
    xpCache.userId === user?.id && xpCache.xp != null ? getRankFromXP(xpCache.xp) : RANKS[0]
  );

  const profileRef = useRef(null);
  const profileCloseTimer = useRef(null);

  useInjectCSS("nb-styles", CSS);

  // ── profile dropdown: hover on desktop, tap on touch devices ──
  const openProfile = () => {
    if (!canHover) return;
    if (profileCloseTimer.current) clearTimeout(profileCloseTimer.current);
    setProfileOpen(true);
  };
  const closeProfileDelayed = () => {
    if (!canHover) return;
    profileCloseTimer.current = setTimeout(() => setProfileOpen(false), 200);
  };
  const toggleProfile = () => setProfileOpen(v => !v);

  // tap/click outside closes it (needed on phones where there's no mouse-leave)
  useEffect(() => {
    if (!profileOpen) return undefined;
    const onDown = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [profileOpen]);

  useEffect(() => () => clearTimeout(profileCloseTimer.current), []);

  // ── rank badge: fetch XP once per user, then reuse the cached value ──
  useEffect(() => {
    if (!user?.id) return undefined;
    if (xpCache.userId === user.id && xpCache.xp != null) {
      setUserRank(getRankFromXP(xpCache.xp));
      return undefined;
    }
    const token = localStorage.getItem("speedmock_auth_token");
    if (!token) return undefined;
    const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const ctrl = new AbortController();
    fetch(`${API}/progress/xp`, { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.xp != null) {
          xpCache = { userId: user.id, xp: data.xp };
          setUserRank(getRankFromXP(data.xp));
        }
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [user?.id]);

  // ── scroll shadow (only touches state when the value actually flips) ──
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  // ── body scroll lock when sidebar open ──
  useEffect(() => {
    if (!menuOpen) return undefined;
    const scrollY = window.scrollY;
    const s = document.body.style;
    s.position = "fixed"; s.top = `-${scrollY}px`; s.left = "0"; s.right = "0"; s.overflow = "hidden";
    return () => {
      s.position = ""; s.top = ""; s.left = ""; s.right = ""; s.overflow = "";
      window.scrollTo(0, scrollY);
    };
  }, [menuOpen]);

  const toggleMenu = useCallback(() => {
    setSidebarMounted(true);
    setMenuOpen(v => !v);
  }, []);

  const go = useCallback((page) => {
    onNavigate?.(page);
    setMenuOpen(false);
  }, [onNavigate]);

  // navigate to a route and close whatever is open
  const nav = useCallback((path) => {
    navigate(path);
    setMenuOpen(false);
    setProfileOpen(false);
  }, [navigate]);

  const changeExam = useCallback((id) => {
    // Typing modules navigate away — they must NOT overwrite selectedExam,
    // since dashboard/syllabus/pattern/analytics all key off it
    if (id === "typing-eng")   { navigate("/englishhome");   setShowExamOverlay(false); return; }
    if (id === "typing-hin")   { navigate("/hindihome");     setShowExamOverlay(false); return; }
    if (id === "typing-speed") { navigate("/typing/speed"); setShowExamOverlay(false); return; }

    // Only SSC/Railway exams update the global selectedExam
    updateExam(id);
    setShowExamOverlay(false);
  }, [updateExam, navigate]);

  const exam   = findExam(selectedExam);
  const pct    = goalTarget > 0 ? Math.min(100, Math.round((goalDone / goalTarget) * 100)) : 0;
  const initials = user?.name
    ? user.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase()
    : "";

  return ( <>

      {/* ── TOPBAR ── */}
      <header className={`nb${scrolled ? " scrolled" : ""}`}>

        {/* LEFT — menu button + current exam (tap the chip to change exam) */}
        <div className="nb-left">
          <button
            className={`nb-menu-btn${menuOpen ? " open" : ""}`}
            onClick={toggleMenu}
            aria-label="Toggle sidebar"
          >
            <span className="nb-bar" />
            <span className="nb-bar" />
            <span className="nb-bar" />
          </button>

          <div
            className="nb-exam-chip"
            onClick={() => setShowExamOverlay(true)}
            role="button"
            aria-label={`${t('currentExam')}: ${exam.name}. ${t('change')}`}
          >
            <div className="nb-exam-chip-icon">{exam.icon}</div>
            <div className="nb-exam-chip-text">
              <div className="nb-exam-chip-label">{t('currentExam')}</div>
              <div className="nb-exam-chip-name">{exam.name}</div>
            </div>
            <span className="nb-exam-chip-swap">⇄</span>
          </div>

          <button
            className="nb-link nb-exam-btn"
            onClick={() => setShowExamOverlay(true)}
          >
            ⇄ {t('change')}
          </button>
        </div>

        {/* BRAND — logo + wordmark (flex-shrink:0, so it can never collapse) */}
        <div className="nb-brand" onClick={() => go("home")} role="button" aria-label="Speedmock home">
          <div className="pnb-logo">
            {/* smaller + no glow/animation on phones: sharper fit, cheaper to paint */}
            <LogoComponent size={isMobile ? 34 : 60} glow={!isMobile} animate={!isMobile} />
          </div>
          <span className="pnb-logo-name">Speedmock</span>
        </div>

        <div className="nb-right">
          {/* Theme toggle */}
          <div
            className="theme-toggle"
            onClick={toggleTheme}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            role="switch"
            aria-checked={theme === "light"}
          >
            <div className="tt-track">
              <span className="tt-sun" style={{ opacity: theme === "light" ? 1 : 0.35 }}>☀️</span>
              <span className="tt-moon" style={{ opacity: theme === "dark" ? 1 : 0.35 }}>🌙</span>
            </div>
            <div className="tt-thumb" />
          </div>

          {/* Profile */}
          <div
            className="nb-profile-wrap"
            ref={profileRef}
            onMouseEnter={openProfile}
            onMouseLeave={closeProfileDelayed}
          >
            <div
              className={`nb-avatar${!user ? " guest" : ""}`}
              title={user ? user.name : "Sign in"}
              onClick={toggleProfile}
              role="button"
            >
              {user ? initials : "👤"}
            </div>

            <div className={`nb-profile-dropdown${profileOpen ? " open" : ""}`}>
              {user ? (
                <>
                  <div className="pd-header">
                    <div className="pd-name">{user.name}</div>
                    <div className="pd-mobile">
                      +91 {(user.mobile || "").replace(/(\d{2})\d{6}(\d{2})/, "$1XXXXXX$2")}
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:5, flexWrap:"wrap" }}>
                      <span className={`pd-plan ${user.plan || "free"}`}>
                        {user.plan === "active" ? "✓ " + t('activePlan') : t('freeTrialTests')}
                      </span>
                      <span style={{
                        fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:100,
                        background:"linear-gradient(90deg,rgba(233,30,140,.15),rgba(168,85,247,.1))",
                        border:"1px solid rgba(233,30,140,.25)", color:"#e91e8c",
                        letterSpacing:".5px",
                      }}>
                        {userRank.emoji} {userRank.name}
                      </span>
                    </div>
                  </div>
                  {[
                    ["📊", t('dashboard'),    () => go("overview")],
                    ["🎯", "Refer & Earn",    () => nav("/referral")],
                    ["💳", t('subscription'), () => nav("/subscription")],
                    ["⚙️", t('settings'),     () => nav("/setting")],
                  ].map(([ic, label, fn]) => (
                    <div key={label} className="pd-item" onClick={() => { setProfileOpen(false); fn(); }}>
                      <span className="pi">{ic}</span>{label}
                    </div>
                  ))}
                  <div className="pd-divider" />
                  <div className="pd-item danger" onClick={() => { setProfileOpen(false); onLogout?.(); }}>
                    <span className="pi">🚪</span>{t('signOut')}
                  </div>
                </>
              ) : (
                <div className="pd-guest">
                  <p>{t('signInDescription')}</p>
                  <button className="btn-pd-login" onClick={onLogin}>{t('signIn')}</button>
                  <button className="btn-pd-reg"   onClick={onRegister}>{t('registerFree')}</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── OVERLAY ── */}
      <div
        className={`sb-overlay${menuOpen ? " open" : ""}`}
        onClick={() => setMenuOpen(false)}
      />

      {/* ═══════════════════════════════════════
          LEFT SIDEBAR — content is only built the first time it's opened
      ═══════════════════════════════════════ */}
      <aside className={`lsb${menuOpen ? " open" : ""}`}>
        {sidebarMounted && (
        <div className="lsb-scroll">

          {/* ── STUDENT ACTIVITY ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">{t('studentActivity')}</div>
            {[
              { icon:"📜", label: t('previousYearPapers'), page:"pyqpapers", badge:"20K+ Qs" },
              { icon:"📊", label: t('myTestHistory'),      page:"history",   badge:null, onClick: () => nav("/testhistory") },
              { icon:"🔖", label: t('bookmarkedQuestions'), page:"bookmarks", badge:"0", badgeColor:"green" },
              { icon:"📚", label: t('practiceQuestionBank'), page:"practice", badge:"0", badgeColor:"green" },
            ].map(({ icon, label, page, badge, badgeColor, onClick }) => (
              <div
                key={page}
                className={`lsb-item${activePage === page ? " active" : ""}`}
                onClick={onClick || (() => go(page))}
              >
                <span className="lsb-item-icon">{icon}</span>
                <span style={{ flex: 1 }}>{label}</span>
                {badge && (
                  <span className={`lsb-item-badge${badgeColor ? ` ${badgeColor}` : ""}`}>
                    {badge}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="lsb-divider" />

          {/* ── TYPING PRACTICE ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">{t('typingPractice') || "Typing Practice"}</div>
            {[
              { icon:"⌨️", label: t('englishTyping') || "English Typing", path: "/englishhome" },
              { icon:"🖋️", label: t('hindiTyping') || "Hindi Typing",     path: "/hindihome" },
            ].map(({ icon, label, path }) => (
              <div key={label} className="lsb-item" onClick={() => nav(path)}>
                <span className="lsb-item-icon">{icon}</span>
                {label}
              </div>
            ))}
          </div>

          <div className="lsb-divider" />

          {/* ── ANALYTICS ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">{t('analytics')}</div>
            {[
              { icon:"🏠", label: t('dashboard'),          page:"overview"  },
              { icon:"📊", label: t('analyticsDashboard'), page:"analytics", path:"/analytics" },
              { icon:"🏅", label: "Progress & Ranks",      page:"progress",  path:"/progress", badge:"XP" },
            ].map(({ icon, label, page, path, badge }) => (
              <div
                key={page}
                className={`lsb-item${activePage === page ? " active" : ""}`}
                onClick={path ? () => nav(path) : () => go(page)}
              >
                <span className="lsb-item-icon">{icon}</span>
                <span style={{ flex: 1 }}>{label}</span>
                {badge && (
                  <span className="lsb-item-badge" style={{
                    background: "linear-gradient(90deg,#e91e8c,#a855f7)",
                    color: "#fff", border: "none", fontSize: 9,
                  }}>{badge}</span>
                )}
              </div>
            ))}
          </div>

          <div className="lsb-divider" />

          {/* ── REFERRAL ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">Refer & Earn</div>
            <div
              className={`lsb-item${activePage === "referral" ? " active" : ""}`}
              onClick={() => nav("/referral")}
              style={{ background: activePage === "referral" ? undefined : "linear-gradient(90deg,rgba(233,30,140,.07),transparent)" }}
            >
              <span className="lsb-item-icon">🎯</span>
              <span style={{ flex: 1 }}>Invite Friends</span>
              <span className="lsb-item-badge" style={{
                background: "linear-gradient(90deg,#e91e8c,#a855f7)",
                color: "#fff", border: "none", fontSize: 9, letterSpacing: "0.5px",
              }}>
                FREE MONTH
              </span>
            </div>
          </div>

          <div className="lsb-divider" />
          <div className="lsb-section">
            <div className="lsb-section-title">{t('company')}</div>
            {[
              { icon:"ℹ️", label: t('aboutUs'),        page:"about",   path:"/about"   },
              { icon:"🔒", label: t('privacyPolicy'),  page:"privacy", path:"/privacy" },
              { icon:"💸", label: t('refundPolicy'),   page:"refund",  path:"/refund"  },
              { icon:"📋", label: t('termsOfService'), page:"terms",   path:"/legal"   },
            ].map(({ icon, label, page, path }) => (
              <div
                key={page}
                className={`lsb-item${activePage === page ? " active" : ""}`}
                onClick={() => nav(path)}
              >
                <span className="lsb-item-icon">{icon}</span>
                {label}
              </div>
            ))}
          </div>

          <div className="lsb-divider" />

          {/* ── SYSTEM SETTINGS ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">{t('systemSettings')}</div>
            <div
              className={`lsb-item${activePage === "settings" ? " active" : ""}`}
              onClick={() => nav("/setting")}
            >
              <span className="lsb-item-icon">⚙️</span>
              {t('accountSettings')}
            </div>
          </div>

          <div className="lsb-divider" />

          {/* ── TOOLS — DAILY GOAL ── */}
          <div className="lsb-section">
            <div className="lsb-section-title">{t('tools')}</div>
            <div className="lsb-goal-card" onClick={() => go("goal")}>
              <div className="lsb-goal-header">
                <span className="lsb-goal-icon">🎯</span>
                <div>
                  <div className="lsb-goal-title">{t('dailyGoal')}</div>
                  <div className="lsb-goal-sub">
                    {goalDone} {t('questionsCompleted')} of {goalTarget}
                  </div>
                </div>
              </div>
              <div className="goal-track">
                <div className="goal-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="goal-meta">
                <span>{pct}{t('percentComplete')}</span>
                <span>{goalTarget - goalDone > 0 ? `${goalTarget - goalDone} ${t('questionsLeft')}` : "✓ " + t('done')}</span>
              </div>
              <div className="goal-btns" onClick={e => e.stopPropagation()}>
                {GOAL_PRESETS.map(n => (
                  <button
                    key={n}
                    className={`goal-btn${goalTarget === n ? " selected-goal" : ""}`}
                    onClick={() => { updateGoalTarget(n); setShowCustomInput(false); }}
                  >
                    {n}
                  </button>
                ))}
                <button
                  className={`goal-btn${showCustomInput ? " selected-goal" : ""}`}
                  onClick={() => setShowCustomInput(v => !v)}
                >
                  ✏️
                </button>
              </div>
              {showCustomInput && (
                <div
                  style={{ display:"flex", gap:6, marginTop:8, padding:"0 2px" }}
                  onClick={e => e.stopPropagation()}
                >
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={customGoal}
                    onChange={e => setCustomGoal(e.target.value)}
                    placeholder="Enter number…"
                    style={{
                      flex:1, minWidth:0, padding:"6px 10px", borderRadius:8, border:"1px solid var(--b)",
                      background:"var(--bg3)", color:"var(--t)", fontSize:13,
                    }}
                  />
                  <button
                    className="goal-btn selected-goal"
                    style={{ padding:"6px 12px", flex:"0 0 auto" }}
                    onClick={() => {
                      const val = parseInt(customGoal, 10);
                      if (val > 0) { updateGoalTarget(val); setShowCustomInput(false); setCustomGoal(""); }
                    }}
                  >
                    Set
                  </button>
                </div>
              )}
            </div>
          </div>

        </div>
        )}
      </aside>

      {/* ══ EXAM CATEGORY OVERLAY ══ */}
      <div className={`exam-overlay${showExamOverlay ? " open" : ""}`}>
        <button
          className="exam-overlay-back"
          onClick={() => setShowExamOverlay(false)}
        >
          ← {t('backToDashboard')}
        </button>

        {showExamOverlay && (
          <div className="exam-overlay-content">
            <h2 className="exam-overlay-title">
              {t('selectExam')}
            </h2>

            {Object.entries(ALL_EXAMS).map(([group, exams]) => (
              <div key={group} className="exam-group">
                <h3 className="exam-group-title">{group}</h3>
                <div className="exam-grid">
                  {exams.map((ex) => (
                    <div
                      key={ex.id}
                      className={`exam-card${selectedExam === ex.id ? " selected" : ""}`}
                      onClick={() => changeExam(ex.id)}
                    >
                      <div className="exam-card-icon">{ex.icon}</div>
                      <div className="exam-card-info">
                        <div className="exam-card-name">{ex.name}</div>
                        <div className="exam-card-sub">{ex.sub}</div>
                      </div>
                      {selectedExam === ex.id && <div className="exam-card-check">✓</div>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// memo: the navbar no longer re-renders when the page around it re-renders
// (e.g. every banner/analytics update) as long as its props are unchanged.
export default memo(DashboardNavbar);
