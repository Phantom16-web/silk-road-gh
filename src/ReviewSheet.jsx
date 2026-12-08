import { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import "./ReviewSheet.css"
import { AIcon } from "./AccountIcons"
import { apiJson } from "./accountUtils"

const WORDS = ["", "Poor", "Fair", "Good", "Great", "Excellent"]
export function Stars({ value = 0, size = 16 }) {
  return <span className="rv-stars" role="img" aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map(n => <AIcon key={n} name="star" size={size} stroke={1.6} />).map((el, i) => <span key={i} className={i < Math.round(value) ? "on" : ""}>{el}</span>)}</span>
}

// Rate the seller, then the rider (if one delivered). Quick to finish: stars, optional chips, optional words.
export default function ReviewSheet({ order, tags, onClose, onDone }) {
  const steps = [order.seller && { type: "seller", who: order.seller, label: "Seller" }, order.rider && { type: "rider", who: order.rider, label: "Rider" }].filter(Boolean)
  const [index, setIndex]     = useState(0)
  const [rating, setRating]   = useState(0)
  const [hover, setHover]     = useState(0)
  const [picked, setPicked]   = useState([])
  const [comment, setComment] = useState("")
  const [busy, setBusy]       = useState(false)
  const [error, setError]     = useState("")
  const [finished, setFinished] = useState(false)
  const step = steps[index]

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden"
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev }
  }, [onClose])

  const next = () => {
    if (index + 1 < steps.length) { setIndex(index + 1); setRating(0); setPicked([]); setComment(""); setError("") }
    else { setFinished(true); setTimeout(onDone, 1400) }
  }
  const submit = async () => {
    if (!rating) { setError("Tap a star to rate."); return }
    setBusy(true); setError("")
    try { await apiJson("/reviews", { method: "POST", body: JSON.stringify({ orderId: order.orderId, target: step.type, rating, comment, tags: picked }) }); next() }
    catch (e) { if (/already rated/i.test(e.message)) next(); else setError(e.message) }
    setBusy(false)
  }
  const shown = hover || rating
  const toggle = t => setPicked(p => p.includes(t) ? p.filter(x => x !== t) : p.length < 4 ? [...p, t] : p)

  return createPortal(
    <div className="rv-layer" role="presentation">
      <div className="rv-backdrop" onClick={onClose} />
      <section className="rv-sheet" role="dialog" aria-modal="true" aria-label="Rate your order">
        <div className="rv-grab" />
        {finished ? (
          <div className="rv-done"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg><h3>Thank you!</h3><p>Your rating helps everyone buy and sell with confidence.</p></div>
        ) : (<>
          <header>
            <div><span className="rv-eyebrow">RATE YOUR ORDER {steps.length > 1 ? `· ${index + 1} OF ${steps.length}` : ""}</span><h3>How was {step.who.name}?</h3><p>{step.label} · {order.itemTitle}</p></div>
            <button type="button" className="rv-x" onClick={onClose} aria-label="Close"><AIcon name="close" size={18} /></button>
          </header>
          <div className="rv-body">
            <div className="rv-pick" role="radiogroup" aria-label="Star rating" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}, ${WORDS[n]}`} className={n <= shown ? "on" : ""} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>
                  <AIcon name="star" size={38} stroke={1.5} />
                </button>
              ))}
            </div>
            <div className="rv-word" aria-live="polite">{WORDS[shown] || "Tap a star"}</div>
            {rating > 0 && <div className="rv-chips">{(tags?.[step.type] || []).map(t => <button key={t} type="button" className={picked.includes(t) ? "on" : ""} aria-pressed={picked.includes(t)} onClick={() => toggle(t)}>{t}</button>)}</div>}
            {rating > 0 && <label className="rv-field"><span>Anything to add? <em>(optional)</em></span>
              <textarea rows={3} maxLength={600} value={comment} onChange={e => setComment(e.target.value)} placeholder={rating >= 4 ? "What went well?" : "What could have been better?"} /><small>{comment.length}/600</small></label>}
            {error && <div role="alert" className="rv-alert">{error}</div>}
          </div>
          <footer>
            {steps.length > 1 && index + 1 < steps.length && <button type="button" className="rv-btn ghost" onClick={next} disabled={busy}>Skip</button>}
            <button type="button" className="rv-btn primary" onClick={submit} disabled={busy || !rating}>{busy ? "Sending…" : index + 1 < steps.length ? "Send and continue" : "Send rating"}</button>
          </footer>
        </>)}
      </section>
    </div>, document.body)
}
