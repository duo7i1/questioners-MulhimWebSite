/**
 * Mulhim Delta · Particle Ring — framework-free version (plain JavaScript, no dependencies).
 *
 * For static HTML pages (e.g. the Genetic Testing / packages page). It is a line-by-line port of the React original
 * (src/particle-ring/ParticleRing.tsx + WOrbit.tsx): the same markup and class names (so the SAME particle-ring.css
 * styles it), the same particle engine and numbers, the same scroll maths, keyboard map, timings and reduced-motion
 * behaviour. The explanation's entrance/exit (Motion's AnimatePresence mode="wait" in React) is done with the Web
 * Animations API using the same values: out 0.45 s to { opacity 0, y −10 px, blur 6 px }, then in 0.45 s from
 * { opacity 0, y 14 px, blur 6 px }, easing cubic-bezier(.16,1,.3,1).
 *
 * Usage:
 *   <link rel="stylesheet" href="particle-ring.css">
 *   <div id="why-host"></div>
 *   <script type="module">
 *     import { mountParticleRing } from "./particle-ring.js"
 *     mountParticleRing(document.getElementById("why-host"), { heading, label, items: [{ title, text }, …], dir: "rtl", lang: "ar" })
 *   </script>
 * Returns { select(i), destroy() }.
 */

export const WIDE_Q = "(min-width: 1200px) and (min-height: 700px)"
const RM_Q = "(prefers-reduced-motion: reduce)"
const EASE_CSS = "cubic-bezier(0.16, 1, 0.3, 1)"

/* ------------------------------------------------------------------ the particle engine (WOrbit.tsx, verbatim maths) */
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
export function createOrbit(box, count = 2600) {
  const c = document.createElement("canvas")
  box.setAttribute("aria-hidden", "true")
  box.appendChild(c)
  const state = { gather: performance.now() } // like React's effect on mount: the first gather plays when it appears
  const api = { el: box, pulse: () => { state.gather = performance.now() }, destroy: () => box.remove() }
  if (window.matchMedia(RM_Q).matches) return api
  const ctx = c.getContext("2d")
  if (!ctx) return api
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  let W = 0, H = 0
  const size = () => { W = box.clientWidth; H = box.clientHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr) }
  size()
  const ro = new ResizeObserver(size); ro.observe(box)
  const r = rand(7919)
  const pts = Array.from({ length: count }, () => {
    const band = r()
    const rad = band < 0.62 ? 1 - Math.abs(r() - r()) * 0.1 : band < 0.86 ? 0.72 + (r() - 0.5) * 0.04 : r() * 0.6
    return { b: r() * Math.PI * 2, k: 0, r: rad, w: band < 0.62 ? 0.7 + r() * 0.3 : band < 0.86 ? 0.45 : 0.16,
      v: band < 0.62 ? 0.055 : band < 0.86 ? -0.04 : 0.02, s: band < 0.62 ? 0.6 + r() * 1.3 : band < 0.86 ? 0.6 + r() * 0.9 : 0.5 + r() * 0.6 }
  })
  let visible = false, raf = 0, last = performance.now(), fade = 0
  const TOP = -Math.PI / 2
  const frame = (now) => {
    raf = 0; if (!visible || document.hidden) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fade = Math.min(1, fade + dt * 1.2)
    const R = Math.min(W, H) / 2 - 4, cx = W / 2, cy = H / 2
    const g = Math.max(0, 1 - (now - state.gather) / 1800), pull = g * g * 2.4
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.fillStyle = getComputedStyle(box).color
    for (const p of pts) {
      p.b += p.v * dt; const a = p.b + p.k; let d = TOP - a; d = Math.atan2(Math.sin(d), Math.cos(d))
      const near = Math.max(0, 1 - Math.abs(d) / Math.PI)
      p.k += d * pull * near * near * dt; p.k *= Math.exp(-dt * (pull > 0.05 ? 0.25 : 0.9))
      const rr = R * p.r; ctx.globalAlpha = fade * p.w * (0.55 + 0.45 * near * (0.35 + g))
      ctx.fillRect(cx + Math.cos(a) * rr - p.s / 2, cy + Math.sin(a) * rr - p.s / 2, p.s, p.s)
    }
    raf = requestAnimationFrame(frame)
  }
  const start = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); if (!visible) fade = 0; start() })
  io.observe(box); document.addEventListener("visibilitychange", start)
  api.destroy = () => { io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", start); cancelAnimationFrame(raf); box.remove() }
  return api
}

/* ------------------------------------------------------------------ the ring (ParticleRing.tsx) */
const h = (tag, attrs = {}, kids = []) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (v != null) k === "style" ? Object.assign(e.style, v) : k.startsWith("--") ? e.style.setProperty(k, v) : e.setAttribute(k, v)
  for (const k of [].concat(kids)) e.append(k)
  return e
}
const dotsSvg = () => {
  const NS = "http://www.w3.org/2000/svg"
  const s = document.createElementNS(NS, "svg")
  s.setAttribute("class", "w-ring-dots"); s.setAttribute("viewBox", "0 0 200 200"); s.setAttribute("aria-hidden", "true")
  for (const r of [96, 70]) { const ci = document.createElementNS(NS, "circle"); ci.setAttribute("cx", "100"); ci.setAttribute("cy", "100"); ci.setAttribute("r", String(r)); ci.setAttribute("pathLength", "360"); s.append(ci) }
  return s
}

export function mountParticleRing(host, { items, heading, label, dir = "ltr", lang, id = "why", count = 2600, mobileCount = 1100 }) {
  const n = items.length
  const rtl = dir === "rtl"
  const wideMq = window.matchMedia(WIDE_Q)
  const calmMq = window.matchMedia(RM_Q)
  let active = 0, wide, calm, scroll, orbit = null, tabs = [], ring = null, strip = null, panelBox = null, track = null, section = null
  const cleanups = []
  const tabId = (i) => `${id}-${wide ? "r" : "c"}${i}`

  const root = h("div", { class: "mring", dir, lang })
  host.append(root)

  /* the explanation: AnimatePresence mode="wait" — the old one leaves, then the new one arrives; rapid changes only
     ever show the latest (no queue) */
  let shown = -1, busy = false, cur = null
  const panelFor = (i) => h("div", { class: "w-why-x", role: "tabpanel", "aria-labelledby": tabId(i) }, h("p", { class: "w-why-answer" }, items[i].text))
  const freeze = (el) => { for (const a of el.getAnimations()) { try { a.commitStyles() } catch {} a.cancel() } }
  async function syncPanel(instant) {
    if (instant || calm || !cur) { if (cur) cur.remove(); cur = panelFor(active); panelBox.append(cur); shown = active; return }
    if (busy) return
    busy = true
    while (shown !== active) {
      freeze(cur)
      await cur.animate([{ opacity: 0, transform: "translateY(-10px)", filter: "blur(6px)" }], { duration: 450, easing: EASE_CSS, fill: "forwards" }).finished.catch(() => {})
      cur.remove()
      if (!panelBox) break
      cur = panelFor(active); shown = active; panelBox.append(cur)
      cur.animate([{ opacity: 0, transform: "translateY(14px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 450, easing: EASE_CSS })
    }
    busy = false
  }

  function setActive(i, instant = false) {
    if (i === active && !instant) return
    active = i
    tabs.forEach((b, k) => { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; b.dataset.on = k === i ? "true" : "false" })
    if (ring) ring.style.setProperty("--rot", `${(rtl ? 1 : -1) * active * (360 / n)}deg`)
    orbit?.pulse()
    syncPanel(instant)
  }

  function choose(i) {
    setActive(i)
    if (scroll && track) {
      // go to the middle of that point's stretch, so the scroll position and the ring agree
      const r = track.getBoundingClientRect()
      const span = track.offsetHeight - window.innerHeight
      window.scrollTo({ top: window.scrollY + r.top + span * ((i + 0.5) / n), behavior: "smooth" })
    }
    if (!wide && strip) {
      const card = strip.children[i]
      if (card && strip.scrollWidth > strip.clientWidth + 1) strip.scrollTo({ left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" })
    }
  }
  function onKey(e) {
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }
    let next = -1
    if (e.key in step) next = (active + step[e.key] + n) % n
    if (e.key === "Home") next = 0
    if (e.key === "End") next = n - 1
    if (next < 0) return
    e.preventDefault()
    choose(next)
    window.setTimeout(() => document.getElementById(tabId(next))?.focus(), 0)
  }

  /* desktop: the reading position turns the ring (Motion's useScroll, offset ["start start", "end end"]) */
  let sraf = 0
  const readScroll = () => {
    sraf = 0
    if (!scroll || !track) return
    const span = track.offsetHeight - window.innerHeight
    if (span <= 0) return
    const p = Math.min(1, Math.max(0, -track.getBoundingClientRect().top / span))
    const i = Math.min(n - 1, Math.max(0, Math.floor(p * n * 0.999)))
    if (i !== active) setActive(i)
  }
  const onScroll = () => { if (!sraf) sraf = requestAnimationFrame(readScroll) }
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addEventListener("resize", onScroll)
  cleanups.push(() => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(sraf) })

  /* phones: the card nearest the middle of the swipeable row is the active one */
  let craf = 0
  const readStrip = () => {
    craf = 0
    if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return
    const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2
    let best = 0, d = Infinity
    ;[...strip.children].forEach((c, i) => { const r = c.getBoundingClientRect(); const dd = Math.abs(r.left + r.width / 2 - mid); if (dd < d) { d = dd; best = i } })
    if (best !== active) setActive(best)
  }
  const onStrip = () => { if (!craf) craf = requestAnimationFrame(readStrip) }

  function render() {
    wide = wideMq.matches; calm = calmMq.matches; scroll = wide && !calm
    orbit?.destroy(); orbit = null; strip?.removeEventListener("scroll", onStrip)
    root.textContent = ""; tabs = []; ring = null; strip = null; cur = null; shown = -1; busy = false
    panelBox = h("div")
    const head = h("h2", { id: `${id}-title`, class: "w-display w-why-head" }, heading)
    let body
    if (wide) {
      ring = h("div", { class: "w-ring", "--rot": `${(rtl ? 1 : -1) * active * (360 / n)}deg`, "--step": `${360 / n}deg` })
      if (calm) ring.append(dotsSvg()); else { const b = h("div", { class: "w-ring-orbit" }); ring.append(b); orbit = createOrbit(b, count) }
      panelBox.className = "w-ring-center"
      const list = h("div", { role: "tablist", "aria-label": label, "aria-orientation": "horizontal", class: "w-ring-rot" })
      items.forEach((it, i) => {
        const b = h("button", { id: tabId(i), type: "button", role: "tab", class: "w-ring-pill" }, it.title)
        b.addEventListener("click", () => choose(i)); tabs.push(b)
        list.append(h("div", { class: "w-ring-pos", "--a": `${(rtl ? -1 : 1) * i * (360 / n)}deg` }, b))
      })
      list.addEventListener("keydown", onKey)
      ring.append(panelBox, list)
      body = ring
    } else {
      const orb = h("div", { class: "w-why-orb" })
      if (calm) orb.append(dotsSvg()); else { const b = h("div", { class: "w-why-orb-canvas" }); orb.append(b); orbit = createOrbit(b, mobileCount) }
      panelBox.className = "w-why-orb-in"
      orb.append(panelBox)
      strip = h("div", { role: "tablist", "aria-label": label, class: "w-why-strip" })
      items.forEach((it, i) => {
        const b = h("button", { id: tabId(i), type: "button", role: "tab", class: "w-why-card" }, it.title)
        b.addEventListener("click", () => choose(i)); tabs.push(b); strip.append(b)
      })
      strip.addEventListener("keydown", onKey)
      strip.addEventListener("scroll", onStrip, { passive: true })
      body = h("div", { class: "w-why-mobile" }, [orb, strip])
    }
    track = h("div", { class: "w-why-track", "--n": String(n) }, h("div", { class: "w-why-frame" }, h("div", { class: "w-wrap w-why-grid" }, [head, body])))
    section = h("section", { id, "aria-labelledby": `${id}-title`, class: "w-why", "data-mode": scroll ? "scroll" : "static" }, track)
    root.append(section)
    setActive(active, true)
    onScroll()
  }
  render()
  const rerender = () => render()
  wideMq.addEventListener("change", rerender); calmMq.addEventListener("change", rerender)
  cleanups.push(() => { wideMq.removeEventListener("change", rerender); calmMq.removeEventListener("change", rerender) })

  return {
    select: (i) => choose(Math.max(0, Math.min(n - 1, i))),
    destroy: () => { cleanups.forEach((f) => f()); orbit?.destroy(); panelBox = null; root.remove() },
  }
}
