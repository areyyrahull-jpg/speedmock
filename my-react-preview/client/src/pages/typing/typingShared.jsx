import { usePqTheme } from "../../services/usePqTheme";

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
export function useThemeState(external) {
  const own = usePqTheme();
  return external || own;
}

export function Stars({ count = 0, max = 3, size = "1rem", pop = false }) {
  return (
    <span className="tp-stars" style={{ fontSize: size }} role="img" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`tp-star${i < count ? " on" : ""}${pop && i < count ? " pop" : ""}`}
          style={pop && i < count ? { animationDelay: `${i * 0.18}s` } : undefined}
        >
          ★
        </span>
      ))}
    </span>
  );
}

/* One palette for all typing pages. `data-lang="hi"` swaps pink for orange. */
export const THEME_CSS = `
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
