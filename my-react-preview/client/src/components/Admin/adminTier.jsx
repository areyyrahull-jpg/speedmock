// adminTier.jsx — shared tier helpers for all admin screens (SSC CGL / CHSL)
// Stored format is "TIER_1" | "TIER_2" (what the admin API already uses). Empty = no tier.

export const TIER_OPTIONS = [
  { id: "",       label: "No specific tier" },
  { id: "TIER_1", label: "Tier 1" },
  { id: "TIER_2", label: "Tier 2" },
];

const TIERED_CODES = new Set(["cgl", "chsl"]);

/** "TIER_1" | "Tier-1" | "tier 1" | 1 | "1"  ->  "TIER_1"; anything else -> "" */
export function normalizeTier(v) {
  if (v == null || v === "") return "";
  const m = String(v).trim().match(/([12])$/);
  return m ? `TIER_${m[1]}` : "";
}

export const tierLabel = (v) => {
  const n = normalizeTier(v);
  return n ? `Tier ${n.slice(-1)}` : "";
};

/** True when the selected exam is SSC CGL or SSC CHSL (matches by code or by exam name). */
export function isTieredExam(exams, examId) {
  if (!examId) return false;
  if (TIERED_CODES.has(String(examId).toLowerCase())) return true;
  const e = (exams || []).find((x) => String(x.id) === String(examId));
  const hay = `${e?.exam_name || ""} ${e?.exam_code || ""} ${e?.code || ""}`.toLowerCase();
  return /\b(cgl|chsl)\b/.test(hay);
}

export function TierSelect({ value, onChange, label = "Tier", hint, style }) {
  return (
    <div className="adm-field" style={style}>
      <label className="adm-label">{label}</label>
      <select
        className="adm-select"
        style={{ width: "100%" }}
        value={normalizeTier(value)}
        onChange={(e) => onChange(e.target.value)}
      >
        {TIER_OPTIONS.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
      {hint && <div className="adm-hint">{hint}</div>}
    </div>
  );
}

export function TierBadge({ tier }) {
  const n = normalizeTier(tier);
  if (!n) return <span className="adm-badge grey">—</span>;
  return <span className={`adm-badge ${n === "TIER_1" ? "green" : "amber"}`}>{tierLabel(n)}</span>;
}
