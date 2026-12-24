import { useEffect, useState } from "react"
import { getListings } from "./api"
import "./PublishedServiceRequests.css"

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "")
const CATEGORIES = ["All", "Lessons", "Photography", "Cleaning", "Design", "Entertainment", "Career", "Other"]

async function call(path, method = "GET", body) {
  const token = localStorage.getItem("silkroad_token")
  if (!token) throw new Error("Please sign in to your Silk Road account.")
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || "Request failed.")
  return data
}

export default function PublishedServiceRequests({ initialListing = null }) {
  const [checkout, setCheckout] = useState(null)
  const [payerEmail, setPayerEmail] = useState("")
  const [buyerRef, setBuyerRef] = useState("")
  const [disputeReason, setDisputeReason] = useState("")
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(initialListing)
  const [category, setCategory] = useState("All")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [description, setDescription] = useState("")
  const [scheduledFor, setScheduledFor] = useState("")
  const [location, setLocation] = useState("")
  const [contact, setContact] = useState("")
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState("browse")
  const [mine, setMine] = useState([])

  useEffect(() => { if (initialListing?._id) setSelected(initialListing) }, [initialListing?._id])
  useEffect(() => {
    let alive = true
    getListings({ type: "service", limit: 50 })
      .then(result => { if (alive) setItems(Array.isArray(result) ? result : []) })
      .catch(() => { if (alive) setError("Could not load services.") })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  async function loadMine(role) {
    setError(""); setTab(role)
    try { const result = await call(`/service-requests/mine?role=${role}`); setMine(result.requests || []) }
    catch (e) { setError(e.message) }
  }
  async function submit(event) {
    event.preventDefault()
    if (!selected?._id) return setError("Select a published service.")
    setBusy(true); setError(""); setNotice("")
    try {
      await call("/service-requests", "POST", {
        listingId: selected._id, description,
        scheduledFor: new Date(scheduledFor).toISOString(), location, contact,
      })
      setNotice("Request sent to the provider. No payment has been taken.")
      setSelected(null); setDescription(""); setScheduledFor(""); setLocation(""); setContact("")
      setTab("buyer")
      const result = await call("/service-requests/mine?role=buyer")
      setMine(result.requests || [])
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function beginCheckout(id) {
    setBusy(true); setError(""); setNotice("")
    try {
      const result = await call(`/service-requests/${id}/checkout`, "POST", {})
      sessionStorage.setItem(`sr_service_claim_${id}`, JSON.stringify(result))
      setCheckout({ ...result, requestId: id })
      setNotice("Checkout created. No payment has been verified.")
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function resumeCheckout(id) {
    setBusy(true); setError("")
    try {
      const claim = JSON.parse(sessionStorage.getItem(`sr_service_claim_${id}`) || "null")
      const result = await call(`/service-requests/${id}/checkout`)
      if (!result.checkout) throw new Error("No checkout exists.")
      setCheckout({ ...result.checkout, ...(claim || {}), requestId: id })
      if (!claim) setNotice("Payment token is not stored in this browser session. Contact support to recover access; do not pay again.")
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function paystack() {
    setBusy(true); setError("")
    try {
      if (!checkout.claimToken) throw new Error("Checkout token missing. Contact support.")
      const response = await fetch(`${API}/checkout-paystack/${encodeURIComponent(checkout.checkoutId)}/initialize`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-checkout-token": checkout.claimToken },
        body: JSON.stringify({ email: payerEmail }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || "Paystack initialization failed.")
      if (!/^https:\/\//.test(data.authorizationUrl)) throw new Error("Invalid payment URL.")
      window.location.assign(data.authorizationUrl)
    } catch (e) { setError(e.message); setBusy(false) }
  }
  async function submitManual() {
    setBusy(true); setError("")
    try {
      if (!checkout.claimToken) throw new Error("Checkout token missing. Contact support.")
      const isTest = checkout.environment === "testing"
      const path = `/checkout-payments/${encodeURIComponent(checkout.checkoutId)}/${isTest ? "submit-test" : "submit"}`
      const response = await fetch(`${API}${path}`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-checkout-token": checkout.claimToken },
        body: JSON.stringify(isTest ? {} : { buyerReference: buyerRef }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || "Submission failed.")
      setNotice(data.message || "Submitted for review. This is not yet a verified payment.")
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function act(id, action, decision) {
    setBusy(true); setError("")
    try {
      await call(`/service-requests/${id}/${action}`, "POST", decision ? { decision } : {})
      const result = await call(`/service-requests/mine?role=${tab === "provider" ? "provider" : "buyer"}`)
      setMine(result.requests || []); setNotice("Request updated.")
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const filtered = items.filter(item => category === "All" || item.category === category)

  return <section className="ps-shell">
    <div className="ps-toolbar">
      <div><span className="ps-kicker">THE SERVICE DIRECTORY</span><h3>Find a service</h3><p>Browse what is already offered by people in your community.</p></div>
      <div className="ps-tabs">
        <button type="button" className={tab === "browse" ? "active" : ""} onClick={() => { setSelected(null); setTab("browse") }}>Explore services</button>
        <button type="button" className={tab === "buyer" ? "active" : ""} onClick={() => { setSelected(null); loadMine("buyer") }}>My requests</button>
        <button type="button" className={tab === "provider" ? "active" : ""} onClick={() => { setSelected(null); loadMine("provider") }}>Provider inbox</button>
      </div>
    </div>
    {error && <p className="ps-alert error" role="alert">{error}</p>}
    {notice && <p className="ps-alert success" role="status">{notice}</p>}

    {tab === "browse" && !selected && <>
      <div className="ps-categories">{CATEGORIES.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
      {loading ? <div className="ps-empty">Loading available services…</div> : filtered.length ? <div className="ps-grid">{filtered.map(item => <article className="ps-card" key={item._id}>
        <div className="ps-card-image">{item.image && <img src={item.image} alt={item.title} loading="lazy"/>}<span>{item.category}</span></div>
        <div className="ps-card-body"><h4>{item.title}</h4><p>{item.desc}</p><div className="ps-card-foot"><b>GH₵ {Number(item.price || 0).toLocaleString("en-GH")}</b><span>{item.serviceDelivery === "online" ? "Online" : "In person"}</span></div><button type="button" onClick={() => setSelected(item)}>Request this service <span>↗</span></button></div>
      </article>)}</div> : <div className="ps-empty"><strong>No services found in this category.</strong><span>Try another category or post a general request.</span></div>}
    </>}

    {selected && <form className="ps-form" onSubmit={submit}>
      <button type="button" className="ps-back" onClick={() => setSelected(null)}>← Back to services</button>
      <span className="ps-kicker">REQUEST THIS SERVICE</span><h3>{selected.title}</h3><div className="ps-form-price">GH₵ {Number(selected.price || 0).toLocaleString("en-GH")}</div>
      <label>What do you need?<textarea required minLength={10} maxLength={2000} rows={5} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the work and the result you expect."/></label>
      <label>Proposed date and time<input required type="datetime-local" value={scheduledFor} onChange={e => setScheduledFor(e.target.value)}/></label>
      <label>Location or online arrangement<input value={location} maxLength={300} onChange={e => setLocation(e.target.value)} placeholder="Campus, venue, or online"/></label>
      <label>Contact information<input required value={contact} maxLength={200} onChange={e => setContact(e.target.value)} placeholder="How the provider can reach you"/></label>
      <p className="ps-note">This sends a request only. No payment is collected until the provider accepts and you create checkout.</p>
      <button className="ps-primary" disabled={busy}>{busy ? "Sending…" : "Send service request"}</button>
    </form>}

    {checkout && <section className="ps-checkout"><span className="ps-kicker">PAYMENT</span><h3>Secure service checkout</h3><p>GH₵ {checkout.amount} · {checkout.paymentMethod} · {checkout.status || "pending"} · {checkout.environment}</p><p className="ps-note">No payment is confirmed until Silk Road verifies it. Never send funds solely because this screen exists.</p>
      {checkout.paymentMethod === "paystack" && <><input type="email" placeholder="Payment email" value={payerEmail} onChange={e => setPayerEmail(e.target.value)}/><button className="ps-primary" disabled={busy || !checkout.claimToken} onClick={paystack}>Continue to Paystack</button></>}
      {checkout.paymentMethod === "manual_momo" && <><p>Reference: {checkout.paymentReference}. {checkout.environment === "live" && checkout.manualMomo?.number ? `Send to ${checkout.manualMomo.network}: ${checkout.manualMomo.number} (registered name: ${checkout.manualMomo.accountName}). Verify the recipient name in your MoMo app before authorizing.` : checkout.environment === "testing" ? "Testing mode: do not send real money." : "Receiving account unavailable. Do not send funds; contact support."}</p>{checkout.environment === "live" && <input placeholder="Actual MoMo transaction reference" value={buyerRef} onChange={e => setBuyerRef(e.target.value)}/>}<button className="ps-primary" disabled={busy || !checkout.claimToken || (checkout.environment === "live" && (!checkout.manualMomo?.number || buyerRef.trim().length < 5))} onClick={submitManual}>{checkout.environment === "testing" ? "Submit test payment" : "Submit payment evidence for admin review"}</button></>}
      <button className="ps-back" onClick={() => setCheckout(null)}>Close checkout</button>
    </section>}

    {["buyer", "provider"].includes(tab) && <div className="ps-request-list">{mine.length === 0 ? <div className="ps-empty">No service requests found.</div> : mine.map(request => <article className="ps-request" key={request._id}>
      <div className="ps-request-top"><div><span className="ps-kicker">{request.status.replaceAll("_", " ")}</span><h4>{request.listing?.title || "Service request"}</h4></div><b>GH₵ {request.quotedPrice}</b></div>
      <p>{request.description}</p><small>{request.scheduledFor ? new Date(request.scheduledFor).toLocaleString() : ""} · {request.location || "Online / to be agreed"}</small>
      {tab === "provider" && request.status === "requested" && <div className="ps-actions"><button className="ps-primary" disabled={busy} onClick={() => act(request._id, "respond", "accept")}>Accept</button><button className="ps-danger" disabled={busy} onClick={() => act(request._id, "respond", "decline")}>Decline</button></div>}
      {tab === "buyer" && ["requested", "accepted"].includes(request.status) && <button className="ps-danger" disabled={busy} onClick={() => act(request._id, "cancel")}>Cancel request</button>}
      {tab === "buyer" && request.status === "accepted" && <button className="ps-primary" disabled={busy} onClick={() => beginCheckout(request._id)}>Create secure checkout</button>}
      {tab === "buyer" && request.paymentOrder && <button className="ps-back" disabled={busy} onClick={() => resumeCheckout(request._id)}>View payment status</button>}
      {request.payment && <p className="ps-note">Payment: {request.payment.paymentStatus} · Fulfilment: {request.payment.fulfillmentStatus}</p>}
      {tab === "provider" && request.payment?.paymentStatus === "escrow_held" && ["payment_pending", "paid", "in_progress"].includes(request.status) && <button className="ps-primary" disabled={busy} onClick={() => act(request._id, "provider-complete")}>Mark work completed</button>}
      {tab === "buyer" && request.status === "provider_completed" && <button className="ps-primary" disabled={busy} onClick={() => act(request._id, "confirm-complete")}>Confirm service received</button>}
      {tab === "buyer" && request.payment?.paymentStatus === "escrow_held" && <div className="ps-dispute"><textarea placeholder="Describe a service dispute (10+ characters)" value={disputeReason} onChange={e => setDisputeReason(e.target.value)}/><button className="ps-danger" disabled={busy || disputeReason.trim().length < 10} onClick={() => act(request._id, "dispute", { reason: disputeReason })}>Open dispute / freeze settlement</button></div>}
    </article>)}</div>}
  </section>
}
