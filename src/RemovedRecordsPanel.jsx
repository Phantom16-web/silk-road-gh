import { useEffect, useState } from "react"
import "./AdminTheme.css"

export default function RemovedRecordsPanel({ adminFetch }) {
  const [records, setRecords] = useState([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const { ok, data } = await adminFetch("/admin-moderation/removed")
      if (ok) setRecords(data.records || [])
      else setError(data.message || "Unable to load removed records")
    } catch (err) {
      setError(err.message || "Unable to load removed records")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const restore = async record => {
    if (!window.confirm(`Restore ${record.kind} ${record.target}?`)) return
    setBusy(true)
    setError("")
    try {
      const { ok, data } = await adminFetch(`/admin-moderation/removed/${record._id}/restore`, { method: "POST" })
      if (!ok) setError(data.message || "Restoration failed")
      else await load()
    } catch (err) {
      setError(err.message || "Restoration failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ad-scope ad-removed">
      <section className="ad-removed-hero">
        <div><span className="ad-eyebrow">OWNER CONTROL · RECORD RETENTION</span><h2>Removed records</h2><p>Review withdrawn accounts and listings. Removal hides records from the marketplace; it does not erase financial history.</p></div>
        <div className="ad-removed-count"><strong>{records.length}</strong><span>visible records</span></div>
      </section>
      {error && <div className="ad-inline-error" role="alert">{error}</div>}
      <section className="ad-panel">
        <header><div><h3>Restoration register</h3><p>Only the Owner can restore eligible records.</p></div><button className="ad-outline-btn" type="button" onClick={load} disabled={loading || busy}>↻ Refresh</button></header>
        {loading ? <p className="ad-empty">Loading removed records…</p> : records.length ? <div className="ad-removed-list">
          {records.map(record => <article key={record._id}>
            <span className={`ad-removed-kind ${record.kind === "user" ? "person" : "listing"}`}>{record.kind === "user" ? "ACCOUNT" : "LISTING"}</span>
            <div className="ad-removed-main"><b>{String(record.target || "Unknown record")}</b><small>Removed by {record.actor || "Unknown administrator"} · {record.removedAt ? new Date(record.removedAt).toLocaleString("en-GH", { timeZone: "Africa/Accra" }) : "Timestamp unavailable"}</small><p>{record.reason || "No removal reason recorded."}</p></div>
            <button className="ad-outline-btn ad-restore-btn" type="button" disabled={busy} onClick={() => restore(record)}>Restore record</button>
          </article>)}
        </div> : <div className="ad-removed-empty"><span>✓</span><b>No removed records</b><p>There are currently no records awaiting review.</p></div>}
      </section>
    </div>
  )
}
