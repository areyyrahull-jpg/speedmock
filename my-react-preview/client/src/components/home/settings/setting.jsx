import { useState, useEffect, useCallback, useMemo, useId, memo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TOKEN_KEY = "speedmock_auth_token";
const DEVICE_KEY = "speedmock_device_id";

const TABS = [
  { id: "account",  label: "Account",  icon: "👤" },
  { id: "security", label: "Security", icon: "🔒" },
  { id: "devices",  label: "Devices",  icon: "📱" },
];

/* ─── helpers ─── */
async function api(path, { method = "GET", body, signal } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    signal,
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || "Something went wrong");
  return data;
}

function formatTime(ts) {
  if (!ts) return "Unknown";
  const diff = Math.floor((Date.now() - new Date(ts)) / 60000);
  if (diff < 1) return "Just now";
  if (diff < 60) return `${diff} min ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)} hrs ago`;
  return new Date(ts).toLocaleDateString("en-IN");
}

function strengthOf(p) {
  if (p.length < 6) return { label: "Weak", color: "#ef4444", width: "33%" };
  if (p.length < 10) return { label: "Medium", color: "#ffa726", width: "66%" };
  return { label: "Strong", color: "#22c55e", width: "100%" };
}

/* ─── small components ─── */
const SectionHeader = memo(function SectionHeader({ icon, title, desc }) {
  return (
    <div className="st-sec">
      <div className="st-sec-row">
        <div className="st-sec-icon">{icon}</div>
        <h2 className="st-sec-title">{title}</h2>
      </div>
      {desc && <p className="st-sec-desc">{desc}</p>}
    </div>
  );
});

const SettingInput = memo(function SettingInput({ label, suffix, ...props }) {
  const id = useId();
  return (
    <div className="st-field">
      <label htmlFor={id} className="st-label">{label}</label>
      <div className={`st-input-wrap${props.disabled ? " is-disabled" : ""}`}>
        <input id={id} className="st-input" {...props} />
        {suffix && <span className="st-suffix">{suffix}</span>}
      </div>
    </div>
  );
});

const Card = ({ children }) => <section className="st-card">{children}</section>;

const DeviceCard = memo(function DeviceCard({ d, onLogout }) {
  const active = d.lastActive === "Active now";
  return (
    <div className={`st-device${d.isCurrentDevice ? " current" : ""}`}>
      <div className="st-device-icon">{d.icon}</div>
      <div className="st-device-info">
        <div className="st-device-name">
          <span className="st-ellipsis">{d.name}</span>
          {d.isCurrentDevice && <span className="st-badge">This device</span>}
        </div>
        <div className="st-device-meta">📍 {d.location} · 🕐 {d.loginTime}</div>
        <div className="st-device-active" style={{ color: active ? "#22c55e" : undefined }}>
          {active ? "🟢" : "⚪"} {d.lastActive}
        </div>
      </div>
      {!d.isCurrentDevice && (
        <button className="st-btn st-btn-danger st-device-btn" onClick={() => onLogout(d)}>Log out</button>
      )}
    </div>
  );
});

/* ─── main ─── */
export default function Settings() {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();

  const [tab, setTab] = useState("account");

  // profile
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");

  // password
  const [pass, setPass] = useState({ current: "", next: "", confirm: "" });
  const [showPasses, setShowPasses] = useState(false);
  const [passError, setPassError] = useState("");
  const [passSaved, setPassSaved] = useState(false);
  const [passLoading, setPassLoading] = useState(false);

  // devices
  const [devices, setDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(null);

  const slots = user?.devicesAllowed || 0;
  const strength = useMemo(() => strengthOf(pass.next), [pass.next]);

  useEffect(() => {
    if (!authUser) return;
    setUser(authUser);
    setName(authUser.name || "");
    setEmail(authUser.email || "");
  }, [authUser]);

  // load sessions once (and abort on unmount)
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    const ctrl = new AbortController();
    setDevicesLoading(true);
    api("/auth/sessions", { signal: ctrl.signal })
      .then((data) => {
        const current = localStorage.getItem(DEVICE_KEY);
        setDevices(
          Object.entries(data.sessions || {}).map(([id, info]) => ({
            id,
            name: info.deviceName || "Unknown Device",
            icon: info.deviceType === "mobile" ? "📱" : "🖥️",
            location: info.location || "India",
            lastActive: id === current ? "Active now" : formatTime(info.lastActive),
            isCurrentDevice: id === current,
            loginTime: formatTime(info.createdAt),
          }))
        );
      })
      .catch(() => {})
      .finally(() => !ctrl.signal.aborted && setDevicesLoading(false));
    return () => ctrl.abort();
  }, []);

  // auto-hide success states
  useEffect(() => {
    if (!profileSaved) return;
    const t = setTimeout(() => setProfileSaved(false), 2500);
    return () => clearTimeout(t);
  }, [profileSaved]);
  useEffect(() => {
    if (!passSaved) return;
    const t = setTimeout(() => setPassSaved(false), 2500);
    return () => clearTimeout(t);
  }, [passSaved]);

  const saveProfile = useCallback(async () => {
    if (!name.trim()) return setProfileError("Name cannot be empty");
    setProfileLoading(true);
    setProfileError("");
    try {
      await api("/auth/profile", { method: "PUT", body: { name: name.trim(), email: email.trim() || null } });
      setUser((u) => ({ ...u, name: name.trim(), email: email.trim() }));
      setEditing(false);
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileLoading(false);
    }
  }, [name, email]);

  const cancelEdit = useCallback(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
    setProfileError("");
    setEditing(false);
  }, [user]);

  const changePassword = useCallback(async () => {
    if (!pass.current) return setPassError("Enter your current password");
    if (pass.next.length < 8) return setPassError("New password must be at least 8 characters");
    if (pass.next !== pass.confirm) return setPassError("Passwords do not match");
    setPassLoading(true);
    setPassError("");
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: { currentPassword: pass.current, newPassword: pass.next },
      });
      setPass({ current: "", next: "", confirm: "" });
      setPassSaved(true);
    } catch (err) {
      setPassError(err.message);
    } finally {
      setPassLoading(false);
    }
  }, [pass]);

  const setPassField = (key) => (e) => {
    const v = e.target.value;
    setPass((p) => ({ ...p, [key]: v }));
    setPassError("");
  };

  const logoutDevice = useCallback(async (deviceId) => {
    try {
      await api("/auth/logout-device", { method: "POST", body: { deviceId } });
      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
    } catch {}
    setLogoutConfirm(null);
  }, []);

  const logoutAllOthers = useCallback(async () => {
    try {
      await api("/auth/logout-all", { method: "POST", body: { currentDeviceId: localStorage.getItem(DEVICE_KEY) } });
      setDevices((prev) => prev.filter((d) => d.isCurrentDevice));
    } catch {}
  }, []);

  const passType = showPasses ? "text" : "password";

  return (
    <>
      <style>{STYLES}</style>

      <div className="st">
        <header className="st-hdr">
          <div className="st-hdr-text">
            <h1 className="st-title">Settings</h1>
            <p className="st-sub">Manage your account, security and devices</p>
          </div>
          <button className="st-dash" onClick={() => navigate("/dashboard")}>
            <span aria-hidden>📊</span> Dashboard
          </button>
        </header>

        <div className="st-layout">
          {/* SIDEBAR / TABS */}
          <aside className="st-sidebar">
            <div className="st-user">
              <div className="st-avatar">{user?.name?.charAt(0)?.toUpperCase() ?? "?"}</div>
              <div className="st-user-info">
                <div className="st-user-name st-ellipsis">{user?.name ?? "Loading..."}</div>
                <div className="st-user-plan">⚡ {user?.plan ?? "—"} Plan</div>
              </div>
            </div>
            <nav className="st-tabs" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`st-tab${tab === t.id ? " active" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  <span className="st-tab-icon">{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* CONTENT */}
          <main className="st-content" key={tab}>
            {tab === "account" && (
              <Card>
                <SectionHeader icon="👤" title="Profile information" desc="Your basic account details, visible only to you." />
                {profileError && <div className="st-err">⚠ {profileError}</div>}
                <SettingInput label="Full name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" disabled={!editing} autoComplete="name" />
                <SettingInput label="Phone number" value={user?.phone ?? ""} disabled readOnly suffix="Verified ✓" />
                <SettingInput label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" disabled={!editing} autoComplete="email" />
                <div className="st-actions">
                  {!editing ? (
                    <button className="st-btn st-btn-primary" onClick={() => setEditing(true)}>Edit profile</button>
                  ) : (
                    <>
                      <button className="st-btn st-btn-primary" onClick={saveProfile} disabled={profileLoading}>
                        {profileLoading ? "Saving..." : "Save changes"}
                      </button>
                      <button className="st-btn st-btn-secondary" onClick={cancelEdit} disabled={profileLoading}>Cancel</button>
                    </>
                  )}
                </div>
              </Card>
            )}

            {tab === "security" && (
              <Card>
                <SectionHeader icon="🔒" title="Change password" desc="Use at least 8 characters, with numbers and symbols." />
                {passError && <div className="st-err">⚠ {passError}</div>}
                {passSaved && <div className="st-ok">✓ Password changed successfully</div>}

                <SettingInput label="Current password" type={passType} value={pass.current} onChange={setPassField("current")} placeholder="Enter current password" autoComplete="current-password" />
                <SettingInput label="New password" type={passType} value={pass.next} onChange={setPassField("next")} placeholder="Min 8 characters" autoComplete="new-password" />
                <SettingInput label="Confirm new password" type={passType} value={pass.confirm} onChange={setPassField("confirm")} placeholder="Re-enter new password" autoComplete="new-password" />

                {pass.next && (
                  <div className="st-strength">
                    <div className="st-strength-row">
                      <span className="st-label" style={{ margin: 0 }}>Strength</span>
                      <span style={{ color: strength.color, fontWeight: 700, fontSize: "0.72rem" }}>{strength.label}</span>
                    </div>
                    <div className="st-bar"><div style={{ width: strength.width, background: strength.color }} /></div>
                  </div>
                )}

                <button type="button" className="st-check" role="checkbox" aria-checked={showPasses} onClick={() => setShowPasses((s) => !s)}>
                  <span className={`st-box${showPasses ? " on" : ""}`}>{showPasses && "✓"}</span>
                  Show passwords
                </button>

                <button className="st-btn st-btn-primary st-full-sm" onClick={changePassword} disabled={passLoading}>
                  {passLoading ? "Updating..." : "Change password"}
                </button>
              </Card>
            )}

            {tab === "devices" && (
              <>
                <Card>
                  <SectionHeader
                    icon="📱"
                    title="Logged-in devices"
                    desc={`Your ${user?.plan ?? ""} plan allows ${slots} device${slots > 1 ? "s" : ""} at the same time.`}
                  />
                  <div className="st-slots">
                    {Array.from({ length: slots }, (_, i) => (
                      <div key={i} className={i < devices.length ? "on" : ""} />
                    ))}
                  </div>
                  <p className="st-slots-text">
                    <strong style={{ color: "var(--fb)" }}>{devices.length}</strong> of <strong style={{ color: "var(--g2)" }}>{slots}</strong> device slots used
                  </p>

                  {devicesLoading && <p className="st-empty">Loading devices...</p>}
                  {devices.map((d) => <DeviceCard key={d.id} d={d} onLogout={setLogoutConfirm} />)}
                  {!devicesLoading && devices.length === 0 && <p className="st-empty">No devices logged in.</p>}

                  {devices.some((d) => !d.isCurrentDevice) && (
                    <div className="st-all">
                      <button className="st-btn st-btn-danger st-block" onClick={logoutAllOthers}>🚪 Log out of all other devices</button>
                    </div>
                  )}
                </Card>

                <Card>
                  <SectionHeader icon="🕐" title="Session info" desc="Devices are logged out automatically after 30 days of inactivity." />
                  <p className="st-note">
                    If you see a device you don't recognise, log it out right away and change your password. Contact support if you suspect unauthorised access.
                  </p>
                </Card>
              </>
            )}
          </main>
        </div>

        {logoutConfirm && (
          <div className="st-overlay" onClick={(e) => e.target === e.currentTarget && setLogoutConfirm(null)}>
            <div className="st-modal" role="dialog" aria-modal="true">
              <div className="st-modal-icon">📱</div>
              <h3 className="st-modal-title">Log out device?</h3>
              <p className="st-modal-text">
                This will sign out <strong style={{ color: "#fff" }}>{logoutConfirm.name}</strong> from your SpeedMock account. It will need to log in again.
              </p>
              <div className="st-modal-actions">
                <button className="st-btn st-btn-secondary" onClick={() => setLogoutConfirm(null)}>Cancel</button>
                <button className="st-btn st-btn-danger" onClick={() => logoutDevice(logoutConfirm.id)}>Log out</button>
              </div>
            </div>
          </div>
        )}

        {profileSaved && <div className="st-toast" role="status">✓ Profile saved</div>}
      </div>
    </>
  );
}

/* ─── styles (static, scoped under .st) ─── */
const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;500;600;700&display=swap');

.st{
  --f:#e91e8c;--fb:#ff3aaa;--fd:#b5005f;
  --g9:#0e0e12;--g8:#18181f;--g75:#1e1e28;--g6:#32323f;--g4:#7a7a90;--g3:#9a9ab0;--g2:#c8c8d8;
  min-height:100vh;min-height:100dvh;background:var(--g9);color:#fff;
  font-family:'Outfit',sans-serif;
  padding-bottom:calc(48px + env(safe-area-inset-bottom));
  background-image:radial-gradient(ellipse 60% 30% at 50% 0%,rgba(233,30,140,.07),transparent 55%);
  -webkit-tap-highlight-color:transparent;
}
.st *,.st *::before,.st *::after{box-sizing:border-box;margin:0;padding:0}
.st button{font-family:inherit}
.st-ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}

/* header */
.st-hdr{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:clamp(20px,4vw,36px) 5% clamp(16px,3vw,28px)}
.st-hdr-text{min-width:0}
.st-title{font-family:'Bebas Neue',sans-serif;font-size:clamp(1.9rem,6vw,3.2rem);letter-spacing:3px;line-height:1;margin-bottom:6px;font-weight:400}
.st-sub{font-size:clamp(.76rem,2.4vw,.86rem);color:var(--g4)}
.st-dash{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,var(--f),var(--fb));color:#fff;font-size:.78rem;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;box-shadow:0 4px 16px rgba(233,30,140,.3);transition:transform .2s,box-shadow .2s}

/* layout */
.st-layout{display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px;padding:0 5%;align-items:start;max-width:1100px;margin:0 auto}
.st-sidebar{position:sticky;top:20px;background:var(--g8);border:1px solid var(--g6);border-radius:16px;padding:12px}
.st-user{display:flex;align-items:center;gap:10px;padding:0 4px 12px;margin-bottom:10px;border-bottom:1px solid var(--g6);min-width:0}
.st-avatar{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,var(--fb),var(--fd));display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:1.1rem;flex-shrink:0}
.st-user-info{min-width:0}
.st-user-name{font-size:.86rem;font-weight:700}
.st-user-plan{font-size:.64rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--fb)}
.st-tabs{display:flex;flex-direction:column;gap:3px}
.st-tab{display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:10px;border:1px solid transparent;background:none;color:var(--g4);font-size:.86rem;font-weight:600;cursor:pointer;text-align:left;transition:background .18s,color .18s}
.st-tab.active{background:rgba(233,30,140,.1);color:var(--fb);border-color:rgba(233,30,140,.2)}
.st-tab-icon{font-size:1rem}
.st-content{min-width:0;animation:stIn .3s ease both}
@keyframes stIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}

/* card + section */
.st-card{background:var(--g8);border:1px solid var(--g6);border-radius:18px;padding:24px 22px;margin-bottom:14px}
.st-sec{margin-bottom:20px}
.st-sec-row{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.st-sec-icon{width:34px;height:34px;border-radius:9px;background:rgba(233,30,140,.1);border:1px solid rgba(233,30,140,.22);display:flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0}
.st-sec-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.2rem;letter-spacing:2px}
.st-sec-desc{font-size:.8rem;color:var(--g4);line-height:1.55;padding-left:44px}

/* inputs */
.st-field{margin-bottom:14px}
.st-label{display:block;font-size:.68rem;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--g4);margin-bottom:7px}
.st-input-wrap{display:flex;align-items:center;background:var(--g75);border:1.5px solid var(--g6);border-radius:11px;overflow:hidden;transition:border-color .2s,box-shadow .2s}
.st-input-wrap:focus-within{border-color:var(--f);box-shadow:0 0 0 3px rgba(233,30,140,.12)}
.st-input-wrap.is-disabled{background:#1a1a22}
.st-input{flex:1;min-width:0;height:46px;padding:0 14px;background:transparent;border:0;outline:0;color:#fff;font:500 .92rem 'Outfit',sans-serif}
.st-input:disabled{color:var(--g4);-webkit-text-fill-color:var(--g4)}
.st-suffix{padding:0 14px;font-size:.74rem;color:var(--g4);font-weight:600;white-space:nowrap}

/* buttons */
.st-btn{border-radius:50px;padding:11px 24px;font-size:.86rem;font-weight:700;cursor:pointer;transition:transform .2s,box-shadow .2s,border-color .2s,background .2s;border:1px solid transparent;min-height:44px}
.st-btn:disabled{opacity:.6;cursor:not-allowed}
.st-btn-primary{background:linear-gradient(135deg,var(--fb),var(--fd));color:#fff;box-shadow:0 3px 16px rgba(233,30,140,.32)}
.st-btn-secondary{background:rgba(255,255,255,.05);color:var(--g2);border-color:var(--g6)}
.st-btn-danger{background:rgba(239,68,68,.1);color:#ef4444;border-color:rgba(239,68,68,.3)}
.st-block{width:100%}
.st-actions{display:flex;gap:10px;margin-top:6px;flex-wrap:wrap}
@media(hover:hover){
  .st-dash:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(233,30,140,.5)}
  .st-tab:hover{background:rgba(233,30,140,.06);color:var(--g2)}
  .st-btn-primary:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 6px 22px rgba(233,30,140,.48)}
  .st-btn-secondary:hover:not(:disabled){border-color:var(--f);color:var(--fb)}
  .st-btn-danger:hover:not(:disabled){background:rgba(239,68,68,.18);border-color:rgba(239,68,68,.6)}
}
.st button:focus-visible{outline:2px solid var(--fb);outline-offset:2px}

/* messages */
.st-err,.st-ok{border-radius:9px;padding:10px 13px;font-size:.8rem;margin-bottom:14px;line-height:1.45}
.st-err{background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.22);color:#fc8181}
.st-ok{background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.25);color:#22c55e}

/* password */
.st-strength{margin-bottom:14px}
.st-strength-row{display:flex;justify-content:space-between;margin-bottom:5px}
.st-bar{height:4px;background:#252530;border-radius:50px;overflow:hidden}
.st-bar div{height:100%;border-radius:50px;transition:width .3s,background .3s}
.st-check{display:flex;align-items:center;gap:8px;background:none;border:0;color:var(--g3);font-size:.82rem;cursor:pointer;padding:6px 0;margin-bottom:14px}
.st-box{width:18px;height:18px;border-radius:5px;background:#252530;border:1.5px solid var(--g6);display:flex;align-items:center;justify-content:center;color:#fff;font-size:.6rem;font-weight:800;transition:background .18s,border-color .18s}
.st-box.on{background:var(--f);border-color:var(--f)}

/* devices */
.st-slots{display:flex;gap:8px;margin-bottom:10px}
.st-slots div{flex:1;height:6px;border-radius:50px;background:var(--g6);transition:background .3s}
.st-slots div.on{background:var(--fb);box-shadow:0 0 8px rgba(233,30,140,.4)}
.st-slots-text{font-size:.74rem;color:var(--g4);margin-bottom:18px}
.st-device{display:flex;align-items:center;gap:14px;padding:16px 18px;background:var(--g75);border:1px solid var(--g6);border-radius:14px;margin-bottom:10px}
.st-device.current{border-color:rgba(233,30,140,.3);background:rgba(233,30,140,.04)}
.st-device-icon{width:44px;height:44px;border-radius:12px;background:rgba(233,30,140,.1);border:1px solid rgba(233,30,140,.22);display:flex;align-items:center;justify-content:center;font-size:1.3rem;flex-shrink:0}
.st-device-info{flex:1;min-width:0}
.st-device-name{display:flex;align-items:center;gap:8px;font-size:.9rem;font-weight:700;margin-bottom:3px;min-width:0}
.st-badge{flex-shrink:0;font-size:.6rem;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--fb);background:rgba(233,30,140,.1);border:1px solid rgba(233,30,140,.25);border-radius:50px;padding:2px 8px}
.st-device-meta{font-size:.74rem;color:var(--g4);line-height:1.5}
.st-device-active{font-size:.66rem;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--g4);margin-top:3px}
.st-device-btn{padding:8px 18px;min-height:38px;flex-shrink:0}
.st-all{margin-top:14px;padding-top:14px;border-top:1px solid #252530}
.st-empty{text-align:center;padding:22px 0;color:var(--g4);font-size:.86rem}
.st-note{font-size:.82rem;color:var(--g4);line-height:1.7}

/* modal + toast */
.st-overlay{position:fixed;inset:0;z-index:100;background:rgba(8,8,12,.88);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:20px}
.st-modal{background:var(--g8);border:1px solid rgba(239,68,68,.25);border-radius:18px;padding:28px 24px;width:100%;max-width:380px;text-align:center;animation:stPop .3s ease both}
.st-modal-icon{font-size:2.4rem;margin-bottom:10px}
.st-modal-title{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:1.5rem;letter-spacing:2px;margin-bottom:8px}
.st-modal-text{font-size:.84rem;color:var(--g4);line-height:1.6;margin-bottom:20px;overflow-wrap:anywhere}
.st-modal-actions{display:flex;gap:10px}
.st-modal-actions .st-btn{flex:1;padding:11px 0}
@keyframes stPop{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
.st-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:calc(100vw - 32px);background:#22c55e;color:#fff;border-radius:50px;padding:10px 24px;font-size:.86rem;font-weight:700;z-index:110;white-space:nowrap;box-shadow:0 4px 20px rgba(34,197,94,.4);animation:stPop .3s ease both}

/* ── tablet / mobile ── */
@media(max-width:760px){
  .st-layout{grid-template-columns:minmax(0,1fr);gap:14px;padding:0 16px}
  .st-hdr{padding-left:16px;padding-right:16px}
  .st-sidebar{position:static;padding:10px}
  .st-user{border-bottom:0;margin-bottom:8px;padding-bottom:0}
  .st-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:var(--g9);padding:4px;border-radius:12px}
  .st-tab{flex-direction:column;justify-content:center;gap:3px;padding:9px 4px;font-size:.74rem;text-align:center}
  .st-tab-icon{font-size:1.1rem}
  .st-card{padding:20px 16px;border-radius:16px}
  .st-sec-desc{padding-left:0;margin-top:2px}
  .st-input{font-size:16px} /* stops iOS zoom on focus */
  .st-actions .st-btn,.st-full-sm{flex:1;width:100%}
  .st-device{flex-wrap:wrap;padding:14px}
  .st-device-btn{width:100%}
  .st-overlay{align-items:flex-end;padding:0}
  .st-modal{max-width:none;border-radius:20px 20px 0 0;padding:24px 20px calc(24px + env(safe-area-inset-bottom))}
}
@media(max-width:400px){
  .st-dash{padding:9px 12px;font-size:.74rem}
  .st-device-icon{width:38px;height:38px;font-size:1.1rem}
  .st-modal-actions{flex-direction:column-reverse}
}
@media(prefers-reduced-motion:reduce){
  .st *,.st *::before,.st *::after{animation:none!important;transition:none!important}
}
`;
