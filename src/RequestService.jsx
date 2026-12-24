import { useEffect, useRef, useState } from "react"
import PublishedServiceRequests from "./PublishedServiceRequests"
import GeneralRequests from "./GeneralRequests"
import "./RequestService.css"

export default function RequestService({ initialListing = null, user = null, onSignIn = () => {} }) {
  const [view, setView] = useState("services")
  const contentRef = useRef(null)
  const scrollAfterSwitch = useRef(false)
  const switchView = next => {
    if (next === view) {
      requestAnimationFrame(() => contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
      return
    }
    scrollAfterSwitch.current = true
    setView(next)
  }
  useEffect(() => {
    if (scrollAfterSwitch.current) {
      scrollAfterSwitch.current = false
      requestAnimationFrame(() => contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
    }
  }, [view])
  useEffect(() => { if (initialListing?._id) setView("services") }, [initialListing?._id])
  return <main className="rs-page">
    <section className="rs-hero">
      <div className="rs-hero-copy">
        <span className="rs-eyebrow">SERVICES, FOUND ON CAMPUS</span>
        <h1>The right help is <em>closer than you think.</em></h1>
        <p>Find skilled people in your university community, or post a request when the exact service you need is not listed.</p>
        <div className="rs-hero-actions">
          <button className="rs-button primary" type="button" aria-controls="rs-main-content" onClick={() => switchView("services")}>Explore services <span>↗</span></button>
          <button className="rs-button secondary" type="button" aria-controls="rs-main-content" onClick={() => switchView("general")}>Post a request <span>＋</span></button>
        </div>
        <div className="rs-trust-line"><span>01</span> Discover local skills <i/> <span>02</span> Compare responses <i/> <span>03</span> Agree on the work</div>
      </div>
      <div className="rs-hero-art" aria-hidden="true">
        <div className="rs-art-glow"/>
        <div className="rs-art-card"><span className="rs-art-mark">S</span><div className="rs-art-lines"><b/><b/><b/></div><div className="rs-art-orbit orbit-one"/><div className="rs-art-orbit orbit-two"/></div>
        <div className="rs-art-label"><span className="rs-live-dot"/> CAMPUS SKILLS NETWORK</div>
      </div>
    </section>

    <section className="rs-intro-row">
      <div><span className="rs-eyebrow">YOUR NEXT STEP</span><h2>How can we help?</h2><p>Choose a listed service or describe something specific you need.</p></div>
      <div className="rs-mode-switch" role="tablist" aria-label="Service options">
        <button className={view === "services" ? "active" : ""} role="tab" aria-selected={view === "services"} type="button" onClick={() => switchView("services")}>Browse services</button>
        <button className={view === "general" ? "active" : ""} role="tab" aria-selected={view === "general"} type="button" onClick={() => switchView("general")}>General requests</button>
      </div>
    </section>

    {view === "services" ? <section className="rs-content" id="rs-main-content" ref={contentRef}>
      <div className="rs-section-heading"><div><span className="rs-eyebrow">AVAILABLE NOW</span><h2>Explore services</h2><p>Connect with people offering skills and services in your community.</p></div><span className="rs-section-index">01 / 02</span></div>
      <PublishedServiceRequests initialListing={initialListing}/>
    </section> : <section className="rs-content rs-general-content" id="rs-main-content" ref={contentRef}>
      <div className="rs-section-heading"><div><span className="rs-eyebrow">BEYOND THE CATALOGUE</span><h2>Ask the community</h2><p>Post what you need. People with the right skills can discover and respond.</p></div><span className="rs-section-index">02 / 02</span></div>
      {user ? <GeneralRequests/> : <div className="rs-signin"><h3>Join the campus request board</h3><p>Sign in to discover requests, respond to opportunities, and publish what you need.</p><button className="rs-button primary" onClick={onSignIn}>Sign in to continue ↗</button></div>}
    </section>}

    <section className="rs-how">
      <div><span className="rs-eyebrow">A CLEARER WAY TO GET THINGS DONE</span><h2>From first message to agreed work.</h2></div>
      <div className="rs-how-steps"><article><span>01</span><h3>Find or describe</h3><p>Browse an existing service or publish a general request.</p></article><article><span>02</span><h3>Discuss the details</h3><p>Compare introductions, clarify scope and negotiate a quote.</p></article><article><span>03</span><h3>Agree before work</h3><p>Accept the terms only when the scope and price are clear.</p></article></div>
      <p className="rs-how-footnote">A general-request acceptance currently locks the agreed terms only. It does not create a paid booking or escrow protection.</p>
    </section>
  </main>
}
