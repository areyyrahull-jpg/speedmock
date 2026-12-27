// adminTier.jsx — shared tier helpers for all admin screens
//
// Storage (backend + DB) is ALWAYS "TIER_1" | "TIER_2" (empty/null = applies to both).
// Display depends on the exam:
//   SSC CGL / CHSL  ->  Tier 1 / Tier 2
//   RRB NTPC        ->  Undergraduate (= TIER_1) / Graduate (= TIER_2)

const LABELS = {
  ssc:  { TIER_1: "Tier 1",        TIER_2: "Tier 2",   none: "No specific tier" },
  ntpc: { TIER_1: "Undergraduate", TIER_2: "Graduate", none: "Both levels" },
};
const labelsFor = (kind) => LABELS[kind] || LABELS.ssc;

/** "TIER_1" | "Tier-1" | 1 | "Undergraduate" -> "TIER_1";  "TIER_2" | 2 | "Graduate" -> "TIER_2";  else "" */
export function normalizeTier(v) {
  if (v == null || v === "") return "";
  const t = String(v).trim();
  if (/^under/i.test(t)) return "TIER_1"; // check "under…" before "grad…" (undergraduate contains "grad")
  if (/^grad/i.test(t))  return "TIER_2";
  const m = t.match(/([12])$/);
  return m ? `TIER_${m[1]}` : "";
}

/** "ssc" (CGL / CHSL), "ntpc" (RRB NTPC) or "" (exam has no tiers). Matches by exam code or name. */
export function tierKind(exams, examId) {
  if (!examId) return "";
  const id = String(examId).toLowerCase();
  if (id === "ntpc") return "ntpc";
  if (id === "cgl" || id === "chsl") return "ssc";
  const e = (exams || []).find((x) => String(x.id) === String(examId));
  const hay = `${e?.exam_name || ""} ${e?.exam_code || ""} ${e?.code || ""}`.toLowerCase();
  if (/\bntpc\b/.test(hay)) return "ntpc";
  if (/\b(cgl|chsl)\b/.test(hay)) return "ssc";
  return "";
}

export const isTieredExam = (exams, examId) => !!tierKind(exams, examId);

export const tierLabel = (v, kind) => {
  const n = normalizeTier(v);
  return n ? labelsFor(kind)[n] : "";
};

export function TierSelect({ value, onChange, kind, suffix = "", hint, style }) {
  const L = labelsFor(kind);
  const label = (kind === "ntpc" ? "Level (RRB NTPC)" : "Tier (SSC CGL / CHSL)") + suffix;
  const note = kind === "ntpc" ? "Undergraduate = Tier 1, Graduate = Tier 2 in the database." : "";
  return (
    <div className="adm-field" style={style}>
      <label className="adm-label">{label}</label>
      <select
        className="adm-select"
        style={{ width: "100%" }}
        value={normalizeTier(value)}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{L.none}</option>
        <option value="TIER_1">{L.TIER_1}</option>
        <option value="TIER_2">{L.TIER_2}</option>
      </select>
      {(hint || note) && <div className="adm-hint">{[hint, note].filter(Boolean).join(" ")}</div>}
    </div>
  );
}

export function TierBadge({ tier, kind }) {
  const n = normalizeTier(tier);
  if (!n) return <span className="adm-badge grey">—</span>;
  return <span className={`adm-badge ${n === "TIER_1" ? "green" : "amber"}`}>{tierLabel(n, kind)}</span>;
}
