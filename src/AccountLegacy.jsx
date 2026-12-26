// Older flows kept as they were: rentals, services and the manual-payment order inbox.
import { scopedKey } from "./sessionGuard"
import { useState, useEffect, useRef } from "react"
import SellerCommissionNotices from "./SellerCommissionNotices"
import SellerRiderIdentitySlot from "./SellerRiderIdentitySlot"
import { updateProfile, changePassword, deleteAccount, getMyOrders, getSellingOrders, getMyListings, updateListing, deleteListing, getMyRentals, updateRentalBooking } from "./api"
import { getOrders, updateOrder, getSellerNotifications, markAllNotificationsRead } from "./OrderTracker"

const API_URL    = import.meta.env.VITE_API_URL || "http://localhost:5000/api"
const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace("/api", "")
  : "http://localhost:5000"
const UNIS = ["KNUST", "UG Legon", "Ashesi", "UDS", "UCC", "GIJ", "UHAS", "Other"]

const STATUS_STYLE = {
  "Delivered":            { bg: "#064e3b22", color: "#6ee7b7", border: "#065f46" },
  "Completed":            { bg: "#064e3b22", color: "#6ee7b7", border: "#065f46" },
  "In Escrow":            { bg: "#1e3a5f22", color: "#93c5fd", border: "#1d4ed8" },
  "Pending Confirmation": { bg: "#78350f22", color: "#fcd34d", border: "#92400e" },
  "Paid":                 { bg: "#064e3b22", color: "#6ee7b7", border: "#065f46" },
  "Pending":              { bg: "#78350f22", color: "#fcd34d", border: "#92400e" },
  "Refunded":             { bg: "#78350f22", color: "#fcd34d", border: "#92400e" },
  "Cancelled":            { bg: "#7f1d1d22", color: "#fca5a5", border: "#7f1d1d" },
  "Active":               { bg: "#1e3a5f22", color: "#93c5fd", border: "#1d4ed8" },
  "Flagged":              { bg: "#78350f22", color: "#fcd34d", border: "#92400e" },
}

const statusStyle = (s) => STATUS_STYLE[s] || STATUS_STYLE["Active"]

const inp = (err) => ({
  width: "100%", background: "#161616",
  border: `1px solid ${err ? "#991b1b" : "#222"}`,
  color: "#fff", padding: "12px 16px", borderRadius: "10px",
  fontSize: "14px", outline: "none", boxSizing: "border-box", fontFamily: "inherit",
})

async function geocodeAddress(address) {
  try {
    const query = encodeURIComponent(address + ", Ghana")
    const res   = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`,
      { headers: { "Accept-Language": "en", "User-Agent": "SilkRoadGH/1.0" } }
    )
    const data = await res.json()
    if (data && data.length > 0)
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
    return null
  } catch { return null }
}

// ── Stat Card ──────────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, sub, accent }) {
  return (
    <div style={{ background: "#141414", border: "1px solid #1e1e1e", borderRadius: "16px", padding: "18px", flex: 1, minWidth: "130px" }}>
      <div style={{ fontSize: "20px", marginBottom: "8px" }}>{icon}</div>
      <div style={{ fontSize: "22px", fontWeight: "800", color: accent || "#f0ede8", letterSpacing: "-0.02em" }}>{value}</div>
      <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>{label}</div>
      {sub && <div style={{ fontSize: "11px", color: "#444", marginTop: "2px" }}>{sub}</div>}
    </div>
  )
}

// Seller code entry for verified grouped checkouts; requires the normal buyer/seller login token.
export function GroupedSellerConfirmations({onConfirmed}) {
  const [orders,setOrders]=useState([]),[codes,setCodes]=useState({}),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false)
  const getToken=()=>localStorage.getItem("silkroad_token")||localStorage.getItem("token")||""
  const load=async()=>{
    const token=getToken();if(!token){setError("Sign in to view grouped deliveries.");return}
    setBusy(true);setError("")
    try{const r=await fetch(`${API_URL}/group-lifecycle/seller/orders`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok)throw Error(d.message||"Unable to load deliveries");setOrders(d.orders||[])}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{load()},[])
  const confirm=async o=>{
    const code=(codes[o.orderId]||"").trim();if(!/^\d{6}$/.test(code)){setError("Enter the six-digit code from the buyer.");return}
    if(!window.confirm("Only confirm after handing over the correct order and the buyer has inspected it. This does not release payment."))return
    setBusy(true);setError("");setNotice("")
    try{const r=await fetch(`${API_URL}/group-lifecycle/${encodeURIComponent(o.checkoutId)}/orders/${encodeURIComponent(o.orderId)}/confirm-delivery`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${getToken()}`},body:JSON.stringify({deliveryCode:code})});const d=await r.json();if(!r.ok||!d.verified)throw Error(d.message||"Code not accepted");setNotice("Delivery verified. Seller payout is still pending independent finance processing.");setCodes(v=>({...v,[o.orderId]:""}));await load();onConfirmed?.()}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section style={{background:"#141414",border:"1px solid #28231c",padding:18,borderRadius:14,marginBottom:22,display:"grid",gap:12}}>
    <h3 style={{margin:0,color:"#c8a97e",fontSize:15}}>Grouped delivery confirmations</h3>
    <p style={{margin:0,color:"#888",fontSize:12}}>Only enter the buyer's code after delivering the correct items. Confirmation does not mean funds have been paid out.</p>
    {error&&<p style={{color:"#fca5a5",fontSize:12}}>{error}</p>}{notice&&<p style={{color:"#6ee7b7",fontSize:12}}>{notice}</p>}
    <button onClick={load} disabled={busy} style={{padding:10,background:"#222",color:"#ddd",border:"1px solid #444",borderRadius:8,cursor:"pointer"}}>Refresh grouped sales</button>
    {orders.filter(o=>o.paymentStatus==="escrow_held"&&o.groupStatus==="verified").map(o=><div key={o.orderId} style={{padding:12,border:"1px solid #333",borderRadius:9,display:"grid",gap:8}}>
      <span style={{fontSize:12,color:"#ccc",overflowWrap:"anywhere"}}>Order {o.orderId} · Seller allocation GHS {Number(o.sellerAmount).toFixed(2)}</span>
      <input aria-label={`Delivery code for ${o.orderId}`} inputMode="numeric" maxLength={6} placeholder="Six-digit buyer code" value={codes[o.orderId]||""} onChange={e=>setCodes(v=>({...v,[o.orderId]:e.target.value.replace(/\D/g,"").slice(0,6)}))} style={inp(false)}/>
      <button disabled={busy||(codes[o.orderId]||"").length!==6} onClick={()=>confirm(o)} style={{padding:10,background:"#c8a97e",color:"#000",border:0,borderRadius:8,fontWeight:700,cursor:"pointer"}}>Confirm this seller order's delivery</button>
    </div>)}
    {!orders.some(o=>o.paymentStatus==="escrow_held"&&o.groupStatus==="verified")&&!busy&&<span style={{fontSize:12,color:"#777"}}>No funded grouped orders awaiting your delivery code.</span>}
  </section>
}

// ── Active Rentals — live backend lifecycle, never browser-local orders ─────────
export function ActiveRentals() {
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")
  const [expandedId, setExpandedId] = useState(null)
  const [disputeId, setDisputeId] = useState("")
  const [disputeReason, setDisputeReason] = useState("")

  const load = async () => {
    setLoading(true)
    setError("")
    try { setRentals(await getMyRentals()) }
    catch (e) { setError(e.message || "Could not load rentals.") }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const act = async (booking, action) => {
    if (busyId) return
    let body = {}
    if (action === "dispute") {
      const reason = disputeReason.trim()
      if (reason.length < 10) { setError("Please explain the issue in at least 10 characters."); return }
      body = { reason }
    }
    setBusyId(String(booking._id)); setError("")
    try {
      await updateRentalBooking(booking._id, action, body)
      setDisputeId(""); setDisputeReason("")
      await load()
    } catch (e) { setError(e.message || "Rental update failed.") }
    finally { setBusyId("") }
  }

  const labels = {
    awaiting_handover: "Awaiting owner handover",
    handed_over: "Handed over · renter action needed",
    in_use: "Rental in progress",
    return_requested: "Return requested",
    returned: "Returned",
    disputed: "Under dispute",
  }

  if (loading) return <div className="ac-empty"><div className="art">◷</div><h3>Loading rentals</h3><p>Checking your active rental agreements…</p></div>
  return <div className="ac-stack">
    {error && <div role="alert" className="ac-alert">{error}</div>}
    <div className="ac-rentals-intro"><div><h3>Rental agreements</h3><p>Live records shared by the renter and item owner. Actions update both accounts.</p></div><button type="button" className="ac-btn ghost sm" onClick={load} disabled={!!busyId}>Refresh</button></div>
    {rentals.length === 0 ? <div className="ac-empty"><div className="art">⌂</div><h3>No rental activity yet</h3><p>Confirmed rentals will appear here once payment is verified and the rental is activated.</p></div> :
      rentals.map(r => {
        const owner = r.viewerRole === "owner"
        const status = r.status || "awaiting_handover"
        const open = expandedId === String(r._id)
        const item = r.listing?.title || "Rental item"
        const action = owner && status === "awaiting_handover" ? "handover"
          : !owner && status === "handed_over" ? "receive"
          : !owner && status === "in_use" ? "request-return"
          : owner && status === "return_requested" ? "confirm-return" : null
        const actionLabel = ({ handover: "Confirm item handover", receive: "Confirm item received", "request-return": "Request return", "confirm-return": "Confirm returned item" })[action]
        return <article className="ac-card ac-rental-card" key={r._id}>
          <button type="button" className="ac-rental-summary" onClick={() => setExpandedId(open ? null : String(r._id))}>
            <span className="ac-rental-mark">R</span>
            <span className="ac-rental-title"><b>{item}</b><small>{owner ? "You are the item owner" : "You are the renter"} · {r.rentalDays} day{Number(r.rentalDays) === 1 ? "" : "s"}</small></span>
            <span className={`ac-chip ${status === "disputed" ? "red" : status === "returned" ? "green" : "gold"}`}>{labels[status] || status}</span>
            <span className="ac-rental-chevron">{open ? "−" : "+"}</span>
          </button>
          {open && <div className="ac-rental-detail">
            <div className="ac-rental-facts"><span>Rental amount <b>₵{Number(r.rentalAmount || 0).toFixed(2)}</b></span><span>Started <b>{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}</b></span>{r.dueAt && <span>Due <b>{new Date(r.dueAt).toLocaleDateString()}</b></span>}</div>
            {status === "disputed" && <p className="ac-rental-warning">This rental is under dispute. Further lifecycle actions are locked while it is reviewed.</p>}
            {action && <button type="button" className="ac-btn primary" disabled={busyId === String(r._id)} onClick={() => act(r, action)}>{busyId === String(r._id) ? "Updating…" : actionLabel}</button>}
            {["handed_over", "in_use", "return_requested"].includes(status) && <div className="ac-rental-dispute">
              {disputeId === String(r._id) ? <>
                <textarea value={disputeReason} onChange={e => setDisputeReason(e.target.value)} placeholder="Describe the issue (at least 10 characters)" rows={3} />
                <div><button type="button" className="ac-btn ghost sm" onClick={() => { setDisputeId(""); setDisputeReason("") }}>Cancel</button><button type="button" className="ac-btn danger sm" disabled={busyId === String(r._id)} onClick={() => act(r, "dispute")}>Submit dispute</button></div>
              </> : <button type="button" className="ac-link danger" onClick={() => { setDisputeId(String(r._id)); setDisputeReason("") }}>Report a rental problem</button>}
            </div>}
          </div>}
        </article>
      })}
  </div>
}

// ── Active Services ────────────────────────────────────────────────────────────
export function ActiveServices() {
  const [services, setServices]     = useState(() => {
    try { return Object.values(getOrders()).filter(o => o.type === "service" && !o.providerConfirmed && !o.cancelled) }
    catch { return [] }
  })
  const [expandedId, setExpandedId] = useState(null)

  const confirm = (id) => {
    updateOrder(id, { providerConfirmed: true, expiresAt: Date.now() })
    setServices(s => s.filter(x => x.id !== id))
  }

  if (!services.length) return (
    <div style={{ background: "#141414", borderRadius: "14px", padding: "40px 24px", border: "1px solid #1e1e1e", textAlign: "center", color: "#444", fontSize: "13px" }}>
      <div style={{ fontSize: "28px", marginBottom: "10px" }}>🛠️</div>No active services.
    </div>
  )

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {services.map(s => {
        const open = expandedId === s.id
        return (
          <div key={s.id} style={{ background: "#141414", borderRadius: "14px", border: "1px solid #1e1e1e", overflow: "hidden" }}>
            <div style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }} onClick={() => setExpandedId(open ? null : s.id)}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "14px", fontWeight: "600", color: "#f0ede8", marginBottom: "3px" }}>{s.service?.title || "Service"}</div>
                <div style={{ fontSize: "12px", color: "#555" }}>ID: <span style={{ color: "#c8a97e", fontFamily: "monospace" }}>{s.id}</span></div>
              </div>
              <span style={{ fontSize: "11px", fontWeight: "700", background: "#1e3a5f22", color: "#93c5fd", border: "1px solid #1d4ed8", padding: "3px 10px", borderRadius: "20px" }}>Active</span>
            </div>
            {open && (
              <div style={{ padding: "0 18px 18px", borderTop: "1px solid #1e1e1e", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ paddingTop: "14px", background: "#0d0d0d", borderRadius: "10px", padding: "14px", fontSize: "13px", display: "flex", flexDirection: "column", gap: "7px" }}>
                  <div>💰 You receive: <span style={{ color: "#c8a97e", fontWeight: "700" }}>₵{s.providerGets}</span></div>
                  <div>📋 Type: <span style={{ color: "#888" }}>{s.service?.liveSession ? "🔴 Live Session" : s.service?.delivery === "online" ? "🌐 Online" : "📍 In-Person"}</span></div>
                  {s.buyerConfirmed
                    ? <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "8px", padding: "8px 12px", color: "#6ee7b7", fontSize: "12px" }}>✅ Buyer confirmed — confirm to release payment</div>
                    : <div style={{ background: "#1a1a1a", border: "1px solid #222", borderRadius: "8px", padding: "8px 12px", color: "#555", fontSize: "12px" }}>⏳ Waiting for buyer confirmation</div>}
                </div>
                <button onClick={() => confirm(s.id)} style={{ background: "#064e3b", border: "1px solid #065f46", color: "#6ee7b7", padding: "13px", borderRadius: "12px", fontWeight: "700", cursor: "pointer", fontSize: "14px", fontFamily: "inherit" }}>
                  ✅ I've Completed This Service
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Delivery Request Modal ─────────────────────────────────────────────────────
function DeliveryRequestModal({ notification, user, onClose, onRequested }) {
  const [pickupMode, setPickupMode]           = useState("gps")
  const [pickupLat, setPickupLat]             = useState("")
  const [pickupLng, setPickupLng]             = useState("")
  const [pickupAddress, setPickupAddress]     = useState("")
  const [pickupResolved, setPickupResolved]   = useState(false)
  const [locLoading, setLocLoading]           = useState(false)
  const [geocodeLoading, setGeocodeLoading]   = useState(false)

  const parsedDrop = (() => {
    if (!notification.location) return { lat: "", lng: "" }
    const parts = notification.location.toString().split(",")
    if (parts.length >= 2) {
      const lat = parseFloat(parts[0].trim())
      const lng = parseFloat(parts[1].trim())
      if (!isNaN(lat) && !isNaN(lng)) return { lat: lat.toString(), lng: lng.toString() }
    }
    return { lat: "", lng: "" }
  })()

  const [dropLat, setDropLat]                       = useState(parsedDrop.lat)
  const [dropLng, setDropLng]                       = useState(parsedDrop.lng)
  const [dropAddress, setDropAddress]               = useState(notification.location || "")
  const [dropResolved, setDropResolved]             = useState(!!(parsedDrop.lat && parsedDrop.lng))
  const [dropGeocodeLoading, setDropGeocodeLoading] = useState(false)
  const [quote, setQuote]                           = useState(null)
  const [quoteLoading, setQuoteLoading]             = useState(false)
  const [requesting, setRequesting]                 = useState(false)
  const [done, setDone]                             = useState(false)
  const [error, setError]                           = useState("")
  const token = localStorage.getItem("silkroad_token")

  const detectPickup = () => {
    setLocLoading(true); setError(""); setPickupResolved(false)
    if (!navigator.geolocation) { setError("GPS not supported. Use Type Address."); setLocLoading(false); return }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude.toFixed(6)
        const lng = pos.coords.longitude.toFixed(6)
        setPickupLat(lat); setPickupLng(lng)
        setPickupAddress(`${lat}, ${lng}`)
        setPickupResolved(true); setLocLoading(false)
      },
      () => { setError("GPS denied. Use Type Address instead."); setPickupMode("manual"); setLocLoading(false) },
      { timeout: 10000 }
    )
  }

  const geocodePickup = async () => {
    if (!pickupAddress.trim()) { setError("Enter your address first."); return }
    setGeocodeLoading(true); setError(""); setPickupResolved(false)
    const result = await geocodeAddress(pickupAddress)
    if (result) {
      setPickupLat(result.lat.toString()); setPickupLng(result.lng.toString())
      setPickupResolved(true)
    } else { setError("Could not find that address. Add more detail like the university name.") }
    setGeocodeLoading(false)
  }

  const geocodeDrop = async () => {
    if (!dropAddress.trim()) { setError("Enter buyer address first."); return }
    setDropGeocodeLoading(true); setError(""); setDropResolved(false)
    const result = await geocodeAddress(dropAddress)
    if (result) {
      setDropLat(result.lat.toString()); setDropLng(result.lng.toString())
      setDropResolved(true)
    } else { setError("Could not find buyer address. Add the university name.") }
    setDropGeocodeLoading(false)
  }

  const handleGetQuote = async () => {
    setError("")
    if (!pickupResolved || !pickupLat || !pickupLng) { setError("Resolve your pickup location first."); return }
    if (!dropResolved   || !dropLat   || !dropLng)   { setError("Resolve the buyer's drop-off location first."); return }
    setQuoteLoading(true)
    try {
      const res  = await fetch(`${API_URL}/deliveries/quote`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickupLat: Number(pickupLat), pickupLng: Number(pickupLng), dropLat: Number(dropLat), dropLng: Number(dropLng) }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || "Could not calculate quote."); setQuoteLoading(false); return }
      setQuote(data)
    } catch { setError("Network error. Try again.") }
    setQuoteLoading(false)
  }

  const handleRequestRider = async () => {
    setRequesting(true); setError("")
    try {
      const res = await fetch(`${API_URL}/deliveries`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orderId:       notification.orderId,
          localOrderId:  notification.orderId?.startsWith("SR-") ? notification.orderId : null,
          pickupLat:     Number(pickupLat), pickupLng: Number(pickupLng),
          pickupAddress: pickupAddress || `${pickupLat}, ${pickupLng}`,
          dropLat:       Number(dropLat), dropLng: Number(dropLng),
          dropAddress:   dropAddress || notification.location || `${dropLat}, ${dropLng}`,
          sellerContact: user?.phone || "",
          buyerContact:  notification.buyerContact || "",
          itemTitle:     notification.itemTitle || "Package",
          itemImage:     notification.itemImage  || "",
          notes:         "",
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || "Could not request rider."); setRequesting(false); return }
      setDone(true); onRequested(data)
    } catch { setError("Network error. Try again."); setRequesting(false) }
  }

  const fieldStyle = { width: "100%", background: "#161616", border: "1px solid #1e1e1e", color: "#fff", padding: "11px 14px", borderRadius: "10px", fontSize: "14px", outline: "none", boxSizing: "border-box", fontFamily: "inherit" }
  const canGetQuote = pickupResolved && dropResolved

  return (
    <div className="modal-backdrop" style={{ position: "fixed", inset: 0, background: "#000000dd", zIndex: 600, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }} onClick={onClose}>
      <div className="modal-content" style={{ background: "#111", borderRadius: "20px", width: "100%", maxWidth: "500px", maxHeight: "92vh", overflowY: "auto", border: "1px solid #1e1e1e" }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: "18px 24px", borderBottom: "1px solid #1a1a1a", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, background: "#111", zIndex: 1 }}>
          <span style={{ fontSize: "17px", fontWeight: "700" }}>🛵 Request a Rider</span>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#555", fontSize: "22px", cursor: "pointer", minHeight: "auto" }}>✕</button>
        </div>
        <div style={{ padding: "22px", display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ background: "#161616", borderRadius: "12px", padding: "14px", fontSize: "13px", color: "#888", display: "flex", flexDirection: "column", gap: "7px" }}>
            <div>📦 <span style={{ color: "#c8a97e", fontWeight: "700" }}>{notification.itemTitle}</span></div>
            <div>💰 Order: <span style={{ color: "#aaa" }}>₵{notification.amount}</span></div>
            {notification.buyerContact && <div>📞 Buyer: <span style={{ color: "#aaa" }}>{notification.buyerContact}</span></div>}
          </div>

          {!done ? (
            <>
              {/* Pickup */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ fontSize: "12px", color: "#c8a97e", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".06em" }}>📍 Your Location (Pickup)</div>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[["gps", "📍 Use GPS"], ["manual", "✏️ Type Address"]].map(([mode, label]) => (
                    <button key={mode} onClick={() => { setPickupMode(mode); setPickupResolved(false); setError("") }}
                      style={{ flex: 1, padding: "10px", borderRadius: "10px", border: `1.5px solid ${pickupMode === mode ? "#c8a97e" : "#1e1e1e"}`, background: pickupMode === mode ? "#c8a97e18" : "#161616", color: pickupMode === mode ? "#c8a97e" : "#666", cursor: "pointer", fontWeight: "700", fontSize: "13px", fontFamily: "inherit" }}>
                      {label}
                    </button>
                  ))}
                </div>
                {pickupMode === "gps" ? (
                  <button onClick={detectPickup} disabled={locLoading}
                    style={{ width: "100%", background: pickupResolved ? "#064e3b" : "#1a1a1a", border: `1px solid ${pickupResolved ? "#065f46" : "#2a2a2a"}`, color: pickupResolved ? "#6ee7b7" : "#c8a97e", padding: "13px", borderRadius: "10px", cursor: locLoading ? "not-allowed" : "pointer", fontWeight: "700", fontSize: "14px", fontFamily: "inherit" }}>
                    {locLoading ? "⏳ Detecting..." : pickupResolved ? `✅ GPS: ${parseFloat(pickupLat).toFixed(4)}, ${parseFloat(pickupLng).toFixed(4)}` : "📍 Tap to Detect My Location"}
                  </button>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <input placeholder="e.g. KNUST Main Gate, Kumasi" value={pickupAddress} onChange={e => { setPickupAddress(e.target.value); setPickupResolved(false) }} style={fieldStyle} />
                    <button onClick={geocodePickup} disabled={geocodeLoading || !pickupAddress.trim()}
                      style={{ background: "#c8a97e18", border: "1px solid #c8a97e44", color: "#c8a97e", padding: "11px", borderRadius: "10px", cursor: (geocodeLoading || !pickupAddress.trim()) ? "not-allowed" : "pointer", fontWeight: "700", fontSize: "13px", fontFamily: "inherit", opacity: (geocodeLoading || !pickupAddress.trim()) ? 0.6 : 1 }}>
                      {geocodeLoading ? "⏳ Finding..." : "🗺️ Find on Map"}
                    </button>
                    {pickupResolved && <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "10px", padding: "10px 14px", fontSize: "12px", color: "#6ee7b7" }}>✅ Found: {parseFloat(pickupLat).toFixed(4)}, {parseFloat(pickupLng).toFixed(4)}</div>}
                  </div>
                )}
              </div>

              {/* Drop */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ fontSize: "12px", color: "#6ee7b7", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".06em" }}>🎯 Buyer Location (Drop-off)</div>
                {dropResolved && parsedDrop.lat ? (
                  <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "12px", padding: "12px 16px", fontSize: "13px", color: "#6ee7b7", display: "flex", flexDirection: "column", gap: "5px" }}>
                    <div>✅ Buyer shared GPS at checkout</div>
                    <div style={{ fontFamily: "monospace", fontSize: "11px", color: "#444" }}>{parseFloat(dropLat).toFixed(4)}, {parseFloat(dropLng).toFixed(4)}</div>
                    {notification.landmark && <div style={{ fontSize: "12px", color: "#888" }}>🗺️ {notification.landmark}</div>}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ background: "#78350f18", border: "1px solid #92400e", borderRadius: "10px", padding: "10px 14px", fontSize: "12px", color: "#fcd34d" }}>
                      ⚠️ Buyer entered address manually. Type it below to estimate distance.
                    </div>
                    <input placeholder={notification.location || "e.g. Mensah Sarbah Hall, UG Legon"} value={dropAddress} onChange={e => { setDropAddress(e.target.value); setDropResolved(false) }} style={fieldStyle} />
                    <button onClick={geocodeDrop} disabled={dropGeocodeLoading || !dropAddress.trim()}
                      style={{ background: "#064e3b18", border: "1px solid #065f46", color: "#6ee7b7", padding: "11px", borderRadius: "10px", cursor: (dropGeocodeLoading || !dropAddress.trim()) ? "not-allowed" : "pointer", fontWeight: "700", fontSize: "13px", fontFamily: "inherit", opacity: (dropGeocodeLoading || !dropAddress.trim()) ? 0.6 : 1 }}>
                      {dropGeocodeLoading ? "⏳ Finding..." : "🗺️ Find Buyer Location"}
                    </button>
                    {dropResolved && <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "10px", padding: "10px 14px", fontSize: "12px", color: "#6ee7b7" }}>✅ Found: {parseFloat(dropLat).toFixed(4)}, {parseFloat(dropLng).toFixed(4)}</div>}
                  </div>
                )}
              </div>

              {error && <div style={{ background: "#7f1d1d18", border: "1px solid #7f1d1d", borderRadius: "10px", padding: "12px 14px", fontSize: "13px", color: "#fca5a5" }}>⚠️ {error}</div>}

              <div style={{ display: "flex", gap: "8px" }}>
                <div style={{ flex: 1, background: pickupResolved ? "#064e3b18" : "#1a1a1a", border: `1px solid ${pickupResolved ? "#065f46" : "#222"}`, borderRadius: "10px", padding: "10px", textAlign: "center", fontSize: "12px", color: pickupResolved ? "#6ee7b7" : "#444" }}>
                  {pickupResolved ? "✅ Pickup Ready" : "⏳ Pickup Needed"}
                </div>
                <div style={{ flex: 1, background: dropResolved ? "#064e3b18" : "#1a1a1a", border: `1px solid ${dropResolved ? "#065f46" : "#222"}`, borderRadius: "10px", padding: "10px", textAlign: "center", fontSize: "12px", color: dropResolved ? "#6ee7b7" : "#444" }}>
                  {dropResolved ? "✅ Drop-off Ready" : "⏳ Drop-off Needed"}
                </div>
              </div>

              {quote && (
                <div style={{ background: "#1a1a1a", border: "1px solid #c8a97e44", borderRadius: "14px", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ fontSize: "11px", color: "#c8a97e", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".08em" }}>📋 DELIVERY QUOTE</div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#666" }}><span>Distance</span><span style={{ color: "#aaa" }}>{quote.distanceKm} km</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#666" }}><span>Base fee</span><span style={{ color: "#aaa" }}>₵5.00</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#666" }}><span>{quote.distanceKm}km × ₵2.50</span><span style={{ color: "#aaa" }}>₵{(quote.distanceKm * 2.5).toFixed(2)}</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "20px", fontWeight: "800", color: "#c8a97e", borderTop: "1px solid #222", paddingTop: "10px", letterSpacing: "-0.02em" }}><span>Rider Fee</span><span>₵{quote.deliveryFee}</span></div>
                  <div style={{ fontSize: "12px", color: "#555" }}>Paid to rider on OTP confirmation by buyer.</div>
                </div>
              )}

              {!quote ? (
                <button onClick={handleGetQuote} disabled={!canGetQuote || quoteLoading}
                  style={{ background: canGetQuote ? "#c8a97e" : "#1a1a1a", border: "none", color: canGetQuote ? "#000" : "#444", padding: "15px", borderRadius: "12px", fontWeight: "700", cursor: (!canGetQuote || quoteLoading) ? "not-allowed" : "pointer", fontSize: "15px", fontFamily: "inherit", opacity: quoteLoading ? 0.7 : 1 }}>
                  {quoteLoading ? "⏳ Calculating..." : canGetQuote ? "📐 Get Delivery Quote" : "⚠️ Resolve both locations first"}
                </button>
              ) : (
                <div style={{ display: "flex", gap: "10px" }}>
                  <button onClick={() => setQuote(null)}
                    style={{ flex: 1, background: "#161616", border: "1px solid #222", color: "#888", padding: "13px", borderRadius: "12px", cursor: "pointer", fontWeight: "600", fontSize: "14px", fontFamily: "inherit" }}>
                    ← Recalculate
                  </button>
                  <button onClick={handleRequestRider} disabled={requesting}
                    style={{ flex: 2, background: "#c8a97e", border: "none", color: "#000", padding: "13px", borderRadius: "12px", fontWeight: "700", cursor: requesting ? "not-allowed" : "pointer", fontSize: "15px", fontFamily: "inherit", opacity: requesting ? 0.7 : 1 }}>
                    {requesting ? "⏳ Broadcasting..." : "🛵 Request Rider Now"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "20px 0", display: "flex", flexDirection: "column", gap: "16px", alignItems: "center" }}>
              <div style={{ fontSize: "56px" }}>✅</div>
              <div style={{ fontSize: "20px", fontWeight: "800", color: "#6ee7b7" }}>Riders Notified!</div>
              <div style={{ fontSize: "13px", color: "#888", lineHeight: "1.7" }}>All online riders have been notified. You'll get an alert the moment one accepts.</div>
              {quote && (
                <div style={{ background: "#1a1a1a", borderRadius: "12px", padding: "14px", fontSize: "13px", color: "#666", width: "100%", textAlign: "left", display: "flex", flexDirection: "column", gap: "7px" }}>
                  <div>📦 {notification.itemTitle}</div>
                  <div>📏 {quote.distanceKm} km · 🛵 ₵{quote.deliveryFee}</div>
                </div>
              )}
              <button className="btn-gold" onClick={onClose} style={{ width: "100%", padding: "14px", borderRadius: "12px", fontSize: "15px" }}>Back to Notifications</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Self Delivery Modal ────────────────────────────────────────────────────────
function SelfDeliveryModal({ notification, onClose }) {
  const [step, setStep]         = useState("info")
  const [otp, setOtp]           = useState("")
  const [otpInput, setOtpInput] = useState("")
  const [otpError, setOtpError] = useState("")

  const generateOTP = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    setOtp(code)
    try {
      const otps = JSON.parse(localStorage.getItem(scopedKey("silkroad_delivery_otps")) || "{}")
      otps[notification.orderId] = { otp: code, createdAt: Date.now(), expiresAt: Date.now() + 30 * 60 * 1000 }
      localStorage.setItem(scopedKey("silkroad_delivery_otps"), JSON.stringify(otps))
    } catch {}
    setStep("enter_otp")
  }

  const handleConfirm = () => {
    setOtpError("")
    if (otpInput.trim() !== otp) { setOtpError("Incorrect OTP. Ask the buyer to check again."); return }
    setStep("done")
  }

  return (
    <div className="modal-backdrop" style={{ position: "fixed", inset: 0, background: "#000000dd", zIndex: 600, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }} onClick={onClose}>
      <div className="modal-content" style={{ background: "#111", borderRadius: "20px", width: "100%", maxWidth: "420px", border: "1px solid #1e1e1e" }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: "18px 24px", borderBottom: "1px solid #1a1a1a", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "17px", fontWeight: "700" }}>📍 Deliver Myself</span>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#555", fontSize: "22px", cursor: "pointer", minHeight: "auto" }}>✕</button>
        </div>
        <div style={{ padding: "22px", display: "flex", flexDirection: "column", gap: "16px" }}>
          {step === "info" && (
            <>
              <div style={{ background: "#161616", borderRadius: "12px", padding: "14px", fontSize: "13px", color: "#888", display: "flex", flexDirection: "column", gap: "7px" }}>
                <div>📦 <span style={{ color: "#c8a97e", fontWeight: "700" }}>{notification.itemTitle}</span></div>
                {notification.buyerContact && <div>📞 Buyer: <span style={{ color: "#aaa" }}>{notification.buyerContact}</span></div>}
                {notification.location    && <div>📍 Location: <span style={{ color: "#aaa" }}>{notification.location}</span></div>}
                {notification.landmark    && <div>🗺️ Landmark: <span style={{ color: "#aaa" }}>{notification.landmark}</span></div>}
              </div>
              <div style={{ background: "#1e3a5f18", border: "1px solid #1d4ed8", borderRadius: "12px", padding: "14px", fontSize: "13px", color: "#93c5fd", lineHeight: "1.8" }}>
                <div style={{ fontWeight: "700", marginBottom: "8px" }}>📋 How it works:</div>
                <div>1. Deliver the item to the buyer</div>
                <div>2. Tap below — an OTP is sent to the buyer's screen</div>
                <div>3. Buyer reads you the OTP verbally</div>
                <div>4. Enter it here to confirm delivery</div>
                <div>5. Payment released ✅</div>
              </div>
              <button className="btn-gold" onClick={generateOTP} style={{ padding: "14px", borderRadius: "12px", fontSize: "15px" }}>
                ✅ I've Delivered — Generate OTP
              </button>
              <button onClick={onClose} style={{ background: "transparent", border: "1px solid #222", color: "#555", padding: "12px", borderRadius: "12px", cursor: "pointer", fontWeight: "600", fontSize: "14px", fontFamily: "inherit" }}>
                Not Yet — Close
              </button>
            </>
          )}
          {step === "enter_otp" && (
            <>
              <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "12px", padding: "16px", fontSize: "13px", color: "#6ee7b7", textAlign: "center" }}>
                <div style={{ fontSize: "24px", marginBottom: "10px" }}>📱</div>
                <div style={{ fontWeight: "700", marginBottom: "6px" }}>OTP sent to buyer's screen</div>
                <div style={{ fontSize: "12px", color: "#888" }}>Ask the buyer to open their order tracker and read you the 6-digit code</div>
              </div>
              <div>
                <div style={{ fontSize: "11px", color: "#555", fontWeight: "600", marginBottom: "8px", textTransform: "uppercase", letterSpacing: ".06em" }}>ENTER THE OTP THE BUYER GIVES YOU</div>
                <input
                  placeholder="000000"
                  value={otpInput}
                  onChange={e => { setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6)); setOtpError("") }}
                  maxLength={6}
                  style={{ width: "100%", background: "#161616", border: `1px solid ${otpError ? "#991b1b" : "#1e1e1e"}`, color: "#c8a97e", padding: "16px", borderRadius: "12px", fontSize: "28px", fontWeight: "900", fontFamily: "monospace", letterSpacing: ".2em", textAlign: "center", outline: "none", boxSizing: "border-box" }}
                />
                {otpError && <div style={{ background: "#7f1d1d18", border: "1px solid #7f1d1d", borderRadius: "10px", padding: "10px 14px", fontSize: "13px", color: "#fca5a5", marginTop: "8px" }}>⚠️ {otpError}</div>}
              </div>
              <button onClick={handleConfirm} disabled={otpInput.length !== 6}
                style={{ background: "#c8a97e", border: "none", padding: "15px", borderRadius: "12px", fontWeight: "700", cursor: otpInput.length !== 6 ? "not-allowed" : "pointer", fontSize: "15px", color: "#000", fontFamily: "inherit", opacity: otpInput.length !== 6 ? 0.5 : 1 }}>
                ✅ Confirm OTP & Complete Delivery
              </button>
            </>
          )}
          {step === "done" && (
            <>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "56px", marginBottom: "12px" }}>🎉</div>
                <div style={{ fontSize: "20px", fontWeight: "800", color: "#6ee7b7", marginBottom: "8px" }}>Delivery Confirmed!</div>
                <div style={{ fontSize: "13px", color: "#888" }}>OTP verified. Payment released.</div>
              </div>
              <button className="btn-gold" onClick={onClose} style={{ padding: "14px", borderRadius: "12px", fontSize: "15px" }}>Done</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Notifications Tab ──────────────────────────────────────────────────────────
const NOTIFICATIONS_KEY = () => scopedKey("silkroad_seller_notifications")

export function NotificationsTab({ user, onSaleComplete }) {
  const [notifications, setNotifications]     = useState([])
  const [expandedId, setExpandedId]           = useState(null)
  const [deliveryModal, setDeliveryModal]     = useState(null)
  const [selfDeliveryModal, setSelfDelivery]  = useState(null)
  const [requestedOrders, setRequestedOrders] = useState({})
  const [clearConfirm, setClearConfirm]       = useState(false)
  const socketRef                             = useRef(null)

  useEffect(() => {
    if (user?._id) {
      setNotifications(getSellerNotifications(user._id))
      markAllNotificationsRead(user._id)
    }
  }, [user?._id])

  // ── sale_completed socket listener ───────────────────────────────────────
  // When rider confirms OTP on any device, backend pushes sale_completed
  // to seller's socket. We catch it here and bubble it up to refresh stats.
  useEffect(() => {
    if (!user?._id) return
    import("socket.io-client").then(({ io }) => {
      if (socketRef.current) return
      const s = io(SOCKET_URL, {
        autoConnect: true, reconnection: true,
        reconnectionDelay: 1000, reconnectionAttempts: Infinity,
        transports: ["websocket", "polling"],
      })
      s.on("connect", () => s.emit("register_seller", String(user._id)))
      s.on("sale_completed", (data) => {
        if (onSaleComplete) onSaleComplete(data)
      })
      socketRef.current = s
    }).catch(() => {})
    return () => {
      if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null }
    }
  }, [user?._id])

  const fmt = (ts) => {
    const d = Date.now() - ts
    if (d < 60000)    return "Just now"
    if (d < 3600000)  return `${Math.floor(d / 60000)}m ago`
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`
    return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  }

  const handleClearAll = () => {
    if (!clearConfirm) { setClearConfirm(true); return }
    try {
      const all      = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY()) || "[]")
      const filtered = all.filter(n => n.sellerId !== String(user._id))
      localStorage.setItem(NOTIFICATIONS_KEY(), JSON.stringify(filtered))
    } catch {}
    setNotifications([])
    setClearConfirm(false)
  }

  const commissionToken = localStorage.getItem("silkroad_token") || localStorage.getItem("token") || ""

  if (!notifications.length) return (
    <>
      <SellerCommissionNotices userToken={commissionToken} />
      <div style={{ background: "#141414", borderRadius: "14px", padding: "40px 24px", border: "1px solid #1e1e1e", textAlign: "center", color: "#777" }}>
        <div style={{ fontSize: "30px", marginBottom: "12px" }}>🔔</div>
        <div style={{ fontSize: "15px", fontWeight: "600", color: "#aaa", marginBottom: "6px" }}>No order notifications yet</div>
        <div style={{ fontSize: "13px" }}>New orders appear here when buyers place them.</div>
      </div>
    </>
  )

  return (
    <>
      <SellerCommissionNotices userToken={commissionToken} />
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "14px" }}>
        {!clearConfirm ? (
          <button onClick={() => setClearConfirm(true)}
            style={{ background: "transparent", border: "1px solid #2a2a2a", color: "#555", padding: "8px 16px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "12px", fontFamily: "inherit" }}>
            🗑️ Clear All
          </button>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "12px", color: "#fca5a5" }}>Delete all {notifications.length} notifications?</span>
            <button onClick={() => setClearConfirm(false)}
              style={{ background: "#161616", border: "1px solid #222", color: "#888", padding: "7px 12px", borderRadius: "8px", cursor: "pointer", fontSize: "12px", fontFamily: "inherit" }}>Cancel</button>
            <button onClick={handleClearAll}
              style={{ background: "#7f1d1d", border: "1px solid #991b1b", color: "#fca5a5", padding: "7px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "12px", fontFamily: "inherit" }}>Yes, Clear All</button>
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {notifications.map(n => {
          const open        = expandedId === n.id
          const hasDelivery = requestedOrders[n.orderId]
          return (
            <div key={n.id} style={{ background: n.status === "unread" ? "#161a1e" : "#141414", border: `1px solid ${n.status === "unread" ? "#c8a97e33" : "#1e1e1e"}`, borderRadius: "14px", overflow: "hidden" }}>
              <div style={{ padding: "16px 18px", cursor: "pointer", display: "flex", gap: "12px", alignItems: "flex-start" }} onClick={() => setExpandedId(open ? null : n.id)}>
                <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#1e1e1e", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {n.itemImage ? <img src={n.itemImage} alt={n.itemTitle} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: "18px" }}>🛒</span>}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                    {n.status === "unread" && <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#c8a97e", flexShrink: 0 }} />}
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#f0ede8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>🛒 {n.itemTitle}</div>
                  </div>
                  <div style={{ fontSize: "12px", color: "#888", marginBottom: "3px" }}>
                    <span style={{ color: "#c8a97e", fontWeight: "700" }}>₵{n.amount?.toLocaleString()}</span> · {n.buyerName}
                  </div>
                  <div style={{ fontSize: "11px", color: "#444" }}>{fmt(n.createdAt)} · {open ? "▲ Hide" : "▼ Details"}</div>
                </div>
              </div>

              {open && (
                <div style={{ borderTop: "1px solid #1e1e1e", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ background: "#0d0d0d", borderRadius: "10px", padding: "14px", fontSize: "13px", display: "flex", flexDirection: "column", gap: "9px" }}>
                    <div style={{ fontSize: "10px", color: "#444", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".08em" }}>ORDER DETAILS</div>
                    {[
                      ["Order ID", <span style={{ color: "#c8a97e", fontFamily: "monospace", fontWeight: "700" }}>{n.orderId}</span>],
                      ["Amount",   <span style={{ color: "#6ee7b7", fontWeight: "700" }}>₵{n.amount?.toLocaleString()}</span>],
                      ["Payment",  <span style={{ color: "#888" }}>{n.paymentMethod === "paystack" ? "⚡ Paystack" : "📱 Manual MoMo"}</span>],
                      n.paymentRef  && ["Ref",      <span style={{ color: "#444", fontSize: "11px", fontFamily: "monospace" }}>{n.paymentRef}</span>],
                      ["Delivery",  <span style={{ color: "#888" }}>{n.deliveryMethod === "rider" ? "🛵 Rider" : "📍 Pickup"}</span>],
                      n.location    && ["Location", <span style={{ color: "#888", fontSize: "11px", fontFamily: "monospace" }}>{n.location}</span>],
                      n.landmark    && ["Landmark", <span style={{ color: "#888" }}>{n.landmark}</span>],
                      n.promoCode   && ["Promo",    <span style={{ color: "#6ee7b7" }}>🎟️ {n.promoCode} (-₵{n.discount})</span>],
                    ].filter(Boolean).map(([label, val]) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                        <span style={{ color: "#555", flexShrink: 0 }}>{label}</span>{val}
                      </div>
                    ))}
                  </div>

                  {n.buyerContact && (
                    <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "10px", padding: "14px 16px" }}>
                      <div style={{ fontSize: "10px", color: "#6ee7b7", fontWeight: "700", letterSpacing: ".08em", marginBottom: "6px" }}>🔓 BUYER CONTACT</div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: "#6ee7b7" }}>{n.buyerContact}</div>
                    </div>
                  )}

                  {!hasDelivery ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <div style={{ fontSize: "11px", color: "#555", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".06em" }}>HOW WILL YOU DELIVER THIS?</div>
                      <div style={{ display: "flex", gap: "10px" }}>
                        <button onClick={() => setSelfDelivery(n)}
                          style={{ flex: 1, background: "#1e3a5f18", border: "1px solid #1d4ed8", color: "#93c5fd", padding: "14px 10px", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "13px", fontFamily: "inherit", lineHeight: "1.5" }}>
                          📍 Deliver<br />Myself
                        </button>
                        <button onClick={() => setDeliveryModal(n)}
                          style={{ flex: 1, background: "#c8a97e18", border: "1px solid #c8a97e44", color: "#c8a97e", padding: "14px 10px", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "13px", fontFamily: "inherit", lineHeight: "1.5" }}>
                          🛵 Request<br />a Rider
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: "#064e3b18", border: "1px solid #065f46", borderRadius: "12px", padding: "12px 14px", fontSize: "13px", color: "#6ee7b7" }}>
                      ✅ Rider requested · ₵{hasDelivery.deliveryFee} · {hasDelivery.distanceKm}km
                    </div>
                  )}

                  {(n.deliveryMethod === "rider" || hasDelivery) && <SellerRiderIdentitySlot localOrderId={n.orderId} />}

                  <div style={{ background: "#78350f18", border: "1px solid #92400e", borderRadius: "10px", padding: "12px 14px", fontSize: "12px", color: "#fcd34d", lineHeight: "1.6" }}>
                    ⚠️ Payment in escrow. Released when buyer confirms delivery via OTP.
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {deliveryModal && (
        <DeliveryRequestModal
          notification={deliveryModal}
          user={user}
          onClose={() => setDeliveryModal(null)}
          onRequested={(data) => {
            setRequestedOrders(prev => ({ ...prev, [deliveryModal.orderId]: data.delivery }))
            setDeliveryModal(null)
          }}
        />
      )}

      {selfDeliveryModal && (
        <SelfDeliveryModal notification={selfDeliveryModal} onClose={() => setSelfDelivery(null)} />
      )}
    </>
  )
}

// ── Main Account ───────────────────────────────────────────────────────────────
