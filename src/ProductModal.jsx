import { useEffect, useRef, useState } from "react"
import "./ProductModal.css"
import { AIcon } from "./AccountIcons"
import { Stars } from "./ReviewSheet"

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

const DAY = 24 * 3600 * 1000
const DELIVERY = {
  Pickup: ["pin", "Campus pickup", "Meet the seller on campus"],
  Rider: ["bike", "Rider delivery", "A verified rider brings it to you"],
  Shipping: ["truck", "Shipping", "Sent to your address"],
}

function ProductModal({ item, onClose, onCart, toUSD, isFav = false, onToggleFav }) {
  const [zoom, setZoom] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [added, setAdded] = useState(false)
  const [note, setNote] = useState("")
  const [activeImage, setActiveImage] = useState(0)
  const [reviews, setReviews] = useState(null)
  const closeRef = useRef(null)
  const sellerId = item?.seller?._id

  useEffect(() => { setActiveImage(0); setZoom(null) }, [item?._id])

  useEffect(() => {
    if (!sellerId) return undefined
    let live = true
    fetch(`${API_URL}/reviews/seller/${sellerId}`).then(r => r.ok ? r.json() : null).then(d => { if (live) setReviews(d) }).catch(() => {})
    return () => { live = false }
  }, [sellerId])

  useEffect(() => {
    if (!item) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = event => { if (event.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    closeRef.current?.focus()
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKey) }
  }, [item, onClose])

  if (!item) return null

  const isDbItem = !!item._id
  const sellerName = (isDbItem ? item.seller?.name : item.seller) || "Silk Road seller"
  const university = isDbItem ? item.seller?.university : item.university
  const galleryImages = (Array.isArray(item.images) ? item.images.map(entry => typeof entry === "string" ? entry : entry?.url).filter(Boolean) : [])
  const itemImage = galleryImages[activeImage] || item.image || `https://picsum.photos/seed/${item.id || item._id || "silkroad"}/900/700`
  const delivery = Array.isArray(item.delivery) ? item.delivery : []
  const isRent = item.type === "rent"
  const price = Number(isRent ? item.dailyRate : item.price) || Number(item.price) || Number(item.dailyRate) || 0
  const sellerStars = Number(item.seller?.sellerRating) || 0
  const rating = sellerStars || Number(item.rating) || 0
  const reviewCount = Number(item.seller?.sellerReviewCount) || 0
  const description = item.desc || item.description || "No description has been provided for this listing."
  const long = description.length > 220
  const isNew = item.createdAt && Date.now() - new Date(item.createdAt).getTime() < 7 * DAY
  const hasCondition = item.condition && item.condition !== "N/A"

  const toggleZoom = event => {
    if (zoom) { setZoom(null); return }
    const r = event.currentTarget.getBoundingClientRect()
    setZoom({ x: ((event.clientX - r.left) / r.width) * 100, y: ((event.clientY - r.top) / r.height) * 100 })
  }
  const share = async () => {
    const url = isDbItem ? `${window.location.origin}/listing/${item._id}` : window.location.href
    try {
      if (navigator.share) { await navigator.share({ title: item.title, text: `${item.title} on Silk Road GH`, url }); return }
      await navigator.clipboard.writeText(url); setNote("Link copied")
    } catch { setNote("Couldn’t share. Copy the address from your browser.") }
    setTimeout(() => setNote(""), 2200)
  }
  const add = () => {
    if (added) return
    onCart(item); setAdded(true)
    setTimeout(onClose, 750)
  }

  return (
    <div className="pm-layer" onClick={onClose}>
      <section className="pm" role="dialog" aria-modal="true" aria-label={`${item.title || "Product"} details`} onClick={event => event.stopPropagation()}>
        <div className={`pm-media ${zoom ? "zoomed" : ""}`} onClick={toggleZoom}>
          <img className="bg" src={itemImage} alt="" aria-hidden="true" />
          <img className="fg" src={itemImage} alt={item.title || "Product listing"} style={zoom ? { transform: "scale(2.1)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
          <div className="pm-top" onClick={e => e.stopPropagation()}>
            <button type="button" ref={closeRef} className="pm-round" onClick={onClose} aria-label="Close product details"><AIcon name="back" size={20} /></button>
            <div className="pm-actions">
              <button type="button" className="pm-round" onClick={share} aria-label="Share this listing"><AIcon name="share" size={19} /></button>
              {onToggleFav && <button type="button" className={`pm-round fav ${isFav ? "on" : ""}`} onClick={onToggleFav} aria-pressed={isFav} aria-label={isFav ? "Remove from saved" : "Save for later"}><AIcon name="heart" size={20} stroke={2.1} /></button>}
            </div>
          </div>
          <div className="pm-badges">
            {isNew && <span className="pm-badge gold">New</span>}
            <span className="pm-badge">{isRent ? "For rent" : item.type === "service" ? "Service" : item.category || "For sale"}</span>
          </div>
          {!zoom && <span className="pm-hint"><AIcon name="search" size={13} />Tap to zoom</span>}
          {galleryImages.length > 1 && !zoom && <div className="pm-gallery" onClick={e => e.stopPropagation()}>
            {galleryImages.slice(0, 5).map((src, index) => <button type="button" key={`${src}-${index}`} className={activeImage === index ? "on" : ""} onClick={() => setActiveImage(index)} aria-label={`Show listing photo ${index + 1}`}><img src={src} alt="" loading="lazy"/></button>)}
          </div>}
        </div>

        <div className="pm-col">
          {note && <div className="pm-toast" role="status">{note}</div>}
          <div className="pm-scroll">
            <div className="pm-body">
              <div>
                <div className="pm-eyebrow">{item.category || "Marketplace listing"}</div>
                <h2 className="pm-title">{item.title || "Untitled listing"}</h2>
              </div>

              <div className="pm-price">
                <b>₵{price.toLocaleString()}</b>
                {isRent && <span className="per">per day</span>}
                <span className="usd">≈ ${toUSD(price)} USD</span>
              </div>

              <div className="pm-chips">
                {hasCondition && <span className="pm-chip"><AIcon name="sparkle" size={14} />{item.condition}</span>}
                {isRent && item.maxDays && <span className="pm-chip"><AIcon name="calendar" size={14} />Up to {item.maxDays} days</span>}
                <span className="pm-chip good"><AIcon name="shield" size={14} />Escrow protected</span>
              </div>

              <div className="pm-seller">
                {item.seller?.profileImage ? <img className="av" src={item.seller.profileImage} alt="" aria-hidden="true" style={{ objectFit: "cover" }} /> : <span className="av" aria-hidden="true">{String(sellerName).charAt(0).toUpperCase()}</span>}
                <div><b>{sellerName}</b><small>{university ? <><AIcon name="graduation" size={13} />{university}</> : "Silk Road seller"}</small></div>
                {rating > 0 && <span className="stars" aria-label={`Rated ${rating} out of 5`}><AIcon name="star" size={14} stroke={1.5} />{Number(rating).toFixed(1)}{reviewCount > 0 && <small>({reviewCount})</small>}</span>}
              </div>

              <div className="pm-card">
                <span className="pm-label">About this item</span>
                <p className={`pm-desc ${long && !expanded ? "clamp" : ""}`}>{description}</p>
                {long && <button type="button" className="pm-more" onClick={() => setExpanded(e => !e)}>{expanded ? "Show less" : "Read more"}</button>}
              </div>

              {sellerId && reviews && (
                <div className="pm-card">
                  <span className="pm-label">What buyers say</span>
                  {reviews.reviews?.length ? (
                    <ul className="pm-reviews">{reviews.reviews.slice(0, 3).map((r, i) => (
                      <li key={i}><div className="top"><Stars value={r.rating} size={14} /><b>{r.reviewer}</b>{r.test && <em>Test</em>}</div>{r.comment && <p>{r.comment}</p>}</li>
                    ))}</ul>
                  ) : <p className="pm-desc" style={{ margin: 0 }}>No reviews yet. Buyers can rate this seller after their delivery.</p>}
                </div>
              )}

              {delivery.length > 0 && (
                <div>
                  <span className="pm-label">Delivery options</span>
                  <div className="pm-delivery">
                    {delivery.map(option => { const [icon, name, sub] = DELIVERY[option] || ["package", option, ""]; return (
                      <div className="pm-opt" key={option}><span className="ic"><AIcon name={icon} size={19} /></span><div><b>{name}</b>{sub && <small>{sub}</small>}</div></div>
                    ) })}
                  </div>
                </div>
              )}

              <div className="pm-trust">
                <div><AIcon name="shield" size={20} />Paid only after delivery</div>
                <div><AIcon name="bike" size={20} />Verified riders</div>
                <div><AIcon name="phone" size={20} />Pay with MoMo</div>
              </div>
            </div>
          </div>

          <div className="pm-bar">
            <div className="tot"><small>{isRent ? "Per day" : "Price"}</small><b>₵{price.toLocaleString()}</b></div>
            <button type="button" className={`pm-add ${added ? "done" : ""}`} onClick={add}>
              {added ? <><AIcon name="check" size={20} stroke={2.6} />Added to cart</> : <><AIcon name="cart" size={20} />Add to cart</>}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default ProductModal
