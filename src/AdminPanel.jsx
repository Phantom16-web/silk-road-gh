import RemovedRecordsPanel from "./RemovedRecordsPanel.jsx"
import OwnerCommissionStudio from "./OwnerCommissionStudio.jsx"
import { useState, useEffect, useCallback } from "react"
import "./AdminTheme.css"
import { AIcon } from "./AccountIcons"
import { AreaChart, Donut, Bars } from "./accountKit"

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

// ── Auth helpers ──────────────────────────────────────────────────────────────
function getAdminToken() { try { return localStorage.getItem("silkroad_admin_token") || null } catch { return null } }
function getAdminUser()  { try { return JSON.parse(localStorage.getItem("silkroad_admin_user") || "null") } catch { return null } }
function setAdminSession(token, user) {
  localStorage.setItem("silkroad_admin_token", token)
  localStorage.setItem("silkroad_admin_user", JSON.stringify(user))
}
function clearAdminSession() {
  localStorage.removeItem("silkroad_admin_token")
  localStorage.removeItem("silkroad_admin_user")
}

async function adminFetch(path, options = {}) {
  const token = getAdminToken()
  const res   = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:        "#090807",
  surface:   "#12100e",
  surface2:  "#181512",
  border:    "#26221c",
  border2:   "#34302a",
  gold:      "#d7b982",
  goldDim:   "#d7b98218",
  goldMid:   "#d7b98244",
  green:     "#4fbf8a",
  greenDim:  "#4fbf8a18",
  red:       "#e07474",
  redDim:    "#e0747418",
  blue:      "#58a9e0",
  blueDim:   "#58a9e018",
  yellow:    "#f0b45c",
  yellowDim: "#f0b45c18",
  text:      "#f4f0e8",
  textMid:   "#a39d91",
  textDim:   "#7c776d",
}

const tier_meta = {
  owner:       { label: "Owner",       color: C.red,  dim: C.redDim  },
  super_admin: { label: "Super Admin", color: C.gold, dim: C.goldDim },
  admin:       { label: "Admin",       color: C.blue, dim: C.blueDim },
}

// ── Shared UI ─────────────────────────────────────────────────────────────────
function Badge({ label, color, dim }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", fontSize: 10.5, fontWeight: 800, letterSpacing: ".06em", color, background: dim, border: `1px solid ${color}44`, padding: "3px 10px", borderRadius: 999, textTransform: "uppercase", whiteSpace: "nowrap" }}>
      {label}
    </span>
  )
}

function StatusDot({ status }) {
  const map = {
    Active: C.green, Completed: C.green, completed: C.green,
    Suspended: C.red, Cancelled: C.red, cancelled: C.red, Refunded: C.red,
    "In Escrow": C.blue, accepted: C.blue, picked_up: C.blue,
    Pending: C.yellow, pending: C.yellow, "Pending Confirmation": C.yellow,
    Flagged: C.yellow, delivered: C.yellow,
  }
  return <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: map[status] || C.textDim, marginRight: 6, flexShrink: 0 }} />
}

function Stat({ label, value, sub, accent }) {
  return (
    <div className="sr-metric-card" style={{ "--metric-accent": accent || C.gold }}>
      <div className="sr-metric-label">{label}</div>
      <div className="sr-metric-value">{value ?? "—"}</div>
      <div className="sr-metric-footer">{sub || "Marketplace overview"}</div>
    </div>
  )
}

function Table({ columns, rows, empty = "No records." }) {
  const [query,setQuery]=useState("")
  const [page,setPage]=useState(1)
  const [size,setSize]=useState(10)
  const matching=rows.filter(r=>!query||columns.some(c=>{const v=r[c.key];return typeof v==="string"||typeof v==="number" ? String(v).toLowerCase().includes(query.toLowerCase()) : false}))
  const pages=Math.max(1,Math.ceil(matching.length/size))
  const visible=matching.slice((Math.min(page,pages)-1)*size,Math.min(page,pages)*size)
  return <div className="sr-records" style={{background:`linear-gradient(170deg,${C.surface2},${C.surface})`,border:`1px solid ${C.border2}`,borderRadius:22,overflow:"hidden"}}>
    <div style={{padding:"16px 18px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div style={{color:C.textMid,fontSize:12}}>{matching.length} records</div>
      <input aria-label="Search records" placeholder="Search records..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} style={{background:C.surface2,border:`1px solid ${C.border2}`,borderRadius:9,color:C.text,padding:"10px 12px",fontSize:12,minWidth:170,maxWidth:"100%"}} />
    </div>
    {!visible.length?<div style={{padding:"40px 18px",textAlign:"center",color:C.textDim,fontSize:13}}>{query?"No matching records.":empty}</div>:<>
      <div className="sr-table-desktop" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:520}}><thead><tr>{columns.map(c=><th key={c.key} style={{textAlign:"left",padding:"13px 15px",borderBottom:`1px solid ${C.border2}`,color:C.textMid,fontSize:11,whiteSpace:"nowrap"}}>{c.label}</th>)}</tr></thead><tbody>{visible.map((r,i)=><tr key={r._id||r.id||i} style={{borderBottom:`1px solid ${C.border}`}}>{columns.map(c=><td key={c.key} style={{padding:"15px",verticalAlign:"middle",color:C.text,whiteSpace:c.wrap?"normal":"nowrap"}}>{c.render?c.render(r):r[c.key]??"—"}</td>)}</tr>)}</tbody></table></div>
      <div className="sr-table-mobile">{visible.map((r,i)=><div key={r._id||r.id||i} style={{padding:16,borderTop:`1px solid ${C.border}`,display:"grid",gap:10}}>{columns.map(c=><div key={c.key} style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,minWidth:0}}><span style={{color:C.textDim,fontSize:11,flexShrink:0}}>{c.label||"Actions"}</span><div style={{color:C.text,fontSize:12,textAlign:"right",minWidth:0,overflowWrap:"anywhere"}}>{c.render?c.render(r):r[c.key]??"—"}</div></div>)}</div>)}</div>
    </>}
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"12px 16px",flexWrap:"wrap"}}><select aria-label="Records per page" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}} style={{background:C.surface2,color:C.textMid,border:`1px solid ${C.border2}`,padding:7,borderRadius:8}}><option value={10}>10 per page</option><option value={25}>25 per page</option><option value={50}>50 per page</option></select><div style={{display:"flex",alignItems:"center",gap:10}}><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>‹</button><span style={{fontSize:11,color:C.textMid}}>{Math.min(page,pages)} / {pages}</span><button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>›</button></div></div>
  </div>
}

function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 20, justifyContent: "flex-end" }}>
      <button onClick={() => onPage(page - 1)} disabled={page <= 1}
        style={{ background: C.surface2, border: `1px solid ${C.border2}`, color: page <= 1 ? C.textDim : C.text, padding: "8px 14px", borderRadius: 10, cursor: page <= 1 ? "not-allowed" : "pointer", fontSize: 12, fontFamily: "inherit" }}>←</button>
      <span style={{ fontSize: 12, color: C.textMid }}>Page {page} of {pages}</span>
      <button onClick={() => onPage(page + 1)} disabled={page >= pages}
        style={{ background: C.surface2, border: `1px solid ${C.border2}`, color: page >= pages ? C.textDim : C.text, padding: "8px 14px", borderRadius: 10, cursor: page >= pages ? "not-allowed" : "pointer", fontSize: 12, fontFamily: "inherit" }}>→</button>
    </div>
  )
}

function Input({ label, type = "text", value, onChange, placeholder, error, mono }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {label && <label style={{ fontSize: 11, color: C.textMid, fontWeight: 600 }}>{label}</label>}
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="ad-input" style={{ background: C.surface2, border: `1.5px solid ${error ? C.red : C.border2}`, color: C.text, padding: "12px 15px", borderRadius: 12, fontSize: 14, outline: "none", fontFamily: mono ? "monospace" : "inherit", width: "100%", boxSizing: "border-box" }} />
      {error && <div style={{ fontSize: 11, color: C.red }}>{error}</div>}
    </div>
  )
}

function Btn({ children, onClick, disabled, variant = "primary", size = "md", fullWidth }) {
  const variants = {
    primary: { bg: `linear-gradient(110deg, #f4e0b0, ${C.gold} 45%, #b8935a)`, color: "#1a140e", border: "transparent" },
    danger:  { bg: C.redDim,   color: C.red,    border: `${C.red}66` },
    ghost:   { bg: "#1a1814",  color: C.text,    border: C.border2 },
    success: { bg: C.greenDim, color: C.green,  border: `${C.green}66` },
  }
  const sizes = { sm: "7px 14px", md: "11px 22px", lg: "14px 30px" }
  const v = variants[variant] || variants.primary
  return (
    <button className="ad-btn" onClick={onClick} disabled={disabled}
      style={{ background: v.bg, border: `1px solid ${v.border}`, color: v.color, padding: sizes[size], borderRadius: 12, cursor: disabled ? "not-allowed" : "pointer", fontWeight: 800, fontSize: size === "sm" ? 12 : 13.5, fontFamily: "inherit", opacity: disabled ? 0.5 : 1, width: fullWidth ? "100%" : "auto", minHeight: "auto", boxShadow: variant === "primary" ? "0 8px 22px #d7b98222" : "none", whiteSpace: "nowrap" }}>
      {children}
    </button>
  )
}

function Modal({ title, onClose, children, width = 480 }) {
  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [onClose])
  return (
    <div className="ad-modal-layer" style={{ position: "fixed", inset: 0, background: "#050403b8", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <div className="ad-modal" role="dialog" aria-modal="true" aria-label={title} style={{ background: `linear-gradient(180deg, ${C.surface2}, ${C.surface})`, border: `1px solid ${C.border2}`, borderRadius: 24, width: "100%", maxWidth: width, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 40px 100px #000c" }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: "18px 24px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, background: C.surface2, zIndex: 1 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: C.text, letterSpacing: "-0.01em" }}>{title}</span>
          <button onClick={onClose} aria-label="Close" style={{ background: "#1a1814", border: `1px solid ${C.border2}`, color: C.textMid, width: 36, height: 36, borderRadius: "50%", cursor: "pointer", display: "grid", placeItems: "center", minHeight: "auto", padding: 0 }}><AIcon name="close" size={16} /></button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  )
}

function Alert({ type = "info", children }) {
  const map = { info: [C.blue, C.blueDim], warn: [C.yellow, C.yellowDim], error: [C.red, C.redDim], success: [C.green, C.greenDim] }
  const [color, bg] = map[type] || map.info
  return (
    <div role={type === "error" ? "alert" : undefined} style={{ background: bg, border: `1px solid ${color}44`, borderRadius: 14, padding: "12px 16px", fontSize: 13, color, lineHeight: 1.6 }}>
      {children}
    </div>
  )
}

function LoadingState() {
  return (
    <div style={{ padding: "60px 0", textAlign: "center" }}>
      <div style={{ width: 28, height: 28, border: `2px solid ${C.border}`, borderTopColor: C.gold, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
      <div style={{ fontSize: 12, color: C.textDim }}>Loading...</div>
    </div>
  )
}

function EmptyState({ message }) {
  return <div style={{ padding: "60px 0", textAlign: "center", color: C.textDim, fontSize: 13 }}>{message}</div>
}

function SectionTitle({ children }) {
  return <h2 style={{ fontSize: 16, fontWeight: 700, color: C.text, margin: 0, letterSpacing: "-0.01em" }}>{children}</h2>
}

function SearchBar({ value, onChange, onSearch, placeholder }) {
  return (
    <div style={{ display: "flex", gap: 8, flex: 1 }}>
      <input
        placeholder={placeholder || "Search..."}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => e.key === "Enter" && onSearch()}
        style={{ flex: 1, background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "8px 14px", borderRadius: 6, fontSize: 13, outline: "none", minWidth: 0 }}
      />
      <Btn size="sm" onClick={onSearch}>Search</Btn>
    </div>
  )
}

const fmt    = ts => ts ? new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"
const fmtGHS = n  => `₵${(n || 0).toLocaleString()}`

// ─────────────────────────────────────────────────────────────────────────────
// LOGIN SCREENS
// ─────────────────────────────────────────────────────────────────────────────

function OwnerLogin({ onSuccess }) {
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")
  const [secretKey, setKey]     = useState("")
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)

  const handle = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/owner/login", {
      method: "POST", body: JSON.stringify({ email, password, secretKey }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Login failed."); return }
    setAdminSession(data.token, { tier: "owner", email: data.email, unusedRecoveryCodes: data.unusedRecoveryCodes })
    onSuccess()
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: C.redDim, border: `1px solid ${C.red}44`, borderRadius: 6, padding: "12px 16px", fontSize: 12, color: C.red, lineHeight: 1.7 }}>
        <strong>Owner access.</strong> All actions are logged and audited.
      </div>
      <Input label="Email"            type="email"    value={email}     onChange={setEmail}     placeholder="owner@silkroadgh.com" />
      <Input label="Password"         type="password" value={password}  onChange={setPassword}  placeholder="••••••••••••••••" />
      <Input label="Owner Secret Key" type="password" value={secretKey} onChange={setKey}       placeholder="Your secret key" mono />
      {error && <Alert type="error">{error}</Alert>}
      <Btn onClick={handle} disabled={loading || !email || !password || !secretKey} fullWidth>
        {loading ? "Verifying..." : "Access Owner Panel"}
      </Btn>
    </div>
  )
}

function OwnerRecovery({ onSuccess, onBack }) {
  const [mode, setMode]       = useState("recovery")
  const [email, setEmail]     = useState("")
  const [code, setCode]       = useState("")
  const [ek1, setEk1]         = useState("")
  const [ek2, setEk2]         = useState("")
  const [error, setError]     = useState("")
  const [loading, setLoading] = useState(false)

  const handleRecovery = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/owner/recover", {
      method: "POST", body: JSON.stringify({ email, recoveryCode: code }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Recovery failed."); return }
    setAdminSession(data.token, { tier: "owner", email: data.email })
    onSuccess()
  }

  const handleEmergency = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/owner/emergency", {
      method: "POST", body: JSON.stringify({ email, emergencyKey1: ek1, emergencyKey2: ek2 }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Emergency access failed."); return }
    setAdminSession(data.token, { tier: "owner", email: data.email })
    onSuccess()
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8 }}>
        {["recovery", "emergency"].map(m => (
          <button key={m} onClick={() => setMode(m)}
            style={{ flex: 1, padding: 9, borderRadius: 6, border: `1px solid ${mode === m ? C.red : C.border}`, background: mode === m ? C.redDim : "transparent", color: mode === m ? C.red : C.textMid, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
            {m === "recovery" ? "Recovery Code" : "Emergency Keys"}
          </button>
        ))}
      </div>
      <Input label="Email" type="email" value={email} onChange={setEmail} placeholder="owner@silkroadgh.com" />
      {mode === "recovery"
        ? <Input label="Recovery Code" value={code} onChange={setCode} placeholder="XXXXXX-XXXXXX-XXXXXX" mono />
        : <>
            <Alert type="warn">Both emergency keys are required. They will be burned after use.</Alert>
            <Input label="Emergency Key 1" type="password" value={ek1} onChange={setEk1} placeholder="Emergency key 1" mono />
            <Input label="Emergency Key 2" type="password" value={ek2} onChange={setEk2} placeholder="Emergency key 2" mono />
          </>}
      {error && <Alert type="error">{error}</Alert>}
      <Btn onClick={mode === "recovery" ? handleRecovery : handleEmergency} disabled={loading} fullWidth variant="danger">
        {loading ? "Verifying..." : mode === "recovery" ? "Use Recovery Code" : "Use Emergency Keys"}
      </Btn>
      <button onClick={onBack} style={{ background: "transparent", border: "none", color: C.textMid, cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>
        {"←"} Back to login
      </button>
    </div>
  )
}

function SuperAdminLogin({ onSuccess }) {
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")
  const [secretKey, setKey]     = useState("")
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)

  const handle = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/super-admin/login", {
      method: "POST", body: JSON.stringify({ email, password, secretKey }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Login failed."); return }
    setAdminSession(data.token, data.admin)
    onSuccess()
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Input label="Email"      type="email"    value={email}     onChange={setEmail}     placeholder="superadmin@silkroadgh.com" />
      <Input label="Password"   type="password" value={password}  onChange={setPassword}  placeholder="••••••••••••" />
      <Input label="Secret Key" type="password" value={secretKey} onChange={setKey}       placeholder="Your assigned secret key" mono />
      {error && <Alert type="error">{error}</Alert>}
      <Btn onClick={handle} disabled={loading || !email || !password || !secretKey} fullWidth>
        {loading ? "Verifying..." : "Sign In"}
      </Btn>
    </div>
  )
}

function AdminLogin({ onSuccess }) {
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)

  const handle = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/admin/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Login failed."); return }
    setAdminSession(data.token, data.admin)
    onSuccess()
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Input label="Email"    type="email"    value={email}    onChange={setEmail}    placeholder="admin@silkroadgh.com" />
      <Input label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••••" />
      {error && <Alert type="error">{error}</Alert>}
      <Btn onClick={handle} disabled={loading || !email || !password} fullWidth>
        {loading ? "Signing in..." : "Sign In"}
      </Btn>
    </div>
  )
}

function LoginScreen({ onSuccess }) {
  const [tier, setTier]         = useState("admin")
  const [recovery, setRecovery] = useState(false)

  const tierConfig = {
    owner:       { label: "Owner",       accent: C.red,  desc: "Root platform authority"  },
    super_admin: { label: "Super Admin", accent: C.gold, desc: "Platform administration"  },
    admin:       { label: "Admin",       accent: C.blue, desc: "Operational access"       },
  }
  const tc = tierConfig[tier]

  return (
    <div className="ad-login" style={{ minHeight: "100vh", width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 20px 40px" }}>
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <div style={{ width: 36, height: 36, background: `linear-gradient(135deg, ${C.gold}, #9a7040)`, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{"🕸"}</div>
            <span style={{ fontSize: 22, fontWeight: 800, color: C.gold, letterSpacing: "-0.02em" }}>Silk Road GH</span>
          </div>
          <div style={{ fontSize: 12, color: C.textDim, letterSpacing: ".04em" }}>ADMINISTRATION PORTAL</div>
        </div>

        <div style={{ display: "flex", gap: 2, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: 3, marginBottom: 28 }}>
          {Object.entries(tierConfig).map(([t, cfg]) => (
            <button key={t} onClick={() => { setTier(t); setRecovery(false) }}
              style={{ flex: 1, padding: "8px 4px", borderRadius: 6, border: "none", background: tier === t ? C.surface2 : "transparent", color: tier === t ? cfg.accent : C.textDim, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>
              {cfg.label}
            </button>
          ))}
        </div>

        <div className="ad-login-card" style={{ background: `linear-gradient(170deg, ${C.surface2}, ${C.surface})`, border: `1px solid ${tier === "owner" ? C.red + "55" : tier === "super_admin" ? C.goldMid : C.border2}`, borderRadius: 26, padding: 30, boxShadow: "0 40px 100px #000a" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: C.text, marginBottom: 4 }}>
              {recovery ? "Account Recovery" : `${tc.label} Login`}
            </div>
            <div style={{ fontSize: 12, color: C.textMid }}>{tc.desc}</div>
          </div>

          {tier === "owner" && !recovery && <OwnerLogin onSuccess={onSuccess} />}
          {tier === "owner" &&  recovery  && <OwnerRecovery onSuccess={onSuccess} onBack={() => setRecovery(false)} />}
          {tier === "super_admin"          && <SuperAdminLogin onSuccess={onSuccess} />}
          {tier === "admin"                && <AdminLogin onSuccess={onSuccess} />}

          {tier === "owner" && !recovery && (
            <button onClick={() => setRecovery(true)}
              style={{ background: "transparent", border: "none", color: C.textDim, cursor: "pointer", fontSize: 11, fontFamily: "inherit", marginTop: 16, display: "block", width: "100%", textAlign: "center" }}>
              Lost access? Use recovery code or emergency keys →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// RE-AUTH MODAL
// ─────────────────────────────────────────────────────────────────────────────

function ReAuthModal({ onSuccess, onClose }) {
  const [password, setPassword] = useState("")
  const [secretKey, setKey]     = useState("")
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)

  const handle = async () => {
    setError(""); setLoading(true)
    const { ok, data } = await adminFetch("/admin-auth/owner/reauth", {
      method: "POST", body: JSON.stringify({ password, secretKey }),
    })
    setLoading(false)
    if (!ok) { setError(data.message || "Re-auth failed."); return }
    onSuccess(data.reAuthToken)
  }

  return (
    <Modal title="Re-authentication Required" onClose={onClose} width={400}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Alert type="warn">Critical action. Re-enter your credentials to proceed. Expires in 5 minutes.</Alert>
        <Input label="Password"         type="password" value={password}  onChange={setPassword} placeholder="Your password" />
        <Input label="Owner Secret Key" type="password" value={secretKey} onChange={setKey}      placeholder="Your secret key" mono />
        {error && <Alert type="error">{error}</Alert>}
        <Btn onClick={handle} disabled={loading || !password || !secretKey} fullWidth>
          {loading ? "Verifying..." : "Confirm Identity"}
        </Btn>
      </div>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD TAB
// ─────────────────────────────────────────────────────────────────────────────

function Spark({ values, color = "#d7b982" }) {
  const w = 120, h = 40, max = Math.max(1, ...values)
  const x = i => 2 + (i * (w - 4)) / Math.max(1, values.length - 1), y = v => h - 5 - (v / max) * (h - 10)
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="ad-spark" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L${x(values.length - 1)},${h} L${x(0)},${h} Z`} fill={color} opacity=".14" />
      <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
const weekDelta = vals => { const before = vals.slice(0, 7).reduce((t, v) => t + v, 0), now = vals.slice(7).reduce((t, v) => t + v, 0); return before === 0 ? (now > 0 ? 100 : 0) : Math.round(((now - before) / before) * 100) }
const when = iso => { const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago` }
const MIX = [["escrow_held", "In escrow", "#d7b982"], ["release_pending", "Releasing", "#58a9e0"], ["released", "Paid out", "#4fbf8a"], ["pending", "Awaiting payment", "#f0b45c"]]

function DashboardTab({ go, alerts = [] }) {
  const [data, setData]       = useState(null)
  const [trends, setTrends]   = useState(null)
  const [waiting, setWaiting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [metric, setMetric]   = useState("volume")

  useEffect(() => {
    let live = true
    Promise.all([adminFetch("/admin/dashboard"), adminFetch("/admin/dashboard/trends"), adminFetch("/admin/riders/review")]).then(([d, t, r]) => {
      if (!live) return
      setData(d.data); setTrends(t.ok ? t.data : null); setWaiting(r.ok && Array.isArray(r.data) ? r.data.filter(x => x.photoReviewStatus !== "rejected").length : null); setLoading(false)
    })
    return () => { live = false }
  }, [])

  if (loading) return <LoadingState />
  if (!data)   return <EmptyState message="Could not load dashboard." />

  const days = trends?.days || []
  const series = key => days.map(d => d[key])
  const kpis = [
    { label: "Sales volume · 14 days", value: fmtGHS(series("volume").reduce((t, v) => t + v, 0)), vals: series("volume"), color: "#d7b982", icon: "wallet" },
    { label: "Orders · 14 days", value: series("orders").reduce((t, v) => t + v, 0).toLocaleString(), vals: series("orders"), color: "#58a9e0", icon: "bag" },
    { label: "New users · 14 days", value: series("signups").reduce((t, v) => t + v, 0).toLocaleString(), vals: series("signups"), color: "#4fbf8a", icon: "user" },
    { label: "Held in escrow", value: fmtGHS(data.escrowHeld), vals: null, color: "#f0b45c", icon: "shield", sub: `${data.escrowOrders ?? 0} orders waiting for delivery` },
  ]
  const actions = [
    { label: "Riders to review", n: waiting, icon: "bike", tab: "riders" },
    { label: "Payouts releasing", n: data.releasePendingOrders, icon: "clock", tab: "orders" },
    { label: "Refunds pending", n: data.refundPendingOrders, icon: "alert", tab: "orders" },
    { label: "Failed payments", n: data.failedOrders, icon: "alert", tab: "orders" },
    { label: "Deliveries in progress", n: data.activeDeliveries, icon: "truck", tab: "deliveries" },
  ]
  const mix = trends?.mix || {}
  const parts = MIX.map(([k, label, color]) => ({ label, color, value: mix[k] || 0 }))
  const orderTotal = parts.reduce((t, p) => t + p.value, 0)
  const points = days.map(d => ({ label: new Date(d.date + "T00:00:00").toLocaleDateString([], { day: "numeric", month: "short" }), value: d[metric] }))
  const formats = { volume: fmtGHS, orders: v => `${v} orders`, signups: v => `${v} signups` }

  return (
    <div className="ad-scope ad-dash">
      <section className="ad-kpis">
        {kpis.map(k => {
          const d = k.vals ? weekDelta(k.vals) : null
          return (
            <div key={k.label} className="ad-kpi" style={{ "--k": k.color }}>
              <div className="top"><span className="ic"><AIcon name={k.icon} size={18} /></span>{d != null && <span className={`delta ${d >= 0 ? "up" : "down"}`}>{d >= 0 ? "▲" : "▼"} {Math.abs(d)}%</span>}</div>
              <small>{k.label}</small><b>{k.value}</b>
              {k.vals ? <Spark values={k.vals} color={k.color} /> : <span className="sub">{k.sub}</span>}
            </div>
          )
        })}
      </section>

      <section className="ad-quick">
        {actions.map(a => (
          <button key={a.label} type="button" className={a.n > 0 ? "hot" : ""} onClick={() => go?.(a.tab)}>
            <span className="ic"><AIcon name={a.icon} size={19} /></span>
            <span className="tx"><b>{a.n == null ? "·" : a.n}</b><small>{a.label}</small></span>
            <AIcon name={a.n > 0 ? "arrow" : "check"} size={16} />
          </button>
        ))}
      </section>

      {alerts.length > 0 && (
        <section className="ad-panel ad-priority-panel">
          <header>
            <div><h3>Priority alerts</h3><p>{alerts.length} live items requiring attention</p></div>
            <button type="button" className="ad-text-action" onClick={() => go?.("alerts")}>Open alert centre <AIcon name="arrow" size={14} /></button>
          </header>
          <div className="ad-priority-list">
            {alerts.slice(0, 4).map(item => (
              <button type="button" key={item.id} className={`ad-priority-item ${item.severity || "info"}`} onClick={() => go?.(item.tab || "alerts")}>
                <span className="ad-priority-mark"><AIcon name={item.severity === "critical" ? "alert" : item.severity === "warning" ? "clock" : "info"} size={16} /></span>
                <span className="ad-priority-copy"><b>{item.title}</b><small>{item.detail}</small></span>
                <time>{when(item.at)}</time>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="ad-grid">
        <div className="ad-panel wide">
          <header><div><h3>Platform activity</h3><p>Last 14 days, day by day</p></div>
            <div className="ad-seg" role="tablist">{[["volume", "Sales"], ["orders", "Orders"], ["signups", "Signups"]].map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={metric === id} className={metric === id ? "on" : ""} onClick={() => setMetric(id)}>{label}</button>)}</div></header>
          {days.length ? <AreaChart points={points} height={190} format={formats[metric]} /> : <p className="ad-empty">Trend data is not available yet.</p>}
        </div>
        <div className="ad-panel">
          <header><div><h3>Order pipeline</h3><p>Where every order stands</p></div></header>
          <Donut parts={parts} center={{ value: orderTotal, label: "orders" }} />
        </div>
      </section>

      <section className="ad-grid3">
        <div className="ad-panel"><header><div><h3>Top sellers</h3><p>By sales volume</p></div></header>
          {trends?.topSellers?.length ? <Bars rows={trends.topSellers.map(s => ({ label: s.name, value: s.volume }))} format={fmtGHS} /> : <p className="ad-empty">No sales yet.</p>}</div>
        <div className="ad-panel"><header><div><h3>Listings by category</h3><p>What people are selling</p></div></header>
          {trends?.categories?.length ? <Bars rows={trends.categories.map(c => ({ label: c.name, value: c.count }))} format={v => `${v}`} /> : <p className="ad-empty">No listings yet.</p>}</div>
        <div className="ad-panel"><header><div><h3>Live activity</h3><p>The latest on the platform</p></div></header>
          {trends?.recent?.length ? <ul className="ad-feed">{trends.recent.map((e, i) => <li key={i}><span className={`dot ${e.type}`}><AIcon name={e.type === "order" ? "bag" : "user"} size={14} /></span><div><b>{e.title}</b><span>{e.detail}</span></div><time>{when(e.at)}</time></li>)}</ul> : <p className="ad-empty">Nothing yet.</p>}</div>
      </section>

      <section className="ad-totals">
        {[["Users", data.users], ["Listings", data.listings], ["Orders", data.orders], ["Riders", data.riders], ["Completed", data.completedOrders]].map(([l, v]) => <div key={l}><b>{Number(v || 0).toLocaleString()}</b><small>{l}</small></div>)}
        <div><b>{fmtGHS(data.totalVolume)}</b><small>Lifetime GMV</small></div>
        <div><b>{fmtGHS(data.revenue)}</b><small>Platform revenue</small></div>
      </section>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN ALERT CENTRE
// Alerts are derived from live operational records; seen state is stored per
// admin/browser. This does not pretend to be a push-notification service.
// ─────────────────────────────────────────────────────────────────────────────

function AlertsTab({ alerts = [], activity = [], loading, error, updatedAt, onRefresh, readIds = [], onRead, onReadAll, go }) {
  const [filter, setFilter] = useState("all")
  const visible = alerts.filter(item => filter === "all" || item.severity === filter)
  const unread = alerts.filter(item => !readIds.includes(item.id)).length
  const counts = {
    critical: alerts.filter(item => item.severity === "critical").length,
    warning: alerts.filter(item => item.severity === "warning").length,
    info: alerts.filter(item => item.severity === "info").length,
  }
  return (
    <div className="ad-scope ad-alerts ad-dash">
      <section className="ad-alert-overview">
        <div className="ad-alert-intro">
          <div><span className="ad-eyebrow">OPERATIONS SIGNALS</span><h2>Notification centre</h2><p>Live exceptions and important administrative activity gathered from the marketplace.</p></div>
          <div className="ad-alert-actions">
            <span className="ad-refresh-stamp">{updatedAt ? `Updated ${when(updatedAt)}` : "Waiting for first refresh"}</span>
            <button type="button" className="ad-outline-btn" onClick={onRefresh} disabled={loading}><AIcon name="refresh" size={15} /> {loading ? "Refreshing…" : "Refresh"}</button>
            <button type="button" className="ad-gold-btn" onClick={onReadAll} disabled={!unread}>Mark all seen</button>
          </div>
        </div>
        <div className="ad-alert-stat-grid">
          <div className="ad-alert-stat critical"><small>Critical</small><b>{counts.critical}</b><span>Needs immediate review</span></div>
          <div className="ad-alert-stat warning"><small>Warnings</small><b>{counts.warning}</b><span>Requires attention</span></div>
          <div className="ad-alert-stat info"><small>Information</small><b>{counts.info}</b><span>Operational updates</span></div>
          <div className="ad-alert-stat unread"><small>Unread</small><b>{unread}</b><span>Not yet marked seen</span></div>
        </div>
      </section>

      {error && <Alert type="error">{error}</Alert>}
      <section className="ad-grid">
        <div className="ad-panel">
          <header><div><h3>Live alerts</h3><p>Generated from unresolved operational conditions</p></div>
            <div className="ad-seg" role="group" aria-label="Filter alerts">
              {[["all", "All"], ["critical", "Critical"], ["warning", "Warnings"], ["info", "Info"]].map(([id, label]) => <button key={id} type="button" className={filter === id ? "on" : ""} onClick={() => setFilter(id)}>{label}</button>)}
            </div>
          </header>
          {loading && !alerts.length ? <LoadingState /> : visible.length ? (
            <div className="ad-alert-list">
              {visible.map(item => {
                const seen = readIds.includes(item.id)
                return <article key={item.id} className={`ad-alert-row ${item.severity || "info"} ${seen ? "seen" : "unseen"}`}>
                  <span className="ad-alert-icon"><AIcon name={item.severity === "critical" ? "alert" : item.severity === "warning" ? "clock" : "info"} size={17} /></span>
                  <div className="ad-alert-body"><div className="ad-alert-heading"><b>{item.title}</b><span className={`ad-severity ${item.severity || "info"}`}>{item.severity || "info"}</span>{!seen && <i>NEW</i>}</div><p>{item.detail}</p><small>{item.at ? `${fmt(item.at)} · ` : ""}{item.source || "Marketplace operations"}</small></div>
                  <div className="ad-alert-controls">
                    {!seen && <button type="button" onClick={() => onRead(item.id)}>Mark seen</button>}
                    {item.tab && <button type="button" onClick={() => { onRead(item.id); go(item.tab) }}>Review <AIcon name="arrow" size={13} /></button>}
                  </div>
                </article>
              })}
            </div>
          ) : <p className="ad-empty">{alerts.length ? "No alerts match this filter." : "No active alerts. The operational queue is clear."}</p>}
        </div>
        <div className="ad-panel">
          <header><div><h3>Recent admin activity</h3><p>Latest recorded administrative actions</p></div></header>
          {activity.length ? <ul className="ad-history-list">{activity.map((entry, index) => <li key={entry.id || index}><span className="ad-history-dot"><AIcon name="clock" size={14} /></span><div><b>{entry.title}</b><small>{entry.detail}</small><time>{entry.at ? when(entry.at) : "—"}</time></div></li>)}</ul> : <p className="ad-empty">Administrative activity history is unavailable for this account or has no recent entries.</p>}
          <p className="ad-history-note">Seen status is saved in this browser for this admin account. Operational alerts remain active until the underlying issue is resolved.</p>
        </div>
      </section>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// USERS TAB
// ─────────────────────────────────────────────────────────────────────────────

const canEdit = () => ["owner", "super_admin"].includes(getAdminUser()?.tier)

function EditModal({ title, fields, initial, endpoint, onClose, onSaved }) {
  const [form, setForm]   = useState(initial)
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState("")
  const save = async () => {
    setBusy(true); setError("")
    const { ok, data } = await adminFetch(endpoint, { method: "PUT", body: JSON.stringify(form) })
    setBusy(false)
    if (!ok) { setError(data?.message || "Could not save the changes."); return }
    onSaved(data)
  }
  return (
    <Modal title={title} onClose={onClose} width={520}>
      <div style={{ display: "grid", gap: 14 }}>
        {fields.map(f => (
          <label key={f.key} style={{ display: "grid", gap: 7, color: C.textMid, fontSize: 11.5, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase" }}>
            {f.label}
            {f.multiline
              ? <textarea className="ad-input" rows={4} value={form[f.key] ?? ""} onChange={e => setForm(v => ({ ...v, [f.key]: e.target.value }))} style={{ background: C.surface2, border: `1.5px solid ${C.border2}`, color: C.text, padding: "12px 15px", borderRadius: 12, fontSize: 14, fontFamily: "inherit", resize: "vertical", outline: "none" }} />
              : <input className="ad-input" type={f.type || "text"} value={form[f.key] ?? ""} onChange={e => setForm(v => ({ ...v, [f.key]: e.target.value }))} style={{ background: C.surface2, border: `1.5px solid ${C.border2}`, color: C.text, padding: "12px 15px", borderRadius: 12, fontSize: 14, fontFamily: "inherit", outline: "none", textTransform: "none", letterSpacing: 0, fontWeight: 500 }} />}
          </label>
        ))}
        {error && <Alert type="error">{error}</Alert>}
        <Alert type="info">Every edit is saved to the audit log with the old and new values.</Alert>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn disabled={busy} onClick={save}>{busy ? "Saving..." : "Save changes"}</Btn>
        </div>
      </div>
    </Modal>
  )
}

function UsersTab() {
  const [users, setUsers]     = useState([])
  const [total, setTotal]     = useState(0)
  const [page, setPage]       = useState(1)
  const [pages, setPages]     = useState(1)
  const [search, setSearch]   = useState("")
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [editing, setEditing] = useState(null)

  const load = useCallback(async (p = 1, q = search) => {
    setLoading(true)
    const { data } = await adminFetch(`/admin/users?page=${p}&search=${encodeURIComponent(q)}&limit=30`)
    setUsers(data.users || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setLoading(false)
  }, [search])

  useEffect(() => { load(1) }, [])

  const suspend   = async u => { await adminFetch(`/admin/users/${u._id}/suspend`,   { method: "PUT", body: JSON.stringify({ reason: "Suspended by admin" }) }); load(page) }
  const reinstate = async u => { await adminFetch(`/admin/users/${u._id}/reinstate`,  { method: "PUT" }); load(page) }

  const removeUser = async u => {
    const reason = window.prompt(`Reason for removing ${u.name} (at least 10 characters):`)
    if (!reason) return
    const {ok,data} = await adminFetch(`/admin-moderation/users/${u._id}/remove`, {method:"POST",body:JSON.stringify({reason})})
    if (!ok) { window.alert(data.message || "Removal blocked"); return }
    window.alert(data.message); load(page)
  }

  const columns = [
    { key: "name",       label: "Name",       render: u => <span style={{ color: C.text, fontWeight: 600 }}>{u.name}</span> },
    { key: "email",      label: "Email",      render: u => <span style={{ color: C.textMid, fontSize: 12 }}>{u.email}</span> },
    { key: "university", label: "University", render: u => u.university || "—" },
    { key: "status",     label: "Status",     render: u => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={u.status || "Active"} />{u.status || "Active"}</span> },
    { key: "createdAt",  label: "Joined",     render: u => fmt(u.createdAt) },
    { key: "actions",    label: "",           render: u => (
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {canEdit() && <Btn size="sm" variant="ghost" onClick={() => setEditing(u)}><AIcon name="edit" size={13} /> Edit</Btn>}
        <Btn size="sm" variant="danger" onClick={() => removeUser(u)}>Remove account</Btn>
        {u.status === "Suspended"
          ? <Btn size="sm" variant="success" onClick={() => setConfirm({ action: "reinstate", user: u })}>Reinstate</Btn>
          : <Btn size="sm" variant="danger"  onClick={() => setConfirm({ action: "suspend",   user: u })}>Suspend</Btn>}
      </div>
    )},
  ]

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <SectionTitle>Users <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total})</span></SectionTitle>
        <SearchBar value={search} onChange={setSearch} onSearch={() => load(1, search)} placeholder="Search name or email..." />
      </div>
      {loading ? <LoadingState /> : <Table columns={columns} rows={users} empty="No users found." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
      {editing && <EditModal title={`Edit ${editing.name}`} endpoint={`/admin/users/${editing._id}`} initial={{ name: editing.name || "", phone: editing.phone || "", university: editing.university || "" }} fields={[{ key: "name", label: "Full name" }, { key: "phone", label: "Phone", type: "tel" }, { key: "university", label: "University" }]} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(page) }} />}
      {confirm && (
        <Modal title={confirm.action === "suspend" ? "Suspend User" : "Reinstate User"} onClose={() => setConfirm(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <p style={{ color: C.textMid, fontSize: 13, margin: 0 }}>
              {confirm.action === "suspend"
                ? `Suspend ${confirm.user.name}? They will lose access to their account.`
                : `Reinstate ${confirm.user.name}?`}
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Cancel</Btn>
              <Btn variant={confirm.action === "suspend" ? "danger" : "success"} onClick={async () => {
                confirm.action === "suspend" ? await suspend(confirm.user) : await reinstate(confirm.user)
                setConfirm(null)
              }}>{confirm.action === "suspend" ? "Suspend" : "Reinstate"}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// LISTINGS TAB
// ─────────────────────────────────────────────────────────────────────────────

function ListingsTab() {
  const [listings, setListings] = useState([])
  const [total, setTotal]       = useState(0)
  const [page, setPage]         = useState(1)
  const [pages, setPages]       = useState(1)
  const [search, setSearch]     = useState("")
  const [loading, setLoading]   = useState(false)
  const [confirm, setConfirm]   = useState(null)
  const [removalReason, setRemovalReason] = useState("")
  const [actionError, setActionError] = useState("")
  const [editing, setEditing]   = useState(null)

  const load = useCallback(async (p = 1, q = search) => {
    setLoading(true)
    const { data } = await adminFetch(`/admin/listings?page=${p}&search=${encodeURIComponent(q)}&limit=30`)
    setListings(data.listings || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setLoading(false)
  }, [search])

  useEffect(() => { load(1) }, [])

  const flag   = async l => { await adminFetch(`/admin/listings/${l._id}/flag`, { method: "PUT" }); load(page) }
  const remove = async l => {
    setActionError("")
    if(removalReason.trim().length<10){setActionError("Enter a specific reason (at least 10 characters).");return false}
    const {ok,data}=await adminFetch(`/admin-moderation/listings/${l._id}/remove`, { method: "POST", body: JSON.stringify({reason: removalReason.trim()}) })
    if(!ok){setActionError(data.message||"Removal failed");return false}
    await load(page);return true
  }

  const columns = [
    { key: "image",    label: "",         render: l => l.image ? <img src={l.image} alt={l.title} style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 4 }} /> : <div style={{ width: 36, height: 36, background: C.surface2, borderRadius: 4 }} /> },
    { key: "title",    label: "Title",    render: l => <span style={{ color: C.text, fontWeight: 600 }}>{l.title}</span>, wrap: true },
    { key: "category", label: "Category" },
    { key: "seller",   label: "Seller",   render: l => l.seller?.name || "—" },
    { key: "price",    label: "Price",    render: l => l.price ? fmtGHS(l.price) : l.dailyRate ? `${fmtGHS(l.dailyRate)}/day` : "—" },
    { key: "status",   label: "Status",   render: l => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={l.status || "Active"} />{l.status || "Active"}</span> },
    { key: "actions",  label: "",         render: l => (
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {canEdit() && <Btn size="sm" variant="ghost" onClick={() => setEditing(l)}><AIcon name="edit" size={13} /> Edit</Btn>}
        {l.status !== "Flagged" && <Btn size="sm" variant="ghost" onClick={() => setConfirm({ action: "flag", listing: l })}>Flag</Btn>}
        <Btn size="sm" variant="danger" onClick={() => {setRemovalReason("");setActionError("");setConfirm({ action: "remove", listing: l })}}>Remove</Btn>
      </div>
    )},
  ]

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <SectionTitle>Listings <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total})</span></SectionTitle>
        <SearchBar value={search} onChange={setSearch} onSearch={() => load(1, search)} placeholder="Search title or category..." />
      </div>
      {loading ? <LoadingState /> : <Table columns={columns} rows={listings} empty="No listings found." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
      {editing && <EditModal title={`Edit listing`} endpoint={`/admin/listings/${editing._id}`}
        initial={{ title: editing.title || "", category: editing.category || "", desc: editing.desc || "", ...(editing.type === "rent" ? { dailyRate: editing.dailyRate ?? "", maxDays: editing.maxDays ?? "" } : { price: editing.price ?? "" }), ...(editing.type === "product" ? { condition: editing.condition || "" } : {}) }}
        fields={[{ key: "title", label: "Title" }, { key: "category", label: "Category" }, { key: "desc", label: "Description", multiline: true }, ...(editing.type === "rent" ? [{ key: "dailyRate", label: "Daily rate (GH₵)", type: "number" }, { key: "maxDays", label: "Max days", type: "number" }] : [{ key: "price", label: "Price (GH₵)", type: "number" }]), ...(editing.type === "product" ? [{ key: "condition", label: "Condition" }] : [])]}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(page) }} />}
      {confirm && (
        <Modal title={confirm.action === "flag" ? "Flag Listing" : "Remove Listing"} onClose={() => setConfirm(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <p style={{ color: C.textMid, fontSize: 13, margin: 0 }}>
              {confirm.action === "flag"
                ? `Flag "${confirm.listing.title}"? It will be marked for review.`
                : `Withdraw "${confirm.listing.title}" from public view? Its transaction history is preserved and an Owner may restore it.`}
            </p>
            {confirm.action === "remove" && <label style={{display:"grid",gap:7,color:C.textMid,fontSize:12}}>Reason for removal (required)
              <textarea value={removalReason} onChange={e=>setRemovalReason(e.target.value)} rows={3} maxLength={1000} placeholder="Explain the policy violation or moderation decision" style={{background:C.surface2,color:C.text,border:`1px solid ${C.border2}`,borderRadius:9,padding:12,resize:"vertical"}} />
            </label>}
            {actionError && <Alert type="error">{actionError}</Alert>}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={async () => {
                if(confirm.action === "flag") { await flag(confirm.listing);setConfirm(null) }
                else if(await remove(confirm.listing))setConfirm(null)
              }}>{confirm.action === "flag" ? "Flag" : "Withdraw listing"}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ORDERS TAB
// ─────────────────────────────────────────────────────────────────────────────

function OrdersTab() {
  const [orders, setOrders]   = useState([])
  const [total, setTotal]     = useState(0)
  const [page, setPage]       = useState(1)
  const [pages, setPages]     = useState(1)
  const [search, setSearch]   = useState("")
  const [status, setStatus]   = useState("")
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [msg, setMsg]         = useState("")

  const load = useCallback(async (p = 1) => {
    setLoading(true)
    const { data } = await adminFetch(`/admin/orders?page=${p}&limit=30&search=${encodeURIComponent(search)}&status=${status}`)
    setOrders(data.orders || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setLoading(false)
  }, [search, status])

  useEffect(() => { load(1) }, [status])

  const doAction = async (action, order) => {
    const path = action === "release" ? `/admin/orders/${order._id}/release` : `/admin/orders/${order._id}/refund`
    const { ok, data } = await adminFetch(path, { method: "PUT", body: JSON.stringify({ reason: "Admin action" }) })
    if (ok) { setMsg(data.message); load(page) }
    setConfirm(null)
  }

  const columns = [
    { key: "localOrderId", label: "Order ID",  render: o => <span style={{ fontFamily: "monospace", color: C.gold, fontSize: 12 }}>{o.localOrderId || o._id?.slice(-8)}</span> },
    { key: "buyer",        label: "Buyer",      render: o => o.buyer?.name || o.payerName || "Guest" },
    { key: "seller",       label: "Seller",     render: o => o.seller?.name || "—" },
    { key: "amount",       label: "Amount",     render: o => <span style={{ color: C.gold, fontWeight: 700 }}>{fmtGHS(o.amount)}</span> },
    { key: "status",       label: "Status",     render: o => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={o.status} />{o.status}</span> },
    { key: "createdAt",    label: "Date",       render: o => fmt(o.createdAt) },
    { key: "actions",      label: "",           render: o => (
      <div style={{ display: "flex", gap: 6 }}>
        {(o.status === "In Escrow" || o.status === "Pending Confirmation") && (
          <>
            <Btn size="sm" variant="success" onClick={() => setConfirm({ action: "release", order: o })}>Release</Btn>
            <Btn size="sm" variant="danger"  onClick={() => setConfirm({ action: "refund",  order: o })}>Refund</Btn>
          </>
        )}
      </div>
    )},
  ]

  const statuses = ["", "In Escrow", "Pending Confirmation", "Completed", "Refunded", "Cancelled"]

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <SectionTitle>Orders <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total})</span></SectionTitle>
        <select value={status} onChange={e => setStatus(e.target.value)}
          style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none", fontFamily: "inherit" }}>
          {statuses.map(s => <option key={s} value={s}>{s || "All Statuses"}</option>)}
        </select>
        <SearchBar value={search} onChange={setSearch} onSearch={() => load(1)} placeholder="Search by Order ID..." />
      </div>
      {msg && <div style={{ marginBottom: 16 }}><Alert type="success">{msg}</Alert></div>}
      {loading ? <LoadingState /> : <Table columns={columns} rows={orders} empty="No orders found." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
      {confirm && (
        <Modal title={confirm.action === "release" ? "Release Payment" : "Issue Refund"} onClose={() => setConfirm(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Alert type={confirm.action === "release" ? "info" : "warn"}>
              {confirm.action === "release"
                ? `Release ${fmtGHS(confirm.order.amount)} to the seller?`
                : `Refund ${fmtGHS(confirm.order.amount)} to buyer? This cannot be undone.`}
            </Alert>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Cancel</Btn>
              <Btn variant={confirm.action === "release" ? "success" : "danger"} onClick={() => doAction(confirm.action, confirm.order)}>
                {confirm.action === "release" ? "Release Payment" : "Issue Refund"}
              </Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// RIDERS TAB
// ─────────────────────────────────────────────────────────────────────────────

// Identity review: the admin looks at the rider's photo and details, then approves, rejects or revokes.
function RiderReviewModal({ rider, onClose, onDone }) {
  const [asTest, setAsTest] = useState(Boolean(rider.isTestRider))
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const decide = async (kind) => {
    const body = { decision: kind, ...(kind === "approve" ? { isTestRider: asTest } : {}) }
    if (kind !== "approve" && !window.confirm(kind === "reject" ? `Reject ${rider.name}'s identity? They will not be able to take jobs.` : `Revoke ${rider.name}'s approval? They will go offline and stop receiving jobs.`)) return
    setBusy(kind); setError("")
    const { ok, data } = await adminFetch(`/admin/riders/${rider._id}/review`, { method: "PUT", body: JSON.stringify(body) })
    setBusy("")
    if (!ok) { setError(data?.message || "Could not update this rider."); return }
    onDone()
  }
  const row = (label, value) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, padding: "7px 0", borderBottom: `1px solid ${C.border}` }}><span style={{ color: C.textDim }}>{label}</span><span style={{ color: C.text, fontWeight: 600, textAlign: "right", wordBreak: "break-word" }}>{value || "-"}</span></div>
  const approved = rider.photoReviewStatus === "approved" && rider.isApproved
  return (
    <Modal title="Rider identity review" onClose={onClose} width={520}>
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ borderRadius: 14, overflow: "hidden", background: "#000", border: `1px solid ${C.border}`, display: "grid", placeItems: "center", minHeight: 220 }}>
          {rider.photoUrl ? <a href={rider.photoUrl} target="_blank" rel="noopener noreferrer" title="Open full size"><img src={rider.photoUrl} alt={`${rider.name}'s submitted photo`} style={{ display: "block", maxWidth: "100%", maxHeight: 360, objectFit: "contain" }} /></a>
            : <span style={{ color: C.textDim, fontSize: 13, padding: 40 }}>No photo uploaded</span>}
        </div>
        <div>
          {row("Name", rider.name)}{row("Phone", rider.phone)}{row("Email", rider.email)}{row("University", rider.university)}{row("Vehicle", rider.vehicle)}
          {row("Applied", rider.createdAt ? new Date(rider.createdAt).toLocaleString("en-GH") : "")}
          {row("Photo status", rider.photoReviewStatus)}{row("Approved to ride", rider.isApproved ? "Yes" : "No")}
        </div>
        <Alert type="info">Check that the face is clear, matches the person you expect, and is not a screenshot or a photo of a photo. Tap the photo to open it full size.</Alert>
        <label style={{ display: "flex", gap: 10, alignItems: "center", color: C.textMid, fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={asTest} onChange={e => setAsTest(e.target.checked)} /> Make this a TEST rider (sees Testing Mode jobs only)
        </label>
        {error && <Alert type="error">{error}</Alert>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {!approved && <Btn variant="success" disabled={Boolean(busy) || !rider.photoUrl} onClick={() => decide("approve")}>{busy === "approve" ? "Approving..." : "Approve rider"}</Btn>}
          {!approved && rider.photoReviewStatus !== "rejected" && <Btn variant="danger" disabled={Boolean(busy)} onClick={() => decide("reject")}>{busy === "reject" ? "Rejecting..." : "Reject"}</Btn>}
          {approved && <Btn variant="danger" disabled={Boolean(busy)} onClick={() => decide("revoke")}>{busy === "revoke" ? "Revoking..." : "Revoke approval"}</Btn>}
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
        </div>
      </div>
    </Modal>
  )
}

function RidersTab() {
  const [riders, setRiders]   = useState([])
  const [total, setTotal]     = useState(0)
  const [page, setPage]       = useState(1)
  const [pages, setPages]     = useState(1)
  const [search, setSearch]   = useState("")
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState([])
  const [reviewing, setReviewing] = useState(null)

  const load = useCallback(async (p = 1, q = search) => {
    setLoading(true)
    const [list, review] = await Promise.all([adminFetch(`/admin/riders?page=${p}&search=${encodeURIComponent(q)}&limit=30`), adminFetch("/admin/riders/review")])
    const data = list.data
    setRiders(data.riders || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setWaiting(Array.isArray(review.data) ? review.data.filter(r => r.photoReviewStatus !== "rejected") : [])
    setLoading(false)
  }, [search])

  useEffect(() => { load(1) }, [])

  const toggle = async rider => {
    const path = rider.isActive ? `/admin/riders/${rider._id}/deactivate` : `/admin/riders/${rider._id}/activate`
    await adminFetch(path, { method: "PUT" })
    load(page)
  }

  const toggleTest = async rider => {
    const next = !rider.isTestRider
    if (!window.confirm(next ? `Make ${rider.name} a TEST rider? They will only see Testing Mode jobs and will be set offline.` : `Make ${rider.name} a real rider again? They will only see live jobs and will be set offline.`)) return
    const { ok, data } = await adminFetch(`/admin/riders/${rider._id}/test-mode`, { method: "PUT", body: JSON.stringify({ isTestRider: next }) })
    if (!ok) window.alert(data?.message || "Could not change rider mode.")
    load(page)
  }

  const columns = [
    { key: "name",            label: "Name",       render: r => <span style={{ color: C.text, fontWeight: 600 }}>{r.name}{r.isTestRider && <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 800, letterSpacing: "0.12em", padding: "2px 7px", borderRadius: 999, background: C.gold, color: "#1a140e" }}>TEST</span>}</span> },
    { key: "phone",           label: "Phone" },
    { key: "vehicle",         label: "Vehicle" },
    { key: "totalDeliveries", label: "Deliveries", render: r => r.totalDeliveries || 0 },
    { key: "totalEarned",     label: "Earned",     render: r => fmtGHS(r.totalEarned) },
    { key: "status",          label: "Status",     render: r => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={r.isActive ? "Active" : "Suspended"} />{r.isActive ? "Active" : "Inactive"}</span> },
    { key: "identity",        label: "Identity",   render: r => r.isApproved && r.photoReviewStatus === "approved" ? <Badge label="Verified" color={C.green} dim={C.greenDim} /> : r.photoReviewStatus === "rejected" ? <Badge label="Rejected" color={C.red} dim={C.redDim} /> : <Badge label="Needs review" color={C.gold} dim={C.goldDim} /> },
    { key: "actions",         label: "",           render: r => <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Btn size="sm" variant={r.isApproved && r.photoReviewStatus === "approved" ? "ghost" : "primary"} onClick={() => setReviewing(r)}>{r.isApproved && r.photoReviewStatus === "approved" ? "View ID" : "Review ID"}</Btn><Btn size="sm" variant={r.isActive ? "danger" : "success"} onClick={() => toggle(r)}>{r.isActive ? "Deactivate" : "Activate"}</Btn><Btn size="sm" onClick={() => toggleTest(r)}>{r.isTestRider ? "Make real rider" : "Make test rider"}</Btn></span> },
  ]

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <SectionTitle>Riders <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total})</span></SectionTitle>
        <SearchBar value={search} onChange={setSearch} onSearch={() => load(1, search)} placeholder="Search name or phone..." />
      </div>
      {waiting.length > 0 && (
        <div style={{ marginBottom: 24, padding: 18, border: `1px solid ${C.gold}55`, background: `${C.gold}0d`, borderRadius: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <span style={{ fontWeight: 800, color: C.text, fontSize: 15 }}>Waiting for identity review</span><Badge label={String(waiting.length)} color={C.gold} dim={C.goldDim} />
            <span style={{ color: C.textDim, fontSize: 12 }}>Riders cannot take jobs until you approve their photo.</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))", gap: 12 }}>
            {waiting.map(r => (
              <button key={r._id} type="button" onClick={() => setReviewing(r)} style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", padding: 12, borderRadius: 12, background: C.surface, border: `1px solid ${C.border}`, color: C.text, cursor: "pointer" }}>
                <span style={{ width: 52, height: 52, borderRadius: 12, overflow: "hidden", background: "#000", display: "grid", placeItems: "center", flexShrink: 0, color: C.textDim, fontSize: 11 }}>{r.photoUrl ? <img src={r.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "No photo"}</span>
                <span style={{ minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{r.name}</span><span style={{ display: "block", color: C.textDim, fontSize: 12 }}>{r.phone} · {r.vehicle}</span><span style={{ display: "block", color: C.gold, fontSize: 12, fontWeight: 700, marginTop: 2 }}>Review identity →</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {loading ? <LoadingState /> : <Table columns={columns} rows={riders} empty="No riders found." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
      {reviewing && <RiderReviewModal rider={reviewing} onClose={() => setReviewing(null)} onDone={() => { setReviewing(null); load(page) }} />}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// DELIVERIES TAB
// ─────────────────────────────────────────────────────────────────────────────

function DeliveriesTab() {
  const [deliveries, setDeliveries] = useState([])
  const [total, setTotal]           = useState(0)
  const [page, setPage]             = useState(1)
  const [pages, setPages]           = useState(1)
  const [status, setStatus]         = useState("")
  const [loading, setLoading]       = useState(false)

  const load = useCallback(async (p = 1) => {
    setLoading(true)
    const { data } = await adminFetch(`/admin/deliveries?page=${p}&limit=30&status=${status}`)
    setDeliveries(data.deliveries || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setLoading(false)
  }, [status])

  useEffect(() => { load(1) }, [status])

  const statuses = ["", "pending", "accepted", "picked_up", "delivered", "completed", "cancelled"]

  const columns = [
    { key: "localOrderId", label: "Order",    render: d => <span style={{ fontFamily: "monospace", color: C.gold, fontSize: 12 }}>{d.localOrderId || "—"}</span> },
    { key: "itemTitle",    label: "Item",     render: d => d.itemTitle || "—", wrap: true },
    { key: "rider",        label: "Rider",    render: d => d.rider?.name || "Unassigned" },
    { key: "distanceKm",   label: "Distance", render: d => d.distanceKm ? `${d.distanceKm} km` : "—" },
    { key: "deliveryFee",  label: "Fee",      render: d => fmtGHS(d.deliveryFee) },
    { key: "status",       label: "Status",   render: d => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={d.status} />{d.status}</span> },
    { key: "createdAt",    label: "Date",     render: d => fmt(d.createdAt) },
  ]

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <SectionTitle>Deliveries <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total})</span></SectionTitle>
        <select value={status} onChange={e => setStatus(e.target.value)}
          style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none", fontFamily: "inherit" }}>
          {statuses.map(s => <option key={s} value={s}>{s || "All Statuses"}</option>)}
        </select>
      </div>
      {loading ? <LoadingState /> : <Table columns={columns} rows={deliveries} empty="No deliveries found." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// FINANCE TAB
// ─────────────────────────────────────────────────────────────────────────────

function FinanceTab() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")

  const buildParams = () => {
    const params = new URLSearchParams()
    if (from) params.set("from", from)
    if (to) params.set("to", to)
    return params
  }

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const { ok, data } = await adminFetch(`/admin/financial-accounting/report?${buildParams()}`)
      if (!ok) throw new Error(data.message || "Could not load financial report.")
      setReport(data)
    } catch (err) {
      setError(err.message || "Could not load financial report.")
    } finally {
      setLoading(false)
    }
  }

  const download = async () => {
    setDownloading(true)
    setError("")
    try {
      const token = getAdminToken()
      const response = await fetch(`${API}/admin/financial-accounting/export?${buildParams()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.message || `Export failed (${response.status}).`)
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `silk-road-gh-financial-${from || "all-time"}-${to || "to-date"}.txt`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message || "Could not download financial export.")
    } finally {
      setDownloading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div>
        <SectionTitle>Financial Reports & Tax Records</SectionTitle>
        <p style={{ color: C.textMid, fontSize: 12, lineHeight: 1.6, margin: "8px 0 0" }}>
          Live financial records only. Seller proceeds and Silk Road commission are reported separately; test and simulated payments are excluded from live totals.
        </p>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", marginTop: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 11, color: C.textMid, fontWeight: 600 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)}
              style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none", fontFamily: "inherit" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 11, color: C.textMid, fontWeight: 600 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)}
              style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none", fontFamily: "inherit" }} />
          </div>
          <Btn onClick={load} disabled={loading || downloading}>{loading ? "Loading..." : "Apply"}</Btn>
          <Btn variant="ghost" onClick={() => { setFrom(""); setTo(""); setTimeout(() => { setLoading(true); adminFetch("/admin/financial-accounting/report").then(({ok,data}) => { if (ok) { setReport(data); setError("") } else setError(data.message || "Could not reset report.") }).catch(e => setError(e.message)).finally(() => setLoading(false)) }, 0) }}>Reset</Btn>
          <Btn variant="success" onClick={download} disabled={loading || downloading}>{downloading ? "Preparing TXT..." : "Download detailed TXT"}</Btn>
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {loading && <LoadingState />}

      {report && !loading && (
        <>
          <Alert type="info">This is an operational accounting export, not a filed tax return. VAT/levy and income-tax figures are deliberately not calculated until the applicable GRA treatment is confirmed. Reconcile actual provider fees and bank/MoMo settlements against source statements.</Alert>
          <div>
            <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, marginBottom: 16 }}>RELEASED LIVE TRANSACTIONS</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 185px), 1fr))", gap: 14 }}>
              <Stat label="Platform Commission" value={fmtGHS(report.summary?.totalRevenue)} accent={C.gold} />
              <Stat label="Released GMV" value={fmtGHS(report.summary?.totalVolume)} accent={C.green} />
              <Stat label="Seller Allocation" value={fmtGHS(report.summary?.totalSellerAllocation)} accent={C.blue} />
              <Stat label="Released Orders" value={report.summary?.totalOrders ?? 0} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 14 }}>
            <div style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ color: C.textDim, fontSize: 11 }}>TEST / SIMULATED RECORDS EXCLUDED</div>
              <div style={{ color: C.yellow, fontSize: 22, fontWeight: 800, marginTop: 8 }}>{report.excludedTest?.count ?? 0}</div>
              <div style={{ color: C.textMid, fontSize: 12 }}>Simulated amount: {fmtGHS(report.excludedTest?.amount)}</div>
            </div>
            <div style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ color: C.textDim, fontSize: 11 }}>AVERAGE RELEASED ORDER</div>
              <div style={{ color: C.text, fontSize: 22, fontWeight: 800, marginTop: 8 }}>{fmtGHS(report.summary?.avgOrderValue)}</div>
              <div style={{ color: C.textMid, fontSize: 12 }}>{report.liveOrderCount ?? 0} live orders in selected period</div>
            </div>
          </div>

          {report.byMethod?.length > 0 && (
            <div>
              <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, marginBottom: 16 }}>BY PAYMENT METHOD</div>
              <Table columns={[
                { key: "_id", label: "Method", render: r => r._id || "Unknown" },
                { key: "count", label: "Orders" },
                { key: "total", label: "GMV", render: r => fmtGHS(r.total) },
                { key: "commission", label: "Commission", render: r => fmtGHS(r.commission) },
              ]} rows={report.byMethod} />
            </div>
          )}

          {report.topSellers?.length > 0 && (
            <div>
              <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, marginBottom: 16 }}>TOP SELLERS</div>
              <Table columns={[
                { key: "sellerName", label: "Seller", render: r => <span style={{ color: C.text, fontWeight: 600 }}>{r.sellerName || "—"}</span> },
                { key: "orderCount", label: "Orders" },
                { key: "totalSales", label: "GMV", render: r => fmtGHS(r.totalSales) },
                { key: "totalEarnings", label: "Seller allocation", render: r => fmtGHS(r.totalEarnings) },
              ]} rows={report.topSellers} />
            </div>
          )}
          <div>
            <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, marginBottom: 10 }}>ACCOUNTING SAFEGUARDS</div>
            <ul style={{ color: C.textMid, fontSize: 12, lineHeight: 1.8, paddingLeft: 20, margin: 0 }}>
              {(report.accountingNotes || []).map((note, index) => <li key={index}>{note}</li>)}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// SECURITY TAB
// ─────────────────────────────────────────────────────────────────────────────

function SecurityTab() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminFetch("/admin/security/activity").then(({ data }) => { setData(data); setLoading(false) })
  }, [])

  if (loading) return <LoadingState />
  if (!data)   return <EmptyState message="Could not load security data." />

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      {data.suspicious?.length > 0 && (
        <div>
          <SectionTitle>Suspicious Activity</SectionTitle>
          <div style={{ marginTop: 8, marginBottom: 16 }}><Alert type="warn">Multiple orders from the same phone within 1 hour.</Alert></div>
          <Table columns={[
            { key: "_id",    label: "Phone",       render: r => <span style={{ fontFamily: "monospace", color: C.yellow }}>{r._id}</span> },
            { key: "count",  label: "Order Count", render: r => <span style={{ color: C.red, fontWeight: 700 }}>{r.count}</span> },
            { key: "orders", label: "Order IDs",   render: r => <span style={{ fontSize: 11, color: C.textMid }}>{r.orders?.join(", ")}</span>, wrap: true },
          ]} rows={data.suspicious} />
        </div>
      )}

      {data.suspendedUsers?.length > 0 && (
        <div>
          <SectionTitle>Suspended Users</SectionTitle>
          <Table columns={[
            { key: "name",        label: "Name",         render: u => <span style={{ color: C.text }}>{u.name}</span> },
            { key: "email",       label: "Email",        render: u => <span style={{ color: C.textMid, fontSize: 12 }}>{u.email}</span> },
            { key: "suspendedAt", label: "Suspended At", render: u => fmt(u.suspendedAt) },
          ]} rows={data.suspendedUsers} empty="No suspended users." />
        </div>
      )}

      {data.flaggedListings?.length > 0 && (
        <div>
          <SectionTitle>Flagged Listings</SectionTitle>
          <Table columns={[
            { key: "title",  label: "Title",  render: l => <span style={{ color: C.text }}>{l.title}</span>, wrap: true },
            { key: "seller", label: "Seller", render: l => l.seller?.name || "—" },
          ]} rows={data.flaggedListings} empty="No flagged listings." />
        </div>
      )}

      {!data.suspicious?.length && !data.suspendedUsers?.length && !data.flaggedListings?.length && (
        <EmptyState message="No security alerts at this time." />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN MANAGEMENT TAB
// ─────────────────────────────────────────────────────────────────────────────


// Owner-controlled permissions. The backend supplies the authoritative catalog.
function PermissionSwitches({ admin, onClose, onSaved, onNeedReAuth }) {
  const [groups,setGroups]=useState({})
  const [chosen,setChosen]=useState(() => [...(admin.permissions||[])])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  useEffect(()=>{adminFetch("/admin-permissions/catalog").then(({ok,data})=>{if(ok)setGroups(data.groups||{});else setError(data.message||"Permission catalog unavailable")}).catch(e=>setError(e.message))},[])
  const save=()=>onNeedReAuth(async token=>{
    setBusy(true);setError("")
    try {
      const {ok,data}=await adminFetch(`/admin-permissions/admins/${admin._id}`,{method:"PUT",headers:{"x-reauth-token":token},body:JSON.stringify({permissions:chosen})})
      if(!ok)throw Error(data.message||"Unable to save permissions")
      const actual=data.admin?.permissions||[]
      if(actual.length!==chosen.length||chosen.some(p=>!actual.includes(p)))throw Error("Saved rights differ from requested rights")
      await onSaved();onClose()
    }catch(e){setError(e.message)}finally{setBusy(false)}
  })
  return <Modal title={`Permissions · ${admin.name}`} onClose={onClose}>
    <div style={{display:"grid",gap:14}}>
      <Alert type="warn">Owner-only: every change requires fresh reauthentication. These controls cannot override Owner-only routes. Grant financial and removal permissions only to trusted administrators.</Alert>
      <div style={{color:C.textMid,fontSize:12}}>{chosen.length} rights selected · {admin.role?.replaceAll("_"," ")} preset</div>
      <div style={{display:"grid",gap:12,maxHeight:"55vh",overflowY:"auto"}}>{Object.entries(groups).map(([group,rights])=><section key={group} style={{border:`1px solid ${C.border2}`,borderRadius:12,padding:12,background:C.surface2}}>
        <div style={{fontWeight:700,color:C.gold,marginBottom:10}}>{group} · {rights.filter(p=>chosen.includes(p)).length}/{rights.length}</div>
        <div style={{display:"grid",gap:8}}>{rights.map(right=><label key={right} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,padding:"9px 6px",cursor:"pointer"}}>
          <span style={{fontSize:13,color:C.text,textTransform:"capitalize"}}>{right.replaceAll("_"," ")}</span>
          <input type="checkbox" checked={chosen.includes(right)} onChange={e=>setChosen(v=>e.target.checked?[...v,right]:v.filter(x=>x!==right))} style={{accentColor:C.gold,width:19,height:19,flexShrink:0}} />
        </label>)}</div>
      </section>)}</div>
      {!Object.keys(groups).length&&!error&&<div style={{color:C.textMid}}>Loading permission catalog…</div>}
      {error&&<Alert type="error">{error}</Alert>}
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={save} disabled={busy||!Object.keys(groups).length}>{busy?"Saving...":"Review & save"}</Btn></div>
    </div>
  </Modal>
}

function AdminsTab({ adminUser, reAuthToken, onNeedReAuth }) {
  const [admins, setAdmins]       = useState([])
  const [loading, setLoading]     = useState(true)
  const [showCreate, setCreate]   = useState(false)
  const [createMode, setCreateMode] = useState("admin")
  const [confirm, setConfirm]     = useState(null)
  const [editingRights, setEditingRights] = useState(null)

  const [saName, setSaName]         = useState("")
  const [saEmail, setSaEmail]       = useState("")
  const [saPassword, setSaPassword] = useState("")
  const [saError, setSaError]       = useState("")
  const [saResult, setSaResult]     = useState(null)

  const [aName, setAName]         = useState("")
  const [aEmail, setAEmail]       = useState("")
  const [aPassword, setAPassword] = useState("")
  const [aRole, setARole]         = useState("support")
  const [aError, setAError]       = useState("")

  const ROLES = ["operations","user_seller","finance","dispute","moderation","support","delivery","security"]

  const load = async () => {
    setLoading(true)
    const { data } = await adminFetch("/admin-auth/admins")
    setAdmins(data.admins || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const createSuperAdmin = async () => {
    if (!reAuthToken) { onNeedReAuth(); return }
    setSaError("")
    const { ok, data } = await adminFetch("/admin-auth/super-admin/create", {
      method: "POST", headers: { "x-reauth-token": reAuthToken },
      body: JSON.stringify({ name: saName, email: saEmail, password: saPassword }),
    })
    if (!ok) { setSaError(data.message || "Failed."); return }
    setSaResult(data); load()
  }

  const createAdmin = async () => {
    setAError("")
    const { ok, data } = await adminFetch("/admin-auth/admin/create", {
      method: "POST",
      body: JSON.stringify({ name: aName, email: aEmail, password: aPassword, role: aRole }),
    })
    if (!ok) { setAError(data.message || "Failed."); return }
    setCreate(false); setAName(""); setAEmail(""); setAPassword(""); setARole("support"); load()
  }

  const suspend   = async a => { await adminFetch(`/admin-auth/admin/${a._id}/suspend`,   { method: "PUT" }); load() }
  const reinstate = async a => { await adminFetch(`/admin-auth/admin/${a._id}/reinstate`,  { method: "PUT" }); load() }
  const revoke    = async a => {
    if (!reAuthToken) { onNeedReAuth(); return }
    await adminFetch(`/admin-auth/super-admin/${a._id}/revoke`, { method: "DELETE", headers: { "x-reauth-token": reAuthToken } })
    load()
  }
  const deleteAdmin = async a => {
    if (!reAuthToken) { onNeedReAuth(); return }
    await adminFetch(`/admin-auth/admin/${a._id}`, { method: "DELETE", headers: { "x-reauth-token": reAuthToken } })
    load(); setConfirm(null)
  }

  const columns = [
    { key: "name",      label: "Name",     render: a => <span style={{ color: C.text, fontWeight: 600 }}>{a.name}</span> },
    { key: "email",     label: "Email",    render: a => <span style={{ color: C.textMid, fontSize: 12 }}>{a.email}</span> },
    { key: "tier",      label: "Role",     render: a => a.tier === "super_admin" ? <Badge label="Super Admin" color={C.gold} dim={C.goldDim} /> : <Badge label={a.role || "admin"} color={C.blue} dim={C.blueDim} /> },
    { key: "lastLogin", label: "Last Login", render: a => fmt(a.lastLogin) },
    { key: "status",    label: "Status",   render: a => <span style={{ display: "flex", alignItems: "center" }}><StatusDot status={a.isActive ? "Active" : "Suspended"} />{a.isActive ? "Active" : "Suspended"}</span> },
    { key: "actions",   label: "",         render: a => (
      <div style={{ display: "flex", gap: 6 }}>
        {a.tier === "super_admin" && adminUser.tier === "owner" && (
          <Btn size="sm" variant="danger" onClick={() => revoke(a)}>Revoke</Btn>
        )}
        {a.tier === "admin" && (
          <>
            <Btn size="sm" variant="ghost" onClick={() => setEditingRights(a)}>Permissions</Btn>
            {a.isActive
              ? <Btn size="sm" variant="danger"   onClick={() => suspend(a)}>Suspend</Btn>
              : <Btn size="sm" variant="success"  onClick={() => reinstate(a)}>Reinstate</Btn>}
            {adminUser.tier === "owner" && (
              <Btn size="sm" variant="danger" onClick={() => setConfirm({ action: "delete", admin: a })}>Delete</Btn>
            )}
          </>
        )}
      </div>
    )},
  ]

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <SectionTitle>Admin Accounts</SectionTitle>
        <div style={{ flex: 1 }} />
        {adminUser.tier === "owner" && (
          <Btn size="sm" onClick={() => { setCreateMode("super_admin"); setCreate(true); setSaResult(null) }}>
            + New Super Admin
          </Btn>
        )}
        <Btn size="sm" variant="ghost" onClick={() => { setCreateMode("admin"); setCreate(true) }}>
          + New Admin
        </Btn>
      </div>

      {loading ? <LoadingState /> : <Table columns={columns} rows={admins} empty="No admins yet." />}

      {editingRights && <PermissionSwitches key={editingRights._id} admin={editingRights} onClose={() => setEditingRights(null)} onSaved={load} onNeedReAuth={onNeedReAuth} />}

      {showCreate && (
        <Modal title={createMode === "super_admin" ? "Create Super Admin" : "Create Admin"} onClose={() => { setCreate(false); setSaResult(null); setSaError(""); setAError("") }}>
          {saResult ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <Alert type="success">Super Admin created.</Alert>
              <Alert type="warn">
                <strong>Secret Key — shown once only. Save immediately.</strong>
                <div style={{ fontFamily: "monospace", fontSize: 12, marginTop: 8, wordBreak: "break-all", background: C.surface, padding: "10px 12px", borderRadius: 6, color: C.gold }}>{saResult.secretKey}</div>
              </Alert>
              <Btn onClick={() => { setCreate(false); setSaResult(null); setSaName(""); setSaEmail(""); setSaPassword("") }} fullWidth>Done</Btn>
            </div>
          ) : createMode === "super_admin" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Alert type="warn">Requires re-authentication. Secret key shown once — save it immediately.</Alert>
              <Input label="Full Name" value={saName}     onChange={setSaName}     placeholder="Jane Smith" />
              <Input label="Email"     value={saEmail}    onChange={setSaEmail}    placeholder="jane@silkroadgh.com" type="email" />
              <Input label="Password"  value={saPassword} onChange={setSaPassword} placeholder="Min 12 characters" type="password" />
              {saError && <Alert type="error">{saError}</Alert>}
              <Btn onClick={createSuperAdmin} fullWidth>Create Super Admin</Btn>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Input label="Full Name" value={aName}     onChange={setAName}     placeholder="John Doe" />
              <Input label="Email"     value={aEmail}    onChange={setAEmail}    placeholder="john@silkroadgh.com" type="email" />
              <Input label="Password"  value={aPassword} onChange={setAPassword} placeholder="Min 10 characters" type="password" />
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: C.textMid, fontWeight: 600 }}>Role</label>
                <select value={aRole} onChange={e => setARole(e.target.value)}
                  style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, padding: "10px 14px", borderRadius: 6, fontSize: 13, outline: "none", fontFamily: "inherit" }}>
                  {ROLES.map(r => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
                </select>
              </div>
              {aError && <Alert type="error">{aError}</Alert>}
              <Btn onClick={createAdmin} fullWidth>Create Admin</Btn>
            </div>
          )}
        </Modal>
      )}

      {confirm?.action === "delete" && (
        <Modal title="Delete Admin" onClose={() => setConfirm(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Alert type="error">Permanently delete {confirm.admin.name}? This cannot be undone. Requires re-authentication.</Alert>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={() => deleteAdmin(confirm.admin)}>Delete Permanently</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// AUDIT LOG TAB
// ─────────────────────────────────────────────────────────────────────────────

function AuditTab() {
  const [logs, setLogs]       = useState([])
  const [total, setTotal]     = useState(0)
  const [page, setPage]       = useState(1)
  const [pages, setPages]     = useState(1)
  const [loading, setLoading] = useState(false)

  const load = async (p = 1) => {
    setLoading(true)
    const { data } = await adminFetch(`/admin/audit-logs?page=${p}&limit=50`)
    setLogs(data.logs || []); setTotal(data.total || 0); setPage(data.page || 1); setPages(data.pages || 1)
    setLoading(false)
  }

  useEffect(() => { load(1) }, [])

  const columns = [
    { key: "at",         label: "Time",   render: l => <span style={{ fontFamily: "monospace", fontSize: 11, color: C.textDim }}>{fmt(l.at)}</span> },
    { key: "adminEmail", label: "By",     render: l => <span style={{ fontSize: 12, color: C.textMid }}>{l.adminEmail || l.by || "—"}</span> },
    { key: "adminRole",  label: "Role",   render: l => l.adminRole ? <Badge label={l.adminRole} color={C.blue} dim={C.blueDim} /> : "—" },
    { key: "action",     label: "Action", render: l => <span style={{ fontFamily: "monospace", fontSize: 12, color: C.gold }}>{l.action}</span> },
    { key: "entity",     label: "Entity", render: l => l.entity || "—" },
    { key: "ip",         label: "IP",     render: l => <span style={{ fontFamily: "monospace", fontSize: 11, color: C.textDim }}>{l.ip || "—"}</span> },
  ]

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <SectionTitle>Audit Log <span style={{ color: C.textDim, fontWeight: 400, fontSize: 14 }}>({total} entries)</span></SectionTitle>
      </div>
      {loading ? <LoadingState /> : <Table columns={columns} rows={logs} empty="No audit entries." />}
      <Pagination page={page} pages={pages} onPage={p => { setPage(p); load(p) }} />
    </div>
  )
}

function GroupPaymentQueueTab() {
  const [groups, setGroups] = useState([])
  const [testGroups, setTestGroups] = useState([])
  const [queueCounts, setQueueCounts] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [amounts, setAmounts] = useState({})
  const [refs, setRefs] = useState({})
  const [networks, setNetworks] = useState({})
  const [recipients, setRecipients] = useState({})
  const load = useCallback(async () => {
    setBusy(true); setError("")
    try {
      const { ok, data } = await adminFetch("/checkout-payments/admin/submitted")
      if (!ok) throw new Error(data.message || "Could not load queue")
      setGroups(data.groups || [])
      setTestGroups(data.testGroups || [])
      setQueueCounts(data.counts || null)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const verify = async group => {
    if (!window.confirm("Only proceed after checking the receiving MoMo account's credited transaction, exact reference, and exact amount independently. Verify this checkout?")) return
    setBusy(true); setError("")
    try {
      const { ok, data } = await adminFetch(`/checkout-payments/${encodeURIComponent(group._id)}/verify`, {
        method: "PUT", body: JSON.stringify({ confirmedAmount: Number(amounts[group._id]), confirmedReference: (refs[group._id] || "").trim(), confirmedNetwork: (networks[group._id] || "").trim(), recipientAccount: (recipients[group._id] || "").trim() }),
      })
      if (!ok) throw new Error(data.message || "Verification failed")
      await load()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <div style={{ display: "grid", gap: 16 }}>
    <SectionTitle>Mobile Money payment requests</SectionTitle>
    <Alert type="info">Real payments and practice payments are shown separately. Practice submissions never represent money received.</Alert>
    <Alert type="warn">For real payments, check the credited receiving MoMo account independently before confirming. A buyer's reference alone is not proof of payment.</Alert>
    {queueCounts && <div style={{ color: C.textMid, fontSize: 13 }}>Awaiting buyer submission: {queueCounts.livePending} real · {queueCounts.testPending} practice</div>}
    <div style={{ color: C.text, fontWeight: 700 }}>Real payments waiting for your confirmation ({groups.length})</div>
    {error && <Alert type="error">{error}</Alert>}
    <Btn onClick={load} disabled={busy}>Refresh queue</Btn>
    {!groups.length && <EmptyState message={busy ? "Loading..." : "No real payments waiting. If you're running simulations, look in Practice payments below."} />}
    {groups.map(group => <div key={group._id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 16, display: "grid", gap: 10 }}>
      <div style={{ color: C.gold, fontWeight: 700 }}>{group._id}</div>
      <div style={{ color: C.textMid, fontSize: 12 }}>Claimed reference: {group.buyerReference} · Expected amount: GHS {Number(group.amount).toFixed(2)} · {group.orderIds?.length || 0} seller orders</div>
      <Input label="Independently confirmed amount (GHS)" type="number" value={amounts[group._id] ?? ""} onChange={v => setAmounts(prev => ({ ...prev, [group._id]: v }))} />
      <Input label="Independently confirmed transaction reference" value={refs[group._id] ?? ""} onChange={v => setRefs(prev => ({ ...prev, [group._id]: v }))} />
      <Input label="Confirmed sending network (e.g. MTN, TELECEL, AT)" value={networks[group._id] ?? ""} onChange={v => setNetworks(prev => ({ ...prev, [group._id]: v }))} />
      <Input label="Actual credited receiving account number" value={recipients[group._id] ?? ""} onChange={v => setRecipients(prev => ({ ...prev, [group._id]: v }))} />
      <Btn disabled={busy || !refs[group._id] || !amounts[group._id] || !networks[group._id] || !recipients[group._id]} onClick={() => verify(group)}>Verify credited funds and allocate</Btn>
    </div>)}
    <div style={{ color: C.text, fontWeight: 700, marginTop: 18 }}>Practice payments — Testing Mode ({testGroups.length})</div>
    <Alert type="info">These checkouts have no real payment to verify. They are shown so you can confirm that the buyer submission reached the server. Do not use the real-money verification button on them.</Alert>
    {!testGroups.length && <div style={{ color: C.textMid, fontSize: 13 }}>No practice submissions yet. Create a checkout in Testing Mode and select “Send practice payment for review”.</div>}
    {testGroups.map(group => <div key={group._id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, display: "grid", gap: 5 }}>
      <strong style={{ color: C.gold }}>Practice checkout · {group._id}</strong>
      <div style={{ color: C.textMid, fontSize: 12 }}>Reference: {group.buyerReference} · Simulated amount: GHS {Number(group.amount).toFixed(2)} · {group.orderIds?.length || 0} seller orders</div>
      <div style={{ color: C.textMid, fontSize: 12 }}>Received: {group.submittedAt ? new Date(group.submittedAt).toLocaleString() : "Unknown"} · Not a real payment</div>
    </div>)}
  </div>
}


// Finance actions are records of transfers independently confirmed outside Silk Road.
function GroupSettlementTab() {
  const [groups,setGroups]=useState([])
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState("")
  const [notice,setNotice]=useState("")
  const [drafts,setDrafts]=useState({})
  const [confirming,setConfirming]=useState("")
  const load=useCallback(async()=>{
    setLoading(true);setError("")
    try {
      const {ok,data}=await adminFetch("/group-lifecycle/admin/settlement-queue")
      if(!ok)throw new Error(data.message||"Could not load settlement queue")
      setGroups(data.groups||[])
    }catch(e){setError(e.message)}finally{setLoading(false)}
  },[])
  useEffect(()=>{load()},[load])
  const field=(key,name,value)=>setDrafts(prev=>({...prev,[key]:{...(prev[key]||{}),[name]:value}}))
  const record=async(group,order)=>{
    const key=order?order.orderId:group.checkoutId
    const d=drafts[key]||{}
    const expected=order?Number(order.sellerAmount):Number(group.amount)
    if(!Number.isFinite(Number(d.confirmedAmount))||Math.round(Number(d.confirmedAmount)*100)!==Math.round(expected*100))return setError("Confirmed amount must match the displayed allocation exactly.")
    if(!/^[A-Za-z0-9_-]{6,120}$/.test((d.externalReference||"").trim())|| !/^[A-Za-z0-9_-]{2,32}$/.test((d.network||"").trim()) || !/^[+0-9]{8,18}$/.test((d.recipient||"").trim()))return setError("Enter a valid external transfer reference, network, and recipient number.")
    const message=order?`Record an independently CONFIRMED seller payout of GHS ${expected.toFixed(2)}? This does not send money.`:`Record an independently CONFIRMED full buyer refund of GHS ${expected.toFixed(2)}? This does not send money.`
    if(!window.confirm(message))return
    setConfirming(key);setError("");setNotice("")
    try{
      const path=order?`/group-lifecycle/${encodeURIComponent(group.checkoutId)}/orders/${encodeURIComponent(order.orderId)}/record-payout`:`/group-lifecycle/${encodeURIComponent(group.checkoutId)}/record-refund`
      const {ok,data}=await adminFetch(path,{method:"POST",body:JSON.stringify({confirmedAmount:Number(d.confirmedAmount),externalReference:d.externalReference.trim(),network:d.network.trim(),recipient:d.recipient.trim(),notes:(d.notes||"").trim()})})
      if(!ok)throw new Error(data.message||"Unable to record transfer")
      setNotice(data.message||"Transfer evidence recorded")
      await load()
    }catch(e){setError(e.message)}finally{setConfirming("")}
  }
  const editor=(group,order)=>{
    const key=order?order.orderId:group.checkoutId
    const d=drafts[key]||{}
    const expected=order?Number(order.sellerAmount):Number(group.amount)
    return <div key={key} style={{padding:16,border:`1px solid ${C.border}`,borderRadius:10,display:"grid",gap:10}}>
      <div style={{fontWeight:700,color:C.text}}>{order?"Seller payout":"Full buyer refund"} · GHS {expected.toFixed(2)}</div>
      <div style={{color:C.textMid,fontSize:12,overflowWrap:"anywhere"}}>{order?`Order ${order.orderId} · Seller ${order.sellerId}`:`Checkout ${group.checkoutId}`}</div>
      <Input label="Independently confirmed amount (GHS)" type="number" value={d.confirmedAmount??""} onChange={v=>field(key,"confirmedAmount",v)}/>
      <Input label="External transfer reference (not a proposed reference)" value={d.externalReference??""} onChange={v=>field(key,"externalReference",v)}/>
      <Input label="Transfer network" value={d.network??""} onChange={v=>field(key,"network",v)}/>
      <Input label="Actual recipient account / phone" value={d.recipient??""} onChange={v=>field(key,"recipient",v)}/>
      <Input label="Reconciliation notes" value={d.notes??""} onChange={v=>field(key,"notes",v)}/>
      <Btn disabled={!!confirming||loading} onClick={()=>record(group,order)}>{confirming===key?"Recording...":"Record independently confirmed transfer"}</Btn>
    </div>
  }
  return <div style={{display:"grid",gap:14,marginTop:36}}>
    <SectionTitle>Grouped settlement and refunds</SectionTitle>
    <Alert type="warn">These controls only record transfers already independently confirmed in the receiving or sending financial account. They do not initiate payouts or refunds. Verify the beneficiary outside this form before recording.</Alert>
    {error&&<Alert type="error">{error}</Alert>}
    {notice&&<Alert type="success">{notice}</Alert>}
    <Btn onClick={load} disabled={loading||!!confirming}>{loading?"Loading...":"Refresh settlement queue"}</Btn>
    {!groups.length&&!loading&&<EmptyState message="No eligible grouped payouts or full refunds."/>}
    {groups.map(g=><div key={g.checkoutId} style={{display:"grid",gap:12}}>
      <div style={{color:C.gold,fontWeight:700,overflowWrap:"anywhere"}}>{g.checkoutId} · {g.status}</div>
      {g.status==="verified"?g.orders.filter(o=>o.paymentStatus==="release_pending"&&o.fulfillmentStatus==="completed").map(o=>editor(g,o)):g.status==="refund_pending"?editor(g,null):null}
    </div>)}
  </div>
}

function PaymentSettingsTab({ onNeedReAuth }) {
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    try {
      const { ok, data } = await adminFetch("/settings/payment-mode")
      if (!ok) throw new Error(data.message || "Could not load payment settings")
      setSettings(data)
    } catch (err) { setError(err.message) }
  }, [])
  useEffect(() => { load() }, [load])
  const change = (mode) => onNeedReAuth(async token => {
    setBusy(true); setError("")
    try {
      const { ok, data } = await adminFetch("/settings/payment-mode", {
        method: "PUT", headers: { "x-reauth-token": token }, body: JSON.stringify({ mode }),
      })
      if (!ok) throw new Error(data.message || "Could not update payment provider")
      await load()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  })
  return <div style={{ maxWidth: 650, display: "grid", gap: 18 }}>
    <SectionTitle>Owner Payment Provider</SectionTitle>
    <Alert type="info">Changes apply only to new checkouts. Existing orders retain their original payment method. Reauthentication is required.</Alert>
    {error && <Alert type="error">{error}</Alert>}
    {!settings ? <LoadingState /> : <>
      <div style={{ padding: 20, border: `1px solid ${C.border}`, borderRadius: 10 }}>
        <div style={{ color: C.text, fontWeight: 700 }}>Active provider: {settings.paymentMode === "paystack" ? "Paystack" : "Manual Mobile Money"}</div>
        <p style={{ color: C.textMid, fontSize: 13 }}>Manual payments require independent administrator verification. Paystack activation is blocked until verified configuration is enabled.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Btn disabled={busy || settings.paymentMode === "manual"} onClick={() => change("manual")}>Use Manual Mobile Money</Btn>
          <Btn disabled={busy || !settings.paystackAvailable || settings.paymentMode === "paystack"} onClick={() => change("paystack")}>Use Paystack</Btn>
        </div>
      </div>
      <PaystackEmailOwnerEditor onNeedReAuth={onNeedReAuth} />
      <ManualMomoOwnerEditor onNeedReAuth={onNeedReAuth} />
      {!settings.paystackAvailable && <Alert type="warn">Paystack is not enabled for live checkout. Complete server-side verification, webhook handling, and reconciliation before activation.</Alert>}
    </>}
  </div>
}

// The ONE email Paystack receives for every payment. Buyers are never asked for an email.
function PaystackEmailOwnerEditor({onNeedReAuth}) {
  const [email,setEmail]=useState('')
  const [configured,setConfigured]=useState(null)
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
  const load=useCallback(async()=>{
    try {
      const {ok,data}=await adminFetch('/settings/paystack-email')
      if(!ok)throw Error(data.message||'Could not load the Paystack email')
      setEmail(data.email||'');setConfigured(!!data.configured)
    }catch(e){setError(e.message)}
  },[])
  useEffect(()=>{load()},[load])
  const save=()=>{
    if(!window.confirm('Use this email for ALL Paystack payments from now on? Paystack receipts and customer records will use it.'))return
    onNeedReAuth(async token=>{
      setBusy(true);setError('');setNotice('')
      try{
        const {ok,data}=await adminFetch('/settings/paystack-email',{method:'PUT',headers:{'x-reauth-token':token},body:JSON.stringify({email})})
        if(!ok)throw Error(data.message||'Could not save the Paystack email')
        setEmail(data.email);setConfigured(true);setNotice('Paystack email saved. It is now used for every payment.')
      }catch(e){setError(e.message)}finally{setBusy(false)}
    })
  }
  const field={width:'100%',boxSizing:'border-box',background:C.surface2,color:C.text,padding:12,border:`1px solid ${C.border2}`,borderRadius:8}
  return <div style={{padding:20,border:`1px solid ${C.border}`,borderRadius:10,display:'grid',gap:12}}>
    <strong style={{color:C.text}}>Paystack email - Owner only</strong>
    <Alert type={configured===false?'error':'info'}>{configured===false?'No email is set, so online Mobile Money payments are switched off until you save one.':'Every Paystack payment uses this single email. Buyers are never asked for one. Their phone number comes from checkout.'}</Alert>
    {error&&<Alert type="error">{error}</Alert>}{notice&&<Alert type="success">{notice}</Alert>}
    <label style={{color:C.text}}>Email for all payments<input type="email" style={field} value={email} onChange={e=>setEmail(e.target.value)} placeholder="payments@yourdomain.com"/></label>
    <Btn disabled={busy||!email.trim()} onClick={save}>{busy?'Saving...':'Save Paystack email'}</Btn>
  </div>
}

function ManualMomoOwnerEditor({onNeedReAuth}) {
  const [form,setForm]=useState({network:'MTN',number:'',accountName:'',enabled:false})
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
  const load=useCallback(async()=>{
    try {
      const {ok,data}=await adminFetch('/settings/manual-momo')
      if(!ok)throw Error(data.message||'Could not load MoMo settings')
      setForm(data.manualMomo)
    }catch(e){setError(e.message)}
  },[])
  useEffect(()=>{load()},[load])
  const save=()=>{
    if(!window.confirm('Change the receiving MoMo account for NEW checkouts? Existing payment instructions will retain their original account. Verify the registered account details carefully.'))return
    onNeedReAuth(async token=>{
      setBusy(true);setError('');setNotice('')
      try{
        const {ok,data}=await adminFetch('/settings/manual-momo',{method:'PUT',headers:{'x-reauth-token':token},body:JSON.stringify({network:form.network,number:form.number,accountName:form.accountName,enabled:form.enabled})})
        if(!ok)throw Error(data.message||'Could not save MoMo settings')
        setForm(data.manualMomo);setNotice('Manual MoMo settings saved for new checkouts.')
      }catch(e){setError(e.message)}finally{setBusy(false)}
    })
  }
  const field={width:'100%',boxSizing:'border-box',background:C.surface2,color:C.text,padding:12,border:`1px solid ${C.border2}`,borderRadius:8}
  return <div style={{padding:20,border:`1px solid ${C.border}`,borderRadius:10,display:'grid',gap:12}}>
    <strong style={{color:C.text}}>Manual MoMo receiving account · Owner only</strong>
    <Alert type="info">Changes affect new live service checkouts. Existing service checkouts retain a snapshot of the original receiving details. Reauthentication is required.</Alert>
    {error&&<Alert type="error">{error}</Alert>}{notice&&<Alert type="success">{notice}</Alert>}
    <label style={{color:C.text}}>Network<select style={field} value={form.network} onChange={e=>setForm(v=>({...v,network:e.target.value}))}><option value="MTN">MTN MoMo</option><option value="Telecel">Telecel Cash</option><option value="AT">AT Money</option></select></label>
    <label style={{color:C.text}}>Receiving number<input style={field} value={form.number||''} onChange={e=>setForm(v=>({...v,number:e.target.value}))} placeholder="024XXXXXXX"/></label>
    <label style={{color:C.text}}>Registered account name<input style={field} value={form.accountName||''} onChange={e=>setForm(v=>({...v,accountName:e.target.value}))}/></label>
    <label style={{color:C.text}}><input type="checkbox" checked={!!form.enabled} onChange={e=>setForm(v=>({...v,enabled:e.target.checked}))}/> Enable manual MoMo receiving account</label>
    <Btn disabled={busy} onClick={save}>{busy?'Saving…':'Save receiving account'}</Btn>
  </div>
}
// Owner-only marketplace environment control. The backend remains authoritative.
function PermanentDevCleanup({ onNeedReAuth, onComplete }) {
  const [report, setReport] = useState(null)
  const [selected, setSelected] = useState([])
  const [phrase, setPhrase] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const refresh = useCallback(async () => {
    setBusy(true)
    try {
      const { ok, data } = await adminFetch("/environment/owner/dev-records")
      if (!ok) throw new Error(data?.message || "Could not load development records")
      setReport(data); setSelected([]); setPhrase(""); setError("")
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const purge = () => {
    if (phrase !== "PERMANENTLY DELETE TEST RECORDS" || !selected.length) return
    if (!window.confirm(`PERMANENT DELETION: Delete ${selected.length} selected test orders and their linked deliveries? This cannot be undone.`)) return
    onNeedReAuth(async token => {
      setBusy(true); setError(""); setNotice("")
      try {
        const { ok, data } = await adminFetch("/environment/owner/dev-records/purge", {
          method: "POST", headers: { "x-reauth-token": token },
          body: JSON.stringify({ orderIds: selected, confirmation: phrase }),
        })
        if (!ok) throw new Error(data?.message || "Permanent deletion failed")
        setNotice(`${data.deletedOrders} orders and ${data.deletedDeliveries} deliveries permanently deleted.`)
        await refresh(); await onComplete()
      } catch (e) { setError(e.message) }
      finally { setBusy(false) }
    })
  }
  return <div style={{ padding: 20, border: `1px solid ${C.border2}`, borderRadius: 12, display: "grid", gap: 14 }}>
    <SectionTitle>Review and permanently delete development records</SectionTitle>
    <Alert type="warn">PERMANENT DELETION. Selected orders and linked deliveries will be physically removed from MongoDB. This cannot be undone without a backup. Financially linked orders are blocked automatically. Do not use during public checkout traffic.</Alert>
    {error && <Alert type="error">{error}</Alert>}
    {notice && <Alert type="success">{notice}</Alert>}
    {report && <>
      <div style={{ color: C.textMid, fontSize: 12 }}>Deletion endpoint: {report.cleanupEnabled ? "Enabled" : "Disabled — set ENABLE_DEV_RECORD_PURGE=true temporarily on Render"}. {report.truncated ? "Showing only the first 200 records." : ""}</div>
      <div style={{ maxHeight: 360, overflowY: "auto", display: "grid", gap: 8 }}>
        {report.records.length === 0 && <div style={{ color: C.textMid }}>No legacy Live Mode orders found.</div>}
        {report.records.map(r => <label key={r.id} style={{ display: "flex", gap: 10, padding: 10, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text, fontSize: 12 }}>
          <input type="checkbox" disabled={!r.eligible || busy} checked={selected.includes(r.id)} onChange={e => setSelected(old => e.target.checked ? [...old, r.id] : old.filter(id => id !== r.id))} />
          <span style={{ overflowWrap: "anywhere" }}><strong>{r.localOrderId || r.id}</strong> — {r.paymentStatus} / {r.paymentMethod} — {r.deliveryCount} deliveries
          <span style={{ display: "block", color: r.eligible ? C.green : C.red }}>{r.eligible ? "Eligible for Owner review" : `Protected: ${r.reasons.join("; ")}`}</span></span>
        </label>)}
      </div>
      <div style={{ color: C.textMid, fontSize: 12 }}>Selected: {selected.length} (maximum 50 per deletion). Type <strong style={{ color: C.text }}>PERMANENTLY DELETE TEST RECORDS</strong> to confirm.</div>
      <input value={phrase} onChange={e => setPhrase(e.target.value)} placeholder="Type exact confirmation phrase" style={{ padding: 12, borderRadius: 8, border: `1px solid ${C.border2}`, background: C.surface2, color: C.text, width: "100%", boxSizing: "border-box" }} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Btn variant="danger" disabled={busy || !report.cleanupEnabled || !selected.length || selected.length > 50 || phrase !== "PERMANENTLY DELETE TEST RECORDS"} onClick={purge}>Permanently delete selected records</Btn>
        <Btn variant="ghost" disabled={busy} onClick={refresh}>Refresh records</Btn>
      </div>
    </>}
  </div>
}

function MarketplaceEnvironmentTab({ onNeedReAuth }) {
  const [environment, setEnvironment] = useState(null)
  const [payment, setPayment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [envResponse, paymentResponse] = await Promise.all([
        adminFetch("/environment/owner"),
        adminFetch("/settings/payment-mode"),
      ])
      if (!envResponse.ok) throw new Error(envResponse.data?.message || "Unable to read marketplace environment.")
      if (!paymentResponse.ok) throw new Error(paymentResponse.data?.message || "Unable to read payment settings.")
      setEnvironment(envResponse.data)
      setPayment(paymentResponse.data)
      setError("")
    } catch (err) {
      setError(err.message || "Unable to load environment settings.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const switchToTesting = () => {
    if (!environment?.switchingEnabled || environment.mode !== "live" || busy) return
    if (payment?.providerEnvironment !== "test") {
      setError("Configure a Paystack test secret key on the backend before switching for test checkout.")
      return
    }
    if (!window.confirm("Switch Silk Road GH to TESTING mode? Ensure public checkout is closed and no real transactions or deliveries are active.")) return
    onNeedReAuth(async token => {
      setBusy(true)
      setError("")
      setNotice("")
      try {
        const { ok, data } = await adminFetch("/environment/mode", {
          method: "PUT",
          headers: { "x-reauth-token": token },
          body: JSON.stringify({ mode: "testing" }),
        })
        if (!ok) {
          const blockers = data?.blockers
            ? ` Blockers: ${Object.entries(data.blockers).filter(([, value]) => value).map(([key]) => key).join(", ") || "none reported"}.`
            : ""
          throw new Error((data?.message || "Environment switch rejected.") + blockers)
        }
        setNotice("Switch request accepted. Confirm the current mode below before testing checkout.")
        await refresh()
      } catch (err) {
        setError(err.message || "Unable to switch environment.")
      } finally {
        setBusy(false)
      }
    })
  }

  const resetDevelopment = () => {
    if (busy || environment?.mode !== "live") return
    const confirmation = window.prompt("WARNING: ALL eligible legacy development orders and linked deliveries will be PERMANENTLY DELETED from MongoDB. No recovery without a backup. Any payment evidence stops the reset.\n\nType DELETE ALL DEVELOPMENT RECORDS AND SWITCH TO TESTING")
    if (confirmation !== "DELETE ALL DEVELOPMENT RECORDS AND SWITCH TO TESTING") return
    if (!window.confirm("FINAL WARNING: Permanently erase development orders and deliveries, then switch to Testing Mode? Public checkout must be stopped. This cannot be undone.")) return
    onNeedReAuth(async token => {
      setBusy(true); setError(""); setNotice("")
      try {
        const { ok, data } = await adminFetch("/environment/owner/reset-development-and-test", {
          method: "POST", headers: { "x-reauth-token": token }, body: JSON.stringify({ confirmation }),
        })
        if (!ok) throw new Error(data?.message || "Development reset rejected")
        setNotice(`Permanently deleted ${data.deletedOrders} orders, ${data.deletedDeliveries} deliveries, ${data.deletedPayments ?? 0} payments and ${data.deletedCheckoutGroups ?? 0} checkout groups. Marketplace switched to Testing Mode.`)
        await refresh()
      } catch (err) { setError(err.message || "Reset failed") }
      finally { setBusy(false) }
    })
  }


  const [launch, setLaunch] = useState(null)
  const [launchBusy, setLaunchBusy] = useState(false)
  const checkLaunch = async () => {
    setLaunchBusy(true)
    try {
      const { ok, data } = await adminFetch("/environment/owner/launch-readiness")
      if (!ok) throw new Error(data?.message || "Launch readiness unavailable")
      setLaunch(data)
    } catch (err) { setError(err.message || "Launch check failed") }
    finally { setLaunchBusy(false) }
  }
  const launchToLive = () => {
    if (!launch?.canLaunch || busy) return
    const confirmation = window.prompt("PERMANENT DELETION: All TESTING orders, payments, checkout groups and deliveries will be deleted. Confirm no real money is involved and checkout and webhook workers are stopped.\\n\\nType PERMANENTLY DELETE TEST TRANSACTIONS AND GO LIVE")
    if (confirmation !== "PERMANENTLY DELETE TEST TRANSACTIONS AND GO LIVE") return
    if (!window.confirm("FINAL WARNING: Permanently delete all test transaction data and activate LIVE mode? This cannot be undone.")) return
    onNeedReAuth(async token => {
      setBusy(true); setError(""); setNotice("")
      try {
        const { ok, data } = await adminFetch("/environment/owner/launch-to-live", {
          method: "POST", headers: { "x-reauth-token": token }, body: JSON.stringify({ confirmation }),
        })
        if (!ok) throw new Error(data?.message || "Launch refused")
        setNotice(`Live Mode activated. Removed ${data.deletedOrders} test orders, ${data.deletedDeliveries} deliveries, ${data.deletedPayments} payments and ${data.deletedCheckoutGroups} checkout groups. Verify live checkout before opening to customers.`)
        setLaunch(null)
        await refresh()
      } catch (err) { setError(err.message || "Launch failed") }
      finally { setBusy(false) }
    })
  }

  const mode = environment?.mode
  const provider = payment?.providerEnvironment || "unconfigured"
  const matching = (mode === "testing" && provider === "test") || (mode === "live" && provider === "live")

  return <div style={{ maxWidth: 720, display: "grid", gap: 18 }}>
    <SectionTitle>Marketplace Environment</SectionTitle>
    <Alert type="warn">Only the Owner can switch environments. Keep public checkout closed during the switch. The backend checks for outstanding transactions, but this check is not an atomic guarantee against new orders.</Alert>
    {error && <Alert type="error">{error}</Alert>}
    {notice && <Alert type="success">{notice}</Alert>}
    {loading && !environment ? <LoadingState /> : environment && <>
      <div style={{ padding: 20, border: `1px solid ${C.border2}`, borderRadius: 12, background: C.surface, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ color: C.textMid, fontSize: 12 }}>Marketplace mode</span>
          <Badge label={mode === "testing" ? "Testing" : "Live"} color={mode === "testing" ? C.blue : C.yellow} dim={mode === "testing" ? C.blueDim : C.yellowDim} />
        </div>
        <div style={{ color: C.textMid, fontSize: 12 }}>Paystack key environment: <strong style={{ color: C.text }}>{provider.toUpperCase()}</strong></div>
        <div style={{ color: C.textMid, fontSize: 12 }}>Payment provider: <strong style={{ color: C.text }}>{payment?.paymentMode === "paystack" ? "Paystack" : "Manual Mobile Money"}</strong></div>
        <div style={{ color: matching ? C.green : C.yellow, fontSize: 12, fontWeight: 700 }}>
          {matching ? "Marketplace and Paystack environments match." : "Marketplace and Paystack environments do not match."}
        </div>
        <div style={{ color: C.textMid, fontSize: 12 }}>Server environment switching: {environment.switchingEnabled ? "Enabled" : "Disabled"}</div>
        {!environment.switchingEnabled && <Alert type="warn">The backend requires ENABLE_ENVIRONMENT_SWITCH=true on Render followed by a redeploy.</Alert>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Btn onClick={switchToTesting} disabled={busy || loading || mode !== "live" || !environment.switchingEnabled || provider !== "test"}>
            {busy ? "Switching..." : mode === "testing" ? "Already in Testing Mode" : "Switch to Testing Mode"}
          </Btn>
          <Btn variant="ghost" onClick={refresh} disabled={busy || loading}>{loading ? "Refreshing..." : "Refresh status"}</Btn>
        </div>
      </div>
      {mode === "testing" && provider === "test" && <Alert type="success">Test configuration matches. Use only Paystack test transactions. Live collection, settlement, refunds and payouts require separate end-to-end verification.</Alert>}
      {mode === "live" && <div style={{ padding: 20, border: `1px solid ${C.red}`, borderRadius: 12, display: "grid", gap: 12 }}>
        <SectionTitle>One-time development reset</SectionTitle>
        <Alert type="warn">DANGER: Permanently deletes legacy development orders and their linked deliveries, then switches to Testing Mode in one database transaction. Unpaid, unsubmitted development payment records and checkout groups can also be deleted. Verified payments, provider references, submitted evidence, disputed or unsettled transactions will stop the reset. Make a backup and stop public checkout first.</Alert>
        <Btn variant="danger" disabled={busy || !environment.cleanupEnabled || !environment.switchingEnabled || provider !== "test"} onClick={resetDevelopment}>Permanently delete development records and enter Testing Mode</Btn>
        {!environment.cleanupEnabled && <Alert type="warn">Set ENABLE_DEV_RECORD_PURGE=true on Render and redeploy to enable the reset.</Alert>}
      </div>}
      {mode === "live" && <PermanentDevCleanup onNeedReAuth={onNeedReAuth} onComplete={refresh} />}
      {mode === "testing" && <div style={{ padding: 20, border: `1px solid ${C.border2}`, borderRadius: 12, display: "grid", gap: 12 }}>
        <SectionTitle>Testing → Live launch transition</SectionTitle>
        <Alert type="warn">Before using this, stop public checkout and payment/webhook workers, back up MongoDB, and configure a Paystack sk_live_ secret. This deletes all test orders, deliveries, payments and checkout groups permanently. It does not certify live payouts, refunds or regulatory readiness.</Alert>
        <Btn variant="ghost" disabled={busy || launchBusy} onClick={checkLaunch}>{launchBusy ? "Checking..." : "Check launch readiness"}</Btn>
        {launch && <>
          <div style={{ fontSize: 12, color: C.textMid }}>Records to delete: {launch.counts.orders} orders · {launch.counts.deliveries} deliveries · {launch.counts.payments} payments · {launch.counts.checkoutGroups} checkout groups</div>
          {Object.entries(launch.checks).map(([key, ok]) => <div key={key} style={{ fontSize: 12, color: ok ? C.green : C.red }}>{ok ? "✓" : "✕"} {key}</div>)}
          <Btn variant="danger" disabled={!launch.canLaunch || busy} onClick={launchToLive}>Permanently clear test transactions and enter Live Mode</Btn>
        </>}
      </div>}
      <Alert type="info">A successful environment switch does not itself validate Paystack production payouts, refunds, or legal compliance. Run a controlled live end-to-end test before public launch.</Alert>
    </>}
  </div>
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN ADMIN PANEL
// ─────────────────────────────────────────────────────────────────────────────

const NAV_ICONS = { alerts: "bell", dashboard: "grid", users: "user", listings: "tag", orders: "bag", riders: "bike", deliveries: "truck", finance: "wallet", security: "shield", admins: "key", audit: "clock", "payment-settings": "lock", environment: "gear", commission: "trend", removed_records: "trash" }

export default function AdminPanel({ onClose }) {
  const [adminUser, setAdminUser]         = useState(getAdminUser)
  const [authed, setAuthed]               = useState(!!getAdminToken())
  const [tab, setTab]                     = useState("dashboard")
  const [sidebarOpen, setSidebarOpen]     = useState(false)
  const [reAuthToken, setReAuthToken]     = useState(null)
  const [showReAuth, setShowReAuth]       = useState(false)
  const [reAuthCallback, setReAuthCallback] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [alertActivity, setAlertActivity] = useState([])
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [alertsError, setAlertsError] = useState("")
  const [alertsUpdatedAt, setAlertsUpdatedAt] = useState(null)
  const alertReadStorageKey = `silkroad_admin_alerts_seen_${adminUser?._id || adminUser?.email || "admin"}`
  const [readAlertIds, setReadAlertIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem(alertReadStorageKey) || "[]") } catch { return [] }
  })

  useEffect(() => {
    try { setReadAlertIds(JSON.parse(localStorage.getItem(alertReadStorageKey) || "[]")) } catch { setReadAlertIds([]) }
  }, [alertReadStorageKey])

  const refreshAlerts = useCallback(async () => {
    if (!getAdminToken()) return
    setAlertsLoading(true)
    try {
      const result = await adminFetch("/admin/alerts")
      if (result.ok) {
        setAlerts(Array.isArray(result.data?.alerts) ? result.data.alerts : [])
        setAlertActivity(Array.isArray(result.data?.activity) ? result.data.activity : [])
        setAlertsError("")
        setAlertsUpdatedAt(new Date().toISOString())
      } else {
        setAlertsError(result.data?.message || "Unable to load operational alerts.")
      }
    } catch (error) {
      setAlertsError(error?.message || "Network error while loading operational alerts.")
    } finally {
      setAlertsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authed) return
    refreshAlerts()
    const timer = setInterval(refreshAlerts, 60000)
    return () => clearInterval(timer)
  }, [authed, refreshAlerts])

  const markAlertRead = id => setReadAlertIds(previous => {
    const next = [...new Set([...previous, id])].slice(-500)
    try { localStorage.setItem(alertReadStorageKey, JSON.stringify(next)) } catch {}
    return next
  })
  const markAllAlertsRead = () => setReadAlertIds(previous => {
    const next = [...new Set([...previous, ...alerts.map(item => item.id)])].slice(-500)
    try { localStorage.setItem(alertReadStorageKey, JSON.stringify(next)) } catch {}
    return next
  })
  const unreadAlertCount = alerts.filter(item => !readAlertIds.includes(item.id)).length

  const signOut = () => {
    clearAdminSession()
    setAdminUser(null)
    setAuthed(false)
    setReAuthToken(null)
    setSidebarOpen(false)
    setTab("dashboard")
  }

  const onLogin = () => {
    setAdminUser(getAdminUser())
    setAuthed(true)
  }

  const handleNeedReAuth = (cb) => {
    setReAuthCallback(() => cb)
    setShowReAuth(true)
  }

  const handleReAuthSuccess = (token) => {
    setReAuthToken(token)
    setShowReAuth(false)
    if (reAuthCallback) { reAuthCallback(token); setReAuthCallback(null) }
  }

  const goTo = (id) => {
    setTab(id)
    setSidebarOpen(false)
  }

  const buildNav = () => {
    if (!adminUser) return []
    const { tier, permissions = [] } = adminUser
    const isOwner = tier === "owner"
    const isSA    = tier === "super_admin"
    const has     = (...p) => isOwner || isSA || p.some(x => permissions.includes(x))

    return [
      { id: "alerts",     label: "Notifications", icon: "bell", show: true },
      { id: "dashboard",  label: "Dashboard",     icon: "◈",  show: true },
      { id: "users",      label: "Users",          icon: "⊙",  show: has("view_users", "manage_users") },
      { id: "listings",   label: "Listings",       icon: "⊞",  show: has("view_listings", "manage_listings") },
      { id: "orders",     label: "Orders",         icon: "⊟",  show: has("view_orders", "manage_orders", "view_payments") },
      { id: "riders",     label: "Riders",         icon: "⊛",  show: has("view_riders", "manage_riders") },
      { id: "deliveries", label: "Deliveries",     icon: "⊕",  show: has("view_deliveries", "view_delivery_status") },
      { id: "finance",    label: "Finance",        icon: "⊜",  show: has("view_financial_reports", "view_payments") },
      { id: "security",   label: "Security",       icon: "⊘",  show: has("view_activity_logs") },
      { id: "admins",     label: "Admin Accounts", icon: "⊗",  show: isOwner || isSA },
      { id: "audit",      label: "Audit Log",      icon: "⊙",  show: isOwner || isSA },
      { id: "payment-settings", label: "Payment Settings", icon: "◈", show: isOwner },
      { id: "environment", label: "Marketplace Environment", icon: "◈", show: isOwner },
      { id: "commission", label: "Platform Commission", icon: "◈", show: isOwner },
      { id: "removed_records", label: "Removed Records", icon: "▤", show: isOwner },
    ].filter(n => n.show)
  }

  const nav       = buildNav()
  const tierMeta  = tier_meta[adminUser?.tier] || tier_meta.admin
  const tabLabel  = nav.find(n => n.id === tab)?.label || "Dashboard"

  if (!authed) {
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 900, overflowY: "auto", overflowX: "hidden", WebkitOverflowScrolling: "touch", background: C.bg }}>
        <style>{`* { box-sizing: border-box } input, select, button { font-family: inherit } input::placeholder { color: #444 }`}</style>
        <LoginScreen onSuccess={onLogin} />
        {onClose && (
          <button onClick={onClose}
            style={{ position: "fixed", top: 16, right: 16, background: C.surface, border: `1px solid ${C.border}`, color: C.textMid, padding: "8px 14px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>
            {"←"} Back to site
          </button>
        )}
      </div>
    )
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 900, background: C.bg, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      {/* ── Overlay when sidebar open ── */}
      {sidebarOpen && (
        <div className="sr-admin-overlay ad-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`ad-side ${sidebarOpen ? "open" : ""}`} aria-label="Admin navigation">
        <div className="ad-brand">
          <span className="ad-logo" aria-hidden="true">S</span>
          <div><b>Silk Road</b><small>Administration</small></div>
          <button type="button" className="ad-x" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><AIcon name="close" size={16} /></button>
        </div>
        <div className="ad-user">
          <span className="av" aria-hidden="true">{String(adminUser?.name || adminUser?.email || "A").charAt(0).toUpperCase()}</span>
          <div><b>{adminUser?.name || adminUser?.email}</b><Badge label={tierMeta.label} color={tierMeta.color} dim={tierMeta.dim} /></div>
        </div>
        {reAuthToken && adminUser?.tier === "owner" && <div className="ad-reauth"><i />Re-auth active · 5 min</div>}
        <nav className="ad-nav">
          {nav.map(item => (
            <button key={item.id} type="button" className={tab === item.id ? "on" : ""} onClick={() => goTo(item.id)}>
              <AIcon name={NAV_ICONS[item.id] || "grid"} size={18} /><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="ad-foot">
          {adminUser?.tier === "owner" && <button type="button" onClick={() => { setSidebarOpen(false); setShowReAuth(true) }}><AIcon name="lock" size={16} />Re-authenticate</button>}
          {onClose && <button type="button" onClick={() => { setSidebarOpen(false); onClose() }}><AIcon name="back" size={16} />Back to site</button>}
          <button type="button" className="out" onClick={signOut}><AIcon name="logout" size={16} />Sign out</button>
        </div>
      </aside>

      {/* Top bar */}
      <header className="ad-top sr-admin-workspace">
        <button type="button" className="ad-menu sr-admin-mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><AIcon name="menu" size={20} /></button>
        <div className="ad-top-title">
          <h2>{tabLabel}</h2>
          <span>{adminUser?.name || adminUser?.email}{adminUser?.role ? ` · ${adminUser.role.replace("_", " ")}` : ""}</span>
        </div>
        <button type="button" className="ad-alert-trigger" onClick={() => goTo("alerts")} aria-label={`Open notifications${unreadAlertCount ? `, ${unreadAlertCount} unread` : ""}`}>
          <AIcon name="bell" size={18} /><span>Alerts</span>{unreadAlertCount > 0 && <b>{unreadAlertCount > 99 ? "99+" : unreadAlertCount}</b>}
        </button>
        <span className="ad-live"><i />Live</span>
        <Badge label={tierMeta.label} color={tierMeta.color} dim={tierMeta.dim} />
      </header>

      {/* ── Main content ── */}
      <div className="sr-admin-workspace" style={{ flex: 1, overflowY: "auto", minHeight:0 }}>
        <div style={{ maxWidth: 1520, margin: "0 auto", padding: "30px clamp(16px, 3vw, 48px) 90px" }}>
          <section className="sr-admin-section" aria-label="Current workspace">
            <div className="sr-breadcrumb">Silk Road GH / Administration / {tabLabel}</div>
            <h1>{tabLabel}</h1>
            <p>{({alerts:"Live operational alerts, unread signals and recent administrative activity.",dashboard:"Marketplace performance, recent activity and operational priorities.",users:"Review accounts, manage access and handle removals with full audit history.",listings:"Moderate marketplace listings and protect buyers from misleading offers.",orders:"Track transaction progress, escrow states and order exceptions.",riders:"Manage rider accounts and monitor operational availability.",deliveries:"Review delivery progress, fulfillment and OTP completion.",finance:"Review settlement reporting, revenue and payment exceptions.",security:"Investigate suspicious activity and access-related events.",admins:"Manage administrators and assign individual permissions with Owner approval.",audit:"Search administrative actions and accountability records.",commission:"Review current rates, upcoming changes and seller notices.","payment-settings":"Configure supported payment collection methods safely.",removed_records:"Review withdrawn accounts and listings; restore eligible records."})[tab] || "Manage this area of the marketplace."}</p>
          </section>
          {tab === "alerts"     && <AlertsTab alerts={alerts} activity={alertActivity} loading={alertsLoading} error={alertsError} updatedAt={alertsUpdatedAt} onRefresh={refreshAlerts} readIds={readAlertIds} onRead={markAlertRead} onReadAll={markAllAlertsRead} go={goTo} />}
          {tab === "dashboard"  && <DashboardTab go={goTo} alerts={alerts.filter(item => item.severity === "critical" || item.severity === "warning")} />}
          {tab === "users"      && <UsersTab />}
          {tab === "listings"   && <ListingsTab />}
          {tab === "orders"     && <OrdersTab />}
          {tab === "riders"     && <RidersTab />}
          {tab === "deliveries" && <DeliveriesTab />}
          {tab === "finance"    && <><FinanceTab /><div style={{ marginTop: 36 }}><GroupPaymentQueueTab /><GroupSettlementTab /></div></>}
          {tab === "security"   && <SecurityTab />}
          {tab === "admins"     && <AdminsTab adminUser={adminUser} reAuthToken={reAuthToken} onNeedReAuth={handleNeedReAuth} />}
          {tab === "audit"      && <AuditTab />}
          {tab === "payment-settings" && adminUser?.tier === "owner" && <PaymentSettingsTab onNeedReAuth={handleNeedReAuth} />}
          {tab === "environment" && adminUser?.tier === "owner" && <MarketplaceEnvironmentTab onNeedReAuth={handleNeedReAuth} />}
          {tab === "commission" && adminUser?.tier === "owner" && <OwnerCommissionStudio adminToken={getAdminToken()} onNeedReAuth={handleNeedReAuth} />}
            {tab === "removed_records" && adminUser?.tier === "owner" && <RemovedRecordsPanel adminFetch={adminFetch} />}
        </div>
      </div>

      {/* Re-auth modal */}
      {showReAuth && (
        <ReAuthModal onSuccess={handleReAuthSuccess} onClose={() => { setShowReAuth(false); setReAuthCallback(null) }} />
      )}
    </div>
  )
}
