import { useCallback, useEffect, useMemo, useState } from "react"
import {
  getGeneralRequests, getMyGeneralRequests, createGeneralRequest,
  respondToGeneralRequest, updateGeneralResponse, acceptGeneralResponse,
  closeGeneralRequest, hideGeneralRequest, unhideGeneralRequest, reportGeneralRequest,
} from "./api"
import "./GeneralRequests.css"

const REPORT_REASONS = [
  ["spam", "Spam or misleading"],
  ["scam", "Possible scam"],
  ["inappropriate", "Inappropriate content"],
  ["personal_information", "Exposes personal information"],
  ["other", "Other concern"],
]
const money = value => value === null || value === undefined || value === "" ? "Budget open" : `GH₵ ${Number(value).toLocaleString("en-GH")}`
const date = value => value ? new Date(value).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" }) : ""

function Avatar({ user }) {
  const name = user?.name || "Member"
  return user?.profileImage
    ? <img className="gr-avatar" src={user.profileImage} alt={`${name} profile`} />
    : <span className="gr-avatar gr-avatar-fallback">{name.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase()}</span>
}

function GeneralRequests() {
  const [tab, setTab] = useState("discover")
  const [feed, setFeed] = useState([])
  const [mine, setMine] = useState([])
  const [hidden, setHidden] = useState([])
  const [ignored, setIgnored] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [responding, setResponding] = useState(null)
  const [editing, setEditing] = useState(null)
  const [reporting, setReporting] = useState(null)
  const [form, setForm] = useState({ title: "", description: "", category: "Academic", location: "", budgetMin: "", budgetMax: "" })
  const [responseForm, setResponseForm] = useState({ introduction: "", quoteGhs: "", message: "" })
  const [editForm, setEditForm] = useState({ quoteGhs: "", message: "" })
  const [reportForm, setReportForm] = useState({ reason: "spam", details: "" })

  const loadFeed = useCallback(async (nextPage = 1, append = false) => {
    setLoading(true); setError("")
    try {
      const result = await getGeneralRequests({ page: nextPage, limit: 12 })
      setFeed(previous => append ? [...previous, ...(result.requests || [])] : (result.requests || []))
      setPage(nextPage); setHasMore(Boolean(result.hasMore))
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [])

  const loadMine = useCallback(async role => {
    setLoading(true); setError("")
    try {
      if (role === "hidden") setHidden(await getMyGeneralRequests("hidden"))
      else setMine(await getMyGeneralRequests(role))
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => { loadFeed(1, false) }, [loadFeed])
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && tab === "discover") loadFeed(1, false)
    }
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [tab, loadFeed])

  // Provider discovery prioritises unmet demand, not simply the newest request.
  // Requests with few viable responses receive more visibility; clear budgets and
  // locations make them easier for providers to assess.
  const visibleFeed = useMemo(() => feed
    .filter(item => !ignored.includes(item._id))
    .map(item => {
      const viableResponses = Array.isArray(item.responses)
        ? item.responses.filter(response => !["withdrawn", "not_selected"].includes(response.status)).length
        : 0
      const demandGap = 2.4 / (1 + viableResponses)
      const budgetClarity = item.budgetMin != null || item.budgetMax != null ? 0.55 : 0
      const locationClarity = String(item.location || "").trim() ? 0.4 : 0
      const detailClarity = Math.min(0.35, String(item.description || "").trim().length / 1200)
      const openStatus = ["open", "responses_received", "in_discussion"].includes(item.status) ? 1 : 0
      return { ...item, _demandScore: openStatus + demandGap + budgetClarity + locationClarity + detailClarity }
    })
    .sort((a, b) => b._demandScore - a._demandScore || String(a._id).localeCompare(String(b._id))),
  [feed, ignored])

  async function submitRequest(event) {
    event.preventDefault(); setBusyId("create"); setError(""); setNotice("")
    try {
      const result = await createGeneralRequest(form)
      setNotice("Your request is live for seven days. People can discover it and respond.")
      setShowCreate(false)
      setForm({ title: "", description: "", category: "Academic", location: "", budgetMin: "", budgetMax: "" })
      setTab("mine"); await loadMine("requester")
    } catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  async function submitResponse(event) {
    event.preventDefault(); if (!responding) return
    setBusyId(responding._id); setError("")
    try {
      await respondToGeneralRequest(responding._id, responseForm)
      setNotice("Your introduction has been sent to the requester.")
      setResponding(null); setResponseForm({ introduction: "", quoteGhs: "", message: "" })
      await loadFeed(1, false)
    } catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  async function submitEdit(event) {
    event.preventDefault(); if (!editing) return
    setBusyId(editing.request._id); setError("")
    try {
      await updateGeneralResponse(editing.request._id, editing.response._id, editForm)
      setNotice("Discussion updated. Terms remain open until the requester accepts.")
      setEditing(null); await loadMine(tab === "responses" ? "respondent" : "requester")
    } catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  async function runAction(id, action, fn) {
    setBusyId(id); setError(""); setNotice("")
    try { const result = await fn(); setNotice(result?.message || "Updated."); await loadFeed(1, false) }
    catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  async function accept(request, response) {
    const ok = window.confirm("Accept this response and lock the latest quoted terms? You will not be able to revise them unilaterally.")
    if (!ok) return
    setBusyId(request._id); setError("")
    try {
      const result = await acceptGeneralResponse(request._id, response._id)
      setNotice(result.message)
      await loadMine("requester")
    } catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  async function submitReport(event) {
    event.preventDefault()
    if (!reporting) return
    setBusyId(reporting._id); setError("")
    try {
      const result = await reportGeneralRequest(reporting._id, reportForm)
      setNotice(result.message); setReporting(null); await loadFeed(1, false)
    } catch (e) { setError(e.message) } finally { setBusyId("") }
  }

  function changeTab(next) {
    setTab(next); setError(""); setNotice("")
    if (next === "mine") loadMine("requester")
    if (next === "responses") loadMine("respondent")
    if (next === "hidden") loadMine("hidden")
  }

  return <section className="gr-shell">
    <div className="gr-toolbar">
      <div><span className="gr-eyebrow">COMMUNITY REQUEST BOARD</span><h2>General requests</h2><p>Ask for something that is not listed. Anyone with the right skills can respond.</p></div>
      <button className="gr-primary" onClick={() => setShowCreate(true)}>＋ Post a request</button>
    </div>
    <div className="gr-tabs" role="tablist" aria-label="General request sections">
      {[["discover", "Discover requests"], ["mine", "My requests"], ["responses", "My responses"], ["hidden", "Hidden"]].map(([key, label]) =>
        <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => changeTab(key)}>{label}</button>)}
    </div>
    {error && <p className="gr-alert error" role="alert">{error}</p>}
    {notice && <p className="gr-alert success" role="status">{notice}</p>}

    {tab === "discover" && <>
      <div className="gr-filter-row gr-filter-row-simple">
        <span className="gr-feed-hint">Latest community requests</span>
        <button className="gr-refresh" type="button" disabled={loading} onClick={() => loadFeed(1, false)}>↻ Refresh</button>
      </div>
      {loading && !feed.length ? <div className="gr-empty">Loading community requests…</div> : visibleFeed.length === 0 ? <div className="gr-empty"><strong>No open requests here yet.</strong><span>Be the first to post a request, or check back soon.</span></div> :
        <div className="gr-grid">{visibleFeed.map(request => <article className="gr-card" key={request._id}>
          <div className="gr-card-top"><span className="gr-category">{request.category}</span><span className="gr-expiry">Closes {date(request.expiresAt)}</span></div>
          <h3>{request.title}</h3><p className="gr-description">{request.description}</p>
          <div className="gr-meta"><span>◷ {request.location || "Location to be agreed"}</span><span>{request.budgetMin !== null || request.budgetMax !== null ? `${money(request.budgetMin)} – ${money(request.budgetMax)}` : "Budget open"}</span></div>
          <div className="gr-requester"><Avatar user={request.requester}/><div><strong>{request.requester?.name || "Member"}</strong><span>{request.requester?.university || "University community"}</span></div><span className="gr-response-count">{request.responses?.length || 0} responses</span></div>
          <div className="gr-card-actions"><button className="gr-primary small" disabled={request.viewerHasResponded} onClick={() => { setResponding(request); setResponseForm({ introduction: "", quoteGhs: "", message: "" }) }}>{request.viewerHasResponded ? "Response sent" : "Respond to request"}</button>
            <details className="gr-more"><summary aria-label="More actions">•••</summary><div><button onClick={() => setIgnored(v => [...v, request._id])}>Ignore for now</button><button onClick={() => runAction(request._id, "hide", () => hideGeneralRequest(request._id))}>Hide this request</button><button onClick={() => setReporting(request)}>Report request</button></div></details>
          </div>
        </article>)}</div>}
      {hasMore && <div className="gr-load-more"><button disabled={loading} onClick={() => loadFeed(page + 1, true)}>{loading ? "Loading…" : "Load more requests"}</button></div>}
    </>}

    {tab === "mine" && <div className="gr-list">{mine.length === 0 && !loading ? <div className="gr-empty">You have not posted a general request yet.</div> : mine.map(request => <article className="gr-manage-card" key={request._id}>
      <div className="gr-manage-head"><div><span className="gr-category">{request.category}</span><h3>{request.title}</h3></div><span className={`gr-status ${request.status}`}>{request.status.replaceAll("_", " ")}</span></div>
      <p>{request.description}</p><small>Posted {date(request.createdAt)} · Expires {date(request.expiresAt)} · {request.responses?.length || 0} responses</small>
      {request.responses?.length > 0 && <div className="gr-responses">{request.responses.map(response => <div className="gr-response" key={response._id}>
        <div className="gr-requester"><Avatar user={response.provider}/><div><strong>{response.provider?.name || "Member"}</strong><span>{response.provider?.university || "University community"} · {response.provider?.sellerReviewCount ? `${Number(response.provider.sellerRating || 0).toFixed(1)} ★ (${response.provider.sellerReviewCount})` : "No platform reviews yet"}</span></div></div>
        <p>{response.introduction}</p><div className="gr-quote">{response.quoteGhs === null ? "Quote to be discussed" : money(response.quoteGhs)}</div>{response.message && <p>{response.message}</p>}
        {request.status !== "filled" && request.status !== "cancelled" && request.status !== "expired" && <div className="gr-inline-actions"><button onClick={() => { setEditing({ request, response }); setEditForm({ quoteGhs: response.quoteGhs ?? "", message: response.message || "" }) }}>Discuss / revise terms</button><button className="gr-primary small" disabled={busyId === request._id} onClick={() => accept(request, response)}>Accept this response</button></div>}
        {response.status === "accepted" && <p className="gr-locked">✓ Terms accepted and locked · Agreement only; no paid booking or escrow yet.</p>}
      </div>)}</div>}
      {!["filled", "cancelled", "expired"].includes(request.status) && <button className="gr-text-action" disabled={busyId === request._id} onClick={() => runAction(request._id, "close", () => closeGeneralRequest(request._id))}>Close request early</button>}
    </article>)}</div>}

    {tab === "responses" && <div className="gr-list">{mine.length === 0 && !loading ? <div className="gr-empty">You have not responded to any requests.</div> : mine.map(request => {
      return <article className="gr-manage-card" key={request._id}><div className="gr-manage-head"><div><span className="gr-category">{request.category}</span><h3>{request.title}</h3></div><span className={`gr-status ${request.status}`}>{request.status.replaceAll("_", " ")}</span></div><p>{request.description}</p>
        {(request.responses || []).filter(item => item.provider).map(item => <div className="gr-response" key={item._id}><strong>Your response · {item.status.replaceAll("_", " ")}</strong><p>{item.introduction}</p><div className="gr-quote">{item.quoteGhs === null ? "Quote to be discussed" : money(item.quoteGhs)}</div>{item.message && <p>{item.message}</p>}{item.status !== "accepted" && item.status !== "not_selected" && <button onClick={() => { setEditing({ request, response: item }); setEditForm({ quoteGhs: item.quoteGhs ?? "", message: item.message || "" }) }}>Revise quote / message</button>}</div>)}
      </article>
    })}</div>}

    {tab === "hidden" && <div className="gr-list">{hidden.length === 0 && !loading ? <div className="gr-empty">No hidden requests.</div> : hidden.map(request => <article className="gr-manage-card" key={request._id}><h3>{request.title}</h3><p>{request.description}</p><button onClick={async () => { try { await unhideGeneralRequest(request._id); await loadMine("hidden") } catch (e) { setError(e.message) } }}>Restore to feed</button></article>)}</div>}

    {showCreate && <div className="gr-overlay" onClick={() => setShowCreate(false)}><form className="gr-dialog" onClick={e => e.stopPropagation()} onSubmit={submitRequest}>
      <div className="gr-dialog-head"><div><span className="gr-eyebrow">NEW COMMUNITY REQUEST</span><h3>What do you need help with?</h3></div><button type="button" onClick={() => setShowCreate(false)}>×</button></div>
      <label>Request title<input required maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Need a photographer for a graduation shoot"/></label>
      <label>Describe what you need<textarea required minLength={15} maxLength={2000} rows={5} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Explain the task, expected result, and any important details."/></label>
      <div className="gr-form-grid"><label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{["Academic", "Creative", "Technology", "Campus & home", "Personal", "Transport & errands", "Other"].map(x => <option key={x}>{x}</option>)}</select></label><label>General location<input maxLength={160} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="e.g. UCC campus"/></label></div>
      <div className="gr-form-grid"><label>Minimum budget (GHS)<input type="number" min="0" step="0.01" value={form.budgetMin} onChange={e => setForm({ ...form, budgetMin: e.target.value })} placeholder="Optional"/></label><label>Maximum budget (GHS)<input type="number" min="0" step="0.01" value={form.budgetMax} onChange={e => setForm({ ...form, budgetMax: e.target.value })} placeholder="Optional"/></label></div>
      <p className="gr-note">Your request stays discoverable for 7 days. It is not sent as a mass notification. Avoid posting phone numbers or precise private addresses.</p>
      <button className="gr-primary" disabled={busyId === "create"}>{busyId === "create" ? "Publishing…" : "Publish request"}</button>
    </form></div>}

    {responding && <div className="gr-overlay" onClick={() => setResponding(null)}><form className="gr-dialog" onClick={e => e.stopPropagation()} onSubmit={submitResponse}>
      <div className="gr-dialog-head"><div><span className="gr-eyebrow">RESPOND TO REQUEST</span><h3>{responding.title}</h3></div><button type="button" onClick={() => setResponding(null)}>×</button></div>
      <label>Introduce yourself and explain why you can help<textarea required minLength={20} maxLength={1000} rows={4} value={responseForm.introduction} onChange={e => setResponseForm({ ...responseForm, introduction: e.target.value })} placeholder="Mention relevant skills, experience, or examples."/></label>
      <label>Your quote in GHS<input type="number" min="0" step="0.01" value={responseForm.quoteGhs} onChange={e => setResponseForm({ ...responseForm, quoteGhs: e.target.value })} placeholder="Leave blank if you need to discuss"/></label>
      <label>Additional note<textarea rows={3} maxLength={1500} value={responseForm.message} onChange={e => setResponseForm({ ...responseForm, message: e.target.value })}/></label>
      <p className="gr-note">A response is not a confirmed booking. The requester may discuss terms before accepting; acceptance does not create payment or escrow protection yet.</p>
      <button className="gr-primary" disabled={busyId === responding._id}>{busyId === responding._id ? "Sending…" : "Send response"}</button>
    </form></div>}

    {editing && <div className="gr-overlay" onClick={() => setEditing(null)}><form className="gr-dialog" onClick={e => e.stopPropagation()} onSubmit={submitEdit}>
      <div className="gr-dialog-head"><div><span className="gr-eyebrow">DISCUSS THE TERMS</span><h3>Revise quote or message</h3></div><button type="button" onClick={() => setEditing(null)}>×</button></div>
      <label>Updated quote in GHS<input type="number" min="0" step="0.01" value={editForm.quoteGhs} onChange={e => setEditForm({ ...editForm, quoteGhs: e.target.value })} placeholder="Leave blank if not applicable"/></label>
      <label>Message<textarea rows={4} maxLength={1500} value={editForm.message} onChange={e => setEditForm({ ...editForm, message: e.target.value })} placeholder="Clarify scope, delivery, timing, or terms."/></label>
      <p className="gr-note">The latest terms remain negotiable until the requester accepts. Acceptance locks the agreement but does not create a paid booking or escrow protection.</p>
      <button className="gr-primary" disabled={busyId === editing.request._id}>Save discussion</button>
    </form></div>}

    {reporting && <div className="gr-overlay" onClick={() => setReporting(null)}><form className="gr-dialog" onClick={e => e.stopPropagation()} onSubmit={submitReport}>
      <div className="gr-dialog-head"><div><span className="gr-eyebrow">COMMUNITY SAFETY</span><h3>Report this request</h3></div><button type="button" onClick={() => setReporting(null)}>×</button></div>
      <label>Reason<select value={reportForm.reason} onChange={e => setReportForm({ ...reportForm, reason: e.target.value })}>{REPORT_REASONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label>Details (optional)<textarea rows={3} maxLength={1000} value={reportForm.details} onChange={e => setReportForm({ ...reportForm, details: e.target.value })}/></label>
      <p className="gr-note">The request will be hidden from your feed and sent for moderation. Reporting does not automatically remove the request or punish its author.</p>
      <button className="gr-primary" disabled={busyId === reporting._id}>Submit report</button>
    </form></div>}
  </section>
}

export default GeneralRequests

