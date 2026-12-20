import { scopedKey } from "./sessionGuard"
import { useEffect, useMemo, useState } from "react"
import { getListings } from "./api"
import "./RentItems.css"

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "")
const money = n => `GH₵ ${Number(n || 0).toFixed(2)}`
const identity = item => item?._id || item?.id

async function api(path, options = {}) {
  const token = localStorage.getItem("silkroad_token")
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`)
  return data
}

const statusLabel = value => String(value || "pending").replaceAll("_", " ")
const safeDate = value => value ? new Date(value).toLocaleString() : ""

export default function RentItems({ rate, initialListing = null }) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [days, setDays] = useState(1)
  const [availability, setAvailability] = useState(null)
  const [contact, setContact] = useState("")
  const [accept, setAccept] = useState(false)
  const [order, setOrder] = useState(() => {
    try { return JSON.parse(localStorage.getItem(scopedKey("sr_pending_rental_order")) || "null") }
    catch { return null }
  })
  const [paymentMethod, setPaymentMethod] = useState("paystack")
  const [bookings, setBookings] = useState([])
  const [paymentReference, setPaymentReference] = useState("")
  const [evidenceUrl, setEvidenceUrl] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [tab, setTab] = useState("browse")
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All")
  const authenticated = Boolean(localStorage.getItem("silkroad_token"))

  useEffect(() => {
    if (!initialListing?._id) return
    setTab("browse")
    setSelected(initialListing)
    setOrder(null)
    setAvailability(null)
  }, [initialListing?._id])

  useEffect(() => {
    if (!selected) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const closeOnEscape = event => {
      if (event.key === "Escape") {
        setSelected(null)
        setOrder(null)
      }
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", closeOnEscape)
    }
  }, [selected])

  useEffect(() => {
    let active = true
    setAvailability(null)
    if (selected?._id) {
      api(`/rentals/availability/${encodeURIComponent(selected._id)}`)
        .then(data => { if (active) setAvailability(data.available) })
        .catch(() => { if (active) setAvailability(null) })
    }
    return () => { active = false }
  }, [selected?._id])

  const price = Number(selected?.dailyRate || 0) * days
  const usd = rate && Number(rate) > 0 ? ` (≈ $${(price / rate).toFixed(2)})` : ""
  const categories = useMemo(() => ["All", ...new Set(listings.map(x => String(x.category || "").trim()).filter(Boolean))], [listings])
  const visibleListings = useMemo(() => listings.filter(item => {
    const matchesCategory = category === "All" || String(item.category || "").trim() === category
    const text = `${item.title || ""} ${item.description || item.desc || ""} ${item.category || ""}`.toLowerCase()
    return matchesCategory && text.includes(query.trim().toLowerCase())
  }), [listings, category, query])

  async function loadListings() {
    setLoading(true)
    setError("")
    try {
      const data = await getListings({ type: "rent", limit: 50 })
      setListings(Array.isArray(data) ? data.filter(x => x._id && x.type === "rent") : [])
    } catch (e) {
      setError(e?.message || "Could not load rental listings. Try again later.")
    } finally {
      setLoading(false)
    }
  }

  async function loadBookings() {
    if (!localStorage.getItem("silkroad_token")) return
    try {
      const data = await api("/rentals/mine")
      setBookings(data.bookings || [])
    } catch (e) { setError(e.message) }
  }

  useEffect(() => { loadListings() }, [])
  useEffect(() => { if (tab === "mine") loadBookings() }, [tab])

  function resetMessage() { setError(""); setNotice("") }

  async function createOrder() {
    resetMessage()
    if (!authenticated) { setError("Sign in to your Silk Road account before renting an item."); return }
    if (!selected?._id || !Number.isSafeInteger(days) || days < 1 || days > Number(selected.maxDays || 365)) {
      setError("Choose a valid rental period."); return
    }
    if (!contact.trim()) { setError("Enter your contact information."); return }
    if (!accept) { setError("You must accept the accountability terms, or cancel the booking."); return }
    setBusy(true)
    try {
      const availabilityCheck = await api(`/rentals/availability/${encodeURIComponent(selected._id)}`)
      if (!availabilityCheck.available) throw new Error("This item is currently rented. Do not pay for it.")
      const reserved = await api("/rentals/reserve", {
        method: "POST",
        body: JSON.stringify({ listingId: selected._id }),
      })
      const data = await api("/orders", {
        method: "POST",
        body: JSON.stringify({
          listingId: selected._id,
          reservationId: reserved.reservationId,
          type: "rent",
          rentalDays: days,
          amount: price,
          contactInfo: contact.trim(),
          deliveryMethod: "pickup",
          paymentMethod,
        }),
      })
      const pending = {
        id: data.orderId,
        amount: data.order?.amount ?? price,
        environment: data.environment,
        status: data.paymentStatus,
        paymentMethod,
        listingId: selected._id,
      }
      setOrder(pending)
      localStorage.setItem(scopedKey("sr_pending_rental_order"), JSON.stringify(pending))
      setNotice(paymentMethod === "paystack"
        ? "Order created. Continue to Paystack to pay. Escrow remains unverified until the server confirms payment."
        : "Order created. Submit your actual MoMo payment evidence for administrator review.")
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function startPaystack() {
    resetMessage()
    if (!order?.id || order.paymentMethod !== "paystack") return
    if (order.paymentId) { setError("A Paystack payment attempt already exists. Verify it or contact support before retrying."); return }
    if (order.environment !== "live") {
      setError("Live Paystack checkout is disabled in testing. The Owner can simulate payment separately; no real money will be collected.")
      return
    }
    setBusy(true)
    try {
      const result = await api(`/payments/paystack/${encodeURIComponent(order.id)}`, { method: "POST", body: "{}" })
      if (!result.authorizationUrl || !/^https:\/\//i.test(result.authorizationUrl)) {
        throw new Error("No valid Paystack checkout URL was returned.")
      }
      const pending = { ...order, paymentId: result.payment?.id || result.payment?._id || null }
      setOrder(pending)
      localStorage.setItem(scopedKey("sr_pending_rental_order"), JSON.stringify(pending))
      window.location.assign(result.authorizationUrl)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function verifyPaystack() {
    resetMessage()
    if (!order?.paymentId) { setError("Payment verification reference is unavailable. Contact support; do not pay again."); return }
    setBusy(true)
    try {
      const result = await api(`/payments/paystack/${encodeURIComponent(order.paymentId)}/verify`, { method: "POST", body: "{}" })
      setNotice(result.message || "Verification request processed. Activate only when escrow is confirmed by the server.")
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function submitEvidence() {
    resetMessage()
    if (!order?.id || !paymentReference.trim()) { setError("Enter your actual Mobile Money transaction reference."); return }
    if (order.environment !== "live") { setError("Testing orders cannot submit real MoMo payments. Use the Owner's testing payment workflow."); return }
    setBusy(true)
    try {
      await api(`/payments/manual/${encodeURIComponent(order.id)}`, {
        method: "POST",
        body: JSON.stringify({ buyerReference: paymentReference.trim(), evidenceUrl: evidenceUrl.trim() || null }),
      })
      setNotice("Payment evidence submitted for administrator verification. This is not payment confirmation. Do not hand over the item yet.")
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function activate() {
    resetMessage()
    setBusy(true)
    try {
      const data = await api(`/rentals/orders/${encodeURIComponent(order.id)}/activate`, {
        method: "POST",
        body: JSON.stringify({ acceptAccountability: accept }),
      })
      setNotice(data.message)
      await loadBookings()
      setTab("mine")
      setOrder(null)
      localStorage.removeItem(scopedKey("sr_pending_rental_order"))
      setSelected(null)
    } catch (e) { setError(`${e.message} Wait for verified escrow before activation.`) }
    finally { setBusy(false) }
  }

  async function action(booking, type) {
    resetMessage()
    setBusy(true)
    try {
      const data = await api(`/rentals/${encodeURIComponent(booking._id)}/${type}`, {
        method: "POST",
        body: JSON.stringify(type === "dispute" ? { reason: reason.trim() } : {}),
      })
      setNotice(data.message || "Rental updated.")
      setReason("")
      await loadBookings()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  function open(item) {
    setAvailability(null)
    setSelected(item)
    setOrder(null)
    localStorage.removeItem(scopedKey("sr_pending_rental_order"))
    setDays(1)
    setAccept(false)
    setContact("")
    resetMessage()
  }

  return (
    <main className="rent-page">
      <section className="rent-hero">
        <div className="rent-hero-copy">
          <span className="rent-kicker">SILK ROAD GH / RENTALS</span>
          <h1>Good things don't always need to be owned.</h1>
          <p>Find useful things nearby, rent them for the time you need, and return them responsibly. A smarter way to access more on campus.</p>
          <div className="rent-hero-points">
            <span>01 / Browse real listings</span>
            <span>02 / Agree on the terms</span>
            <span>03 / Use and return</span>
          </div>
        </div>
        <div className="rent-hero-mark" aria-hidden="true">
          <span className="rent-mark-ring">R</span>
          <span className="rent-mark-caption">BORROW BETTER</span>
        </div>
      </section>

      <section className="rent-intro">
        <div>
          <span className="rent-overline">THE RENTAL COLLECTION</span>
          <h2>Find your next useful thing.</h2>
          <p>Browse equipment, everyday essentials and more, offered by fellow students.</p>
        </div>
        <div className="rent-tabs" role="tablist" aria-label="Rental sections">
          <button type="button" role="tab" aria-selected={tab === "browse"} className={tab === "browse" ? "active" : ""} onClick={() => setTab("browse")}>Explore rentals</button>
          <button type="button" role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "active" : ""} onClick={() => setTab("mine")}>My rentals</button>
        </div>
      </section>

      {error && <div className="rent-alert error" role="alert">{error}</div>}
      {notice && <div className="rent-alert success" role="status">{notice}</div>}

      {order && !selected && (
        <section className="rent-order-resume">
          <div><span className="rent-overline">PENDING RENTAL ORDER</span><h3>Order {order.id}</h3><p>{order.paymentMethod} · {money(order.amount)}</p></div>
          {order.paymentMethod === "paystack" && <>
            <button className="rent-btn gold" disabled={busy || !!order.paymentId || order.environment !== "live"} onClick={startPaystack}>Continue to Paystack</button>
            {order.paymentId && <button className="rent-btn dark" disabled={busy} onClick={verifyPaystack}>Verify payment</button>}
          </>}
          <label className="rent-check"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} /> I accept the rental accountability terms (damage claims require investigation).</label>
          <button className="rent-btn dark" disabled={busy || !accept} onClick={activate}>Activate verified rental</button>
        </section>
      )}

      {tab === "browse" && <>
        <section className="rent-tools">
          <label className="rent-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search cameras, bikes, textbooks…" aria-label="Search rental listings" />
          </label>
          <div className="rent-category-list" aria-label="Filter rentals by category">
            {categories.map(name => <button type="button" key={name} className={category === name ? "active" : ""} onClick={() => setCategory(name)}>{name}</button>)}
          </div>
        </section>

        <div className="rent-results-heading">
          <div><span className="rent-overline">AVAILABLE FROM THE COMMUNITY</span><h2>{category === "All" ? "Explore all rentals" : category}</h2></div>
          <span>{loading ? "Loading…" : `${visibleListings.length} ${visibleListings.length === 1 ? "listing" : "listings"}`}</span>
        </div>

        {loading ? <div className="rent-empty"><span className="rent-empty-icon">◌</span><h3>Finding available rentals</h3><p>Loading the latest listings from the community.</p></div>
          : visibleListings.length === 0 ? <div className="rent-empty">
            <span className="rent-empty-icon">⌕</span>
            <h3>{listings.length ? "No matching rentals" : "The rental shelves are waiting"}</h3>
            <p>{listings.length ? "Try another search or category." : "There are no live rental listings yet. When students publish items for rent, they'll appear here."}</p>
            {listings.length > 0 && <button className="rent-btn dark" onClick={() => { setQuery(""); setCategory("All") }}>Clear filters</button>}
            <button className="rent-btn gold" onClick={loadListings}>Refresh listings</button>
          </div> : <div className="rent-grid">
            {visibleListings.map(item => <article className="rent-card" key={identity(item)}>
              <button type="button" className="rent-card-photo" onClick={() => open(item)} aria-label={`View ${item.title}`}>
                {item.image ? <img src={item.image} alt={item.title || "Rental item"} loading="lazy" /> : <span className="rent-no-photo">SILK ROAD<br/>RENTALS</span>}
                <span className="rent-photo-tag">{item.category || "Campus essential"}</span>
              </button>
              <div className="rent-card-body">
                <div className="rent-card-title"><h3>{item.title}</h3><span>RENTAL</span></div>
                <p className="rent-card-condition">{item.condition || "Condition to be confirmed with owner"}</p>
                <div className="rent-card-bottom"><div><strong>{money(item.dailyRate)}</strong><small>per day</small></div><button type="button" className="rent-btn dark" onClick={() => open(item)}>View item <span>↗</span></button></div>
              </div>
            </article>)}
          </div>}
      </>}

      {selected && <div
        className="rent-modal-backdrop"
        role="presentation"
        onMouseDown={event => {
          if (event.target === event.currentTarget) {
            setSelected(null)
            setOrder(null)
          }
        }}
      >
      <section className="rent-detail" role="dialog" aria-modal="true" aria-labelledby="rent-detail-title">
        <div className="rent-detail-toolbar">
          <button className="rent-back" type="button" onClick={() => { setSelected(null); setOrder(null) }}>← Back to rentals</button>
          <button className="rent-modal-close" type="button" aria-label="Close listing details" onClick={() => { setSelected(null); setOrder(null) }}>×</button>
        </div>
        <div className="rent-detail-layout">
          <div className="rent-detail-image">
            {selected.image ? <img src={selected.image} alt={selected.title || "Rental item"} /> : <div className="rent-no-photo">SILK ROAD RENTALS</div>}
          </div>
          <div className="rent-detail-content">
            <span className="rent-overline">{selected.category || "CAMPUS RENTAL"}</span>
            <h2 id="rent-detail-title">{selected.title}</h2>
            <div className={`rent-availability ${availability === true ? "available" : availability === false ? "unavailable" : ""}`}>
              <i />{availability === false ? "Currently unavailable — do not create or pay for an order." : availability === true ? "Currently available. Availability is not reserved until the paid rental is activated." : "Checking availability. Do not pay until confirmed."}
            </div>
            <p className="rent-description">{selected.description || selected.desc || "Review the item's condition with the owner before collection."}</p>
            <div className="rent-detail-rate"><strong>{money(selected.dailyRate)}</strong><span> / day</span></div>
            <div className="rent-facts"><div><small>CONDITION</small><b>{selected.condition || "Not specified"}</b></div><div><small>MAXIMUM PERIOD</small><b>{selected.maxDays || "365"} days</b></div></div>
            <div className="rent-booking-form">
              <h3>Plan your rental</h3>
              <label>Rental duration in days<input type="number" min="1" max={selected.maxDays || 365} value={days} onChange={e => setDays(Number(e.target.value))} disabled={!!order} /></label>
              <div className="rent-estimate"><span>Estimated rental cost</span><strong>{money(price)}{usd}</strong></div>
              <p className="rent-disclaimer">Final charges and platform commission are determined by the backend. No refundable deposit or damage penalty is collected automatically by this screen.</p>
              <label>Your contact number<input value={contact} onChange={e => setContact(e.target.value)} disabled={!!order} placeholder="Mobile number" /></label>
              <label className="rent-accountability"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} disabled={!!order} /><span>I accept responsibility for returning this item in its agreed condition. Damage claims may be investigated and, where justified and lawful, may be assessed up to 2× the rental amount. This is <b>not an automatic charge</b>. I may decline and cancel now.</span></label>
              {!order && <label>Payment method<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}><option value="paystack">Paystack (automated)</option><option value="manual_momo">Manual Mobile Money (admin verified)</option></select></label>}
              {!order ? <button className="rent-btn gold rent-create" disabled={busy || !accept || availability !== true} onClick={createOrder}>{busy ? "Creating order…" : "Create rental order"}</button>
                : <div className="rent-payment-box">
                  <span className="rent-overline">ORDER {order.id}</span><h3>Payment status: {statusLabel(order.status)}</h3><p>Environment: {order.environment} · Payable: {money(order.amount)}</p>
                  {order.paymentMethod === "paystack" ? <div className="rent-payment-actions">
                    <button className="rent-btn gold" disabled={busy || !!order.paymentId || order.environment !== "live"} onClick={startPaystack}>Pay securely with Paystack</button>
                    {order.paymentId && <button className="rent-btn dark" disabled={busy} onClick={verifyPaystack}>Verify Paystack payment</button>}
                    <p>Returning from Paystack is not proof of payment. The backend verifies the provider transaction. Never start a second payment if one is pending.</p>
                  </div> : <>
                    <p>Use only official Silk Road MoMo payment instructions. Payment evidence is reviewed by an administrator.</p>
                    <label>MoMo transaction reference<input value={paymentReference} onChange={e => setPaymentReference(e.target.value)} /></label>
                    <label>Payment evidence URL (optional)<input value={evidenceUrl} onChange={e => setEvidenceUrl(e.target.value)} /></label>
                    <button className="rent-btn gold" disabled={busy} onClick={submitEvidence}>Submit payment evidence</button>
                  </>}
                  <button className="rent-btn dark" disabled={busy || !accept} onClick={activate}>Activate after verified escrow</button>
                  <p className="rent-payment-note">Activation is blocked by the server until payment has been independently verified.</p>
                </div>}
            </div>
          </div>
        </div>
      </section>
      </div>}

      {tab === "mine" && <section className="rent-my">
        {!authenticated ? <div className="rent-empty"><h3>Sign in to see your rentals</h3><p>Your active and past rental bookings will appear here.</p></div> : <>
          <div className="rent-results-heading"><div><span className="rent-overline">YOUR ACTIVITY</span><h2>My rental bookings</h2></div><button className="rent-btn dark" onClick={loadBookings}>Refresh</button></div>
          {!bookings.length && <div className="rent-empty"><h3>No activated rentals yet</h3><p>Once payment is verified and your rental is activated, its progress will appear here.</p></div>}
          <div className="rent-booking-list">{bookings.map(b => <article className="rent-booking" key={b._id}>
            <div className="rent-booking-head"><div><span className="rent-overline">RENTAL REF · {String(b._id).slice(-8)}</span><h3>{statusLabel(b.status)}</h3></div><strong>{money(b.rentalAmount)}</strong></div>
            <div className="rent-booking-meta"><span>{b.rentalDays} day(s)</span>{b.dueAt && <span>Return due: {safeDate(b.dueAt)}</span>}</div>
            <div className="rent-booking-actions">
              {b.status === "awaiting_handover" && <button className="rent-btn gold" disabled={busy} onClick={() => action(b, "handover")}>Owner: handed over</button>}
              {b.status === "handed_over" && <button className="rent-btn gold" disabled={busy} onClick={() => action(b, "receive")}>Renter: confirm receipt</button>}
              {b.status === "in_use" && <button className="rent-btn gold" disabled={busy} onClick={() => action(b, "request-return")}>Renter: request return</button>}
              {b.status === "return_requested" && <button className="rent-btn gold" disabled={busy} onClick={() => action(b, "confirm-return")}>Owner: confirm return</button>}
            </div>
            {["handed_over", "in_use", "return_requested"].includes(b.status) && <div className="rent-dispute">
              <label>Report damage or a dispute<textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Describe the problem (at least 10 characters)" rows={3} /></label>
              <button className="rent-btn danger" disabled={busy || reason.trim().length < 10} onClick={() => action(b, "dispute")}>Open dispute</button>
            </div>}
          </article>)}</div>
        </>}
      </section>}
      <footer className="rent-footer"><span>SILK ROAD GH / RENTALS</span><p>Access more. Own less. Treat every rental with care.</p></footer>
    </main>
  )
}
