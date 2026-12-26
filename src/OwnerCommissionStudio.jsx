import { useEffect, useState } from "react"
import "./AdminTheme.css"

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api"
const format = date => new Date(date).toLocaleString("en-GH", { timeZone: "Africa/Accra", dateStyle: "medium", timeStyle: "short" })

export default function OwnerCommissionStudio({ adminToken, onNeedReAuth }) {
  const [data, setData] = useState(null)
  const [rate, setRate] = useState("")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("00:00")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  const load = async () => {
    const response = await fetch(`${API}/commission/owner`, { headers: { Authorization: `Bearer ${adminToken}` } })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw Error(result.message || "Unable to load commission settings")
    setData(result)
  }

  useEffect(() => {
    if (!adminToken) return
    let active = true
    setLoading(true)
    load().catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [adminToken])

  const authorized = async callback => {
    if (typeof onNeedReAuth !== "function") {
      setError("Owner reauthentication is required.")
      return
    }
    onNeedReAuth(async token => {
      setBusy(true)
      setError("")
      setMessage("")
      try {
        await callback(token)
        await load()
      } catch (err) {
        setError(err.message)
      } finally {
        setBusy(false)
      }
    })
  }

  const request = async (path, body, token) => {
    const response = await fetch(`${API}/commission/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
        "x-reauth-token": token,
      },
      body: JSON.stringify(body),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw Error(result.message || "Operation failed")
    setMessage(result.message || "Saved")
  }

  const schedule = () => {
    if (!date || !/^\d{2}:\d{2}$/.test(time)) {
      setError("Choose a date and time in Ghana time.")
      return
    }
    const timestamp = new Date(`${date}T${time}:00Z`).toISOString()
    authorized(token => request("owner/schedule", { ratePercent: Number(rate), effectiveAt: timestamp, reason }, token))
  }

  const pending = data?.schedules?.filter(item => item.status === "scheduled" && !item.effective) || []

  return (
    <div className="ad-scope ad-commission">
      <section className="ad-commission-hero">
        <div><span className="ad-eyebrow">OWNER CONTROL · FINANCIAL POLICY</span><h2>Commission studio</h2><p>Set the platform fee with controlled scheduling, seller notice tracking and a complete change history.</p></div>
        <div className="ad-commission-current"><small>Current platform rate</small><strong>{data ? `${Number(data.currentRatePercent).toFixed(2)}%` : "—"}</strong><span>Applied to new eligible checkouts</span></div>
      </section>

      <div className="ad-commission-notice">
        <span className="ad-commission-notice-icon">i</span>
        <div><b>Policy safeguards remain active</b><p>Increases require seven days' notice. Decreases require at least one hour. Only one future change can be pending. Existing orders retain their original fee.</p></div>
      </div>

      {error && <div className="ad-inline-error" role="alert">{error}</div>}
      {message && <div className="ad-inline-success" role="status">{message}</div>}

      <section className="ad-commission-grid">
        <div className="ad-panel">
          <header><div><h3>Schedule a commission change</h3><p>All effective times are interpreted as Ghana time (GMT).</p></div><span className="ad-owner-only">OWNER ONLY</span></header>
          <div className="ad-form-grid">
            <label className="ad-field ad-field-wide"><span>New commission rate (%)</span><input type="number" min="0" max="100" step="0.01" value={rate} onChange={event => setRate(event.target.value)} placeholder="e.g. 8.00" /></label>
            <label className="ad-field"><span>Effective date</span><input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
            <label className="ad-field"><span>Effective time (GMT)</span><input type="time" value={time} onChange={event => setTime(event.target.value)} /></label>
            <label className="ad-field ad-field-wide"><span>Reason for change</span><textarea rows={4} value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why the platform rate is changing." /></label>
          </div>
          <button className="ad-gold-btn ad-commission-submit" disabled={busy || loading || pending.length > 0 || !rate || Number(rate) < 0 || Number(rate) > 100} onClick={schedule}>
            {busy ? "Saving…" : pending.length ? "A future change is already scheduled" : "Schedule change · Owner reauthentication"}
          </button>
          {pending.length > 0 && <p className="ad-inline-warning">Cancel the existing scheduled change before creating another.</p>}
        </div>

        <div className="ad-panel ad-commission-upcoming">
          <header><div><h3>Upcoming change</h3><p>Pending commission policy transition</p></div></header>
          {loading ? <p className="ad-empty">Loading commission schedule…</p> : pending.length === 0 ? <p className="ad-empty">No upcoming changes.</p> : pending.map(item => (
            <div className="ad-upcoming-card" key={item._id}>
              <div className="ad-rate-transition"><b>{Number(item.previousRatePercent).toFixed(2)}%</b><span>→</span><b>{Number(item.ratePercent).toFixed(2)}%</b></div>
              <p>Effective {format(item.effectiveAt)}</p>
              <div className="ad-notice-status"><span>Seller notice status</span><b>{item.noticeStatus || "Not reported"} · {item.noticeCount || 0} recorded</b></div>
              <button className="ad-outline-btn ad-danger-outline" disabled={busy} onClick={() => authorized(token => request(`owner/${item._id}/cancel`, {}, token))}>Cancel scheduled change</button>
            </div>
          ))}
        </div>
      </section>

      <section className="ad-panel">
        <header><div><h3>Commission history</h3><p>Recorded policy changes and their effective status</p></div><span className="ad-history-count">{data?.schedules?.length || 0} records</span></header>
        {loading ? <p className="ad-empty">Loading history…</p> : data?.schedules?.length ? <div className="ad-commission-history">
          {data.schedules.map(item => <article key={item._id}>
            <span className={`ad-history-status ${item.status === "scheduled" ? "scheduled" : item.effective ? "effective" : "past"}`}>{item.status}</span>
            <div><b>{Number(item.ratePercent).toFixed(2)}%</b><small>{format(item.effectiveAt)}</small><p>{item.reason || "No reason supplied."}</p></div>
            <span className="ad-history-notice">{item.noticeStatus || "Notice status unavailable"}{item.noticeCount ? ` · ${item.noticeCount} notices` : ""}</span>
          </article>)}
        </div> : <p className="ad-empty">No commission changes have been recorded.</p>}
      </section>
    </div>
  )
}
