import { useEffect, useRef } from "react"
import { AIcon } from "./AccountIcons"
import { trackListingEvent } from "./api"

const DAY = 24 * 3600 * 1000

// Image-first card: the photo carries the card. Heart and a round add button float on top, text stays quiet.
function ProductCard({ item, rate, onSelect, onAddToCart, isFav = false, onToggleFav }) {
  const isDbItem = Boolean(item?._id)
  const cardRef = useRef(null)
  const impressionSent = useRef(false)
  useEffect(() => {
    if (!isDbItem || !cardRef.current || impressionSent.current) return
    if (typeof IntersectionObserver === "undefined") {
      impressionSent.current = true
      trackListingEvent(item._id, "impression")
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && !impressionSent.current) {
        impressionSent.current = true
        trackListingEvent(item._id, "impression")
        observer.disconnect()
      }
    }, { threshold: 0.35 })
    observer.observe(cardRef.current)
    return () => observer.disconnect()
  }, [isDbItem, item?._id])
  const selectItem = () => {
    if (isDbItem) trackListingEvent(item._id, "detail")
    onSelect?.()
  }
  const saveItem = () => {
    if (isDbItem && !isFav) trackListingEvent(item._id, "save")
    onToggleFav?.()
  }
  const addItem = () => {
    if (isDbItem) trackListingEvent(item._id, "cart")
    onAddToCart?.()
  }
  const sellerName = isDbItem ? item.seller?.name : item.seller
  const university = isDbItem ? item.seller?.university : item.university
  const itemPrice = Number(item.price || item.dailyRate || 0)
  const itemImage = item.image || `https://picsum.photos/seed/${item.id || item._id || "listing"}/600/750`
  const usdPrice = itemPrice / (Number(rate) || 1)
  const sellerStars = Number(item.seller?.sellerRating) || 0
  const rating = sellerStars > 0 ? sellerStars : Number(item.rating) > 0 ? Number(item.rating) : 0
  const reviewCount = Number(item.seller?.sellerReviewCount) || 0
  const isNew = item.createdAt && Date.now() - new Date(item.createdAt).getTime() < 7 * DAY

  return (
    <article className="hm-card" ref={cardRef}>
      <div className="pic">
        <button type="button" className="shot" onClick={selectItem} aria-label={`View ${item.title || "product details"}`}>
          <img className="bg" src={itemImage} alt="" aria-hidden="true" loading="lazy" />
          <img className="fg" src={itemImage} alt={item.title || "Marketplace listing"} loading="lazy" />
        </button>
        {isNew && <span className="flag">NEW</span>}
        <span className="cat">{item.category || "Marketplace"}</span>
        <button type="button" className={`heart ${isFav ? "on" : ""}`} onClick={saveItem} aria-pressed={isFav} aria-label={isFav ? "Remove from saved" : "Save for later"}>
          <AIcon name="heart" size={17} stroke={2.1} />
        </button>
        <button type="button" className="plus" onClick={addItem} aria-label={`Add ${item.title || "item"} to cart`}><AIcon name="plus" size={22} stroke={2.8} /></button>
      </div>
      <div className="body">
        <button type="button" className="ttl" onClick={selectItem}>{item.title || "Untitled listing"}</button>
        <div className="meta">
          <span>{sellerName || "Seller"}</span>
          {university && <><i />{university}</>}
          {rating > 0 && <><i /><span className="star"><AIcon name="star" size={11} stroke={1.5} />{Number(rating).toFixed(1)}{reviewCount > 0 && ` (${reviewCount})`}</span></>}
        </div>
        <div className="price"><b>₵{itemPrice.toLocaleString()}</b><span>≈ ${usdPrice.toFixed(2)}</span></div>
      </div>
    </article>
  )
}

export default ProductCard
