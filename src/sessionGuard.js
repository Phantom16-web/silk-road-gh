// One browser, many tabs, ONE saved sign-in. Without this, signing in as someone else in a second tab silently
// changed who the first tab acts as, while the first tab kept showing the old name. This module makes the screen
// and the credentials agree before anything is sent, and keeps cached data apart per account.

let sessionUserId = null
let riderSessionId = null
export const setSessionUser = id => { sessionUserId = id ? String(id) : null }
export const setRiderSessionUser = id => { riderSessionId = id ? String(id) : null }

// Reads the account id from a sign-in token. This only reads it; the server is what actually verifies tokens.
export function tokenUserId(token) {
  try {
    const payload = String(token || "").split(".")[1]
    if (!payload) return null
    const json = JSON.parse(decodeURIComponent(escape(atob(payload.replace(/-/g, "+").replace(/_/g, "/")))))
    return json?.id ? String(json.id) : null
  } catch { return null }
}
export const currentUserId = () => tokenUserId(localStorage.getItem("silkroad_token")) || "guest"
export const scopedKey = base => `${base}:${currentUserId()}`

// Old builds stored these for the whole browser, so one person could see another person's orders and delivery codes.
const LEGACY = ["silkroad_orders", "silkroad_seller_notifications", "silkroad_delivery_otps", "sr_pending_rental_order", "silkroad_favs"]
export function purgeLegacyGlobalKeys() {
  try {
    if (localStorage.getItem("silkroad_scoped_v1")) return
    LEGACY.forEach(k => localStorage.removeItem(k))
    localStorage.setItem("silkroad_scoped_v1", "1")
  } catch { /* storage unavailable */ }
}

// Wraps fetch once. If a request is about to go out with the saved user token but the screen belongs to a different
// account (another tab signed in), the request is refused locally and the page is told to re-sync.
export function installSessionGuard() {
  if (typeof window === "undefined" || window.__srSessionGuard) return
  window.__srSessionGuard = true
  const original = window.fetch.bind(window)
  const changed = (message, event) => {
    window.dispatchEvent(new Event(event))
    return Promise.resolve(new Response(JSON.stringify({ message, code: "SESSION_CHANGED" }), { status: 409, headers: { "Content-Type": "application/json" } }))
  }
  window.fetch = (input, init) => {
    try {
      const headers = new Headers((init && init.headers) || (typeof input !== "string" && input.headers) || undefined)
      const auth = headers.get("Authorization") || ""
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : ""
      if (token) {
        if (token === localStorage.getItem("silkroad_token") && sessionUserId) {
          const id = tokenUserId(token)
          if (id && id !== sessionUserId) return changed("Your account was switched in another tab. Refreshing your session…", "silkroad_session_changed")
        }
        if (token === localStorage.getItem("silkroad_rider_token") && riderSessionId) {
          const id = tokenUserId(token)
          if (id && id !== riderSessionId) return changed("Your rider account was switched in another tab. Reloading…", "silkroad_rider_session_changed")
        }
      }
    } catch { /* never block a request because the guard itself failed */ }
    return original(input, init)
  }
}
