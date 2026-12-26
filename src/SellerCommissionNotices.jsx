import { useCallback, useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function SellerCommissionNotices({ userToken }) {
  const [notices, setNotices] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const token = userToken || localStorage.getItem('silkroad_token') || localStorage.getItem('token') || ''

  const load = useCallback(async () => {
    if (!token) {
      setError('Sign in again to view commission notices.')
      return
    }
    const response = await fetch(`${API}/commission/seller/notices`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || 'Unable to load commission notices.')
    setNotices(Array.isArray(data.notices) ? data.notices : [])
    setError('')
  }, [token])

  useEffect(() => {
    let alive = true
    const refresh = () => load().catch(error => { if (alive) setError(error.message) })
    refresh()
    const timer = window.setInterval(refresh, 30000)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  const markRead = async id => {
    if (busyId) return
    setBusyId(id)
    try {
      const response = await fetch(`${API}/commission/seller/notices/${encodeURIComponent(id)}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Unable to acknowledge notice.')
      setNotices(current => current.map(notice => notice._id === id
        ? { ...notice, readAt: notice.readAt || new Date().toISOString() }
        : notice))
    } catch (error) {
      setError(error.message)
    } finally {
      setBusyId('')
    }
  }

  const unread = notices.filter(notice => !notice.readAt).length

  return (
    <section style={{ display: 'grid', gap: 12, color: '#f3ebdc', marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h3 style={{ margin: 0, color: '#d8bd8b', fontSize: 15 }}>Platform commission notices</h3>
        {unread > 0 && <span style={{ borderRadius: 999, padding: '4px 9px', background: '#c8a45b22', color: '#e4c98d', fontSize: 11, fontWeight: 700 }}>{unread} unread</span>}
      </div>
      {error && <p role="alert" style={{ margin: 0, color: '#fca5a5', fontSize: 12 }}>{error}</p>}
      {!error && notices.length === 0 && <p style={{ margin: 0, color: '#777', fontSize: 12 }}>No commission notices yet.</p>}
      {notices.map(notice => (
        <article key={notice._id} style={{
          background: notice.readAt ? '#171717' : '#201d17',
          border: `1px solid ${notice.readAt ? '#303030' : '#8c7044'}`,
          padding: 14, borderRadius: 12, display: 'grid', gap: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <strong style={{ fontSize: 13, color: '#f3ebdc' }}>{notice.title}</strong>
            {!notice.readAt && <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#d8b56e', flexShrink: 0 }} />}
          </div>
          <p style={{ margin: 0, color: '#b9b1a4', fontSize: 12, lineHeight: 1.6 }}>{notice.message}</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <time style={{ color: '#777', fontSize: 10 }} dateTime={notice.createdAt}>{notice.createdAt ? new Date(notice.createdAt).toLocaleString() : ''}</time>
            {!notice.readAt && <button type="button" disabled={busyId === notice._id} onClick={() => markRead(notice._id)} style={{
              border: '1px solid #8c7044', borderRadius: 8, background: 'transparent',
              color: '#e4c98d', padding: '7px 10px', fontSize: 11, cursor: 'pointer',
            }}>{busyId === notice._id ? 'Saving…' : 'Mark as read'}</button>}
          </div>
        </article>
      ))}
    </section>
  )
}
