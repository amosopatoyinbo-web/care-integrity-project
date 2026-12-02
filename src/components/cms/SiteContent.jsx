import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { contentApi } from '../../lib/api'

/* Website Pages (Phase 5b): applies text, link and image edits from Admin → Website Pages to the public pages,
   without changing the page code. An edit is stored against the ORIGINAL text (or link / image address) and its
   position among identical ones on the page, e.g. "t:Join the movement#0". It is applied only while that original
   is still on the page, so with no edits — or after the page code changes — the page shows exactly what the code
   renders. Header and footer edits belong to the 'site' scope and apply on every public page.
   In the admin preview (?cmsEdit=1 inside the admin's iframe) the page lists its editable items to the admin and
   shows the admin's unsaved values live. */
export const CMS_PAGES = [
  { slug: 'home', path: '/', label: 'Home' },
  { slug: 'about', path: '/about', label: 'About' },
  { slug: 'how', path: '/how-it-works', label: 'How It Works' },
  { slug: 'professionals', path: '/for-caregivers', label: 'For Healthcare Professionals' },
  { slug: 'agencies', path: '/for-agencies', label: 'For Agencies & Employers' },
  { slug: 'founding', path: '/founding-agency', label: 'Founding Agency' },
  { slug: 'pricing', path: '/pricing', label: 'Pricing' },
  { slug: 'standards', path: '/standards', label: 'Standards' },
]
const SLUG_BY_PATH = Object.fromEntries(CMS_PAGES.map(p => [p.path, p.slug]))
/* Parts edited elsewhere (packages, the 10 Standards, announcements) or that change per visitor. */
const SKIP = '[data-cms-skip], script, style, noscript, .pr-grid, .pr-error, .pr-loading, .standards__grid, .h-std__grid, .anb-wrap, .navbar__user, .fb-toast, [aria-live]'
const ORIGINAL = new WeakMap() // node -> original text / attribute, so edits are always matched on the original
const norm = s => String(s || '').replace(/\s+/g, ' ').trim()
const safeHref = v => /^(\/(?!\/)|https:\/\/|mailto:|tel:|#)/i.test(String(v || '').trim())
const safeSrc = v => /^(\/(?!\/)|https:\/\/)/i.test(String(v || '').trim())

function scopes(scope) {
  if (scope === 'site') return [...document.querySelectorAll('header.navbar, footer.footer')]
  const m = document.querySelector('main'); return m ? [m] : []
}
/* Walks one scope and returns every editable item with its id. */
function collect(roots) {
  const items = [], seen = {}
  const id = (kind, orig) => { const k = `${kind}:${orig}`; const n = seen[k] || 0; seen[k] = n + 1; return `${k}#${n}` }
  let heading = ''
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.nodeType === 1) {
        if (/^H[1-3]$/.test(n.tagName)) heading = norm(n.innerText || n.textContent).slice(0, 80)
        if (n.tagName === 'A' && n.getAttribute('href')) {
          if (!ORIGINAL.has(n)) ORIGINAL.set(n, n.getAttribute('href'))
          const orig = ORIGINAL.get(n)
          items.push({ id: id('a', orig), kind: 'link', node: n, original: orig, label: norm(n.textContent).slice(0, 80), heading })
        } else if (n.tagName === 'IMG' && n.getAttribute('src')) {
          if (!ORIGINAL.has(n)) ORIGINAL.set(n, { src: n.getAttribute('src'), alt: n.getAttribute('alt') || '' })
          const orig = ORIGINAL.get(n)
          items.push({ id: id('i', orig.src), kind: 'image', node: n, original: orig.src, alt: orig.alt, heading })
        }
        continue
      }
      if (!ORIGINAL.has(n)) ORIGINAL.set(n, n.nodeValue)
      const orig = norm(ORIGINAL.get(n))
      if (!orig || orig.length < 2 || !/[A-Za-z]/.test(orig)) continue
      items.push({ id: id('t', orig), kind: 'text', node: n, original: orig, heading })
    }
  }
  return items
}
const WRITTEN = new WeakMap() // node -> the text this component wrote, to tell its own changes from React's
function apply(items, overrides) {
  for (const it of items) {
    const v = overrides?.[it.id]
    if (it.kind === 'text') {
      const raw = ORIGINAL.get(it.node)
      const next = typeof v === 'string' && v.trim() ? `${raw.match(/^\s*/)[0]}${v.trim()}${raw.match(/\s*$/)[0]}` : raw
      if (it.node.nodeValue !== next) { WRITTEN.set(it.node, next); it.node.nodeValue = next }
    } else if (it.kind === 'link') {
      const href = v?.href && safeHref(v.href) ? v.href.trim() : ORIGINAL.get(it.node)
      if (it.node.getAttribute('href') !== href) it.node.setAttribute('href', href)
      if (href !== ORIGINAL.get(it.node)) it.node.dataset.cmsHref = href; else delete it.node.dataset.cmsHref
    } else if (it.kind === 'image') {
      const o = ORIGINAL.get(it.node)
      const src = v?.src && safeSrc(v.src) ? v.src.trim() : o.src
      const alt = typeof v?.alt === 'string' ? v.alt : o.alt
      if (it.node.getAttribute('src') !== src) it.node.setAttribute('src', src)
      if ((it.node.getAttribute('alt') || '') !== alt) it.node.setAttribute('alt', alt)
    }
  }
}

let request = null
const loadPublished = () => (request ||= contentApi.pages().catch(() => { request = null; return null }))
const DEFAULT_TITLE = typeof document !== 'undefined' ? document.title : ''
const metaDesc = () => document.querySelector('meta[name="description"]')
const DEFAULT_DESC = typeof document !== 'undefined' ? metaDesc()?.getAttribute('content') || '' : ''

export default function SiteContent() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const slug = SLUG_BY_PATH[pathname]
  const edit = new URLSearchParams(search).get('cmsEdit') === '1' && window.parent !== window
  const [published, setPublished] = useState(null)
  const preview = useRef(null) // { page, site, meta } sent by the admin editor
  useEffect(() => { if (!edit) loadPublished().then(setPublished) }, [edit])

  useEffect(() => {
    const data = () => (edit ? preview.current : published)
    const run = () => {
      const d = data()
      for (const scope of ['site', slug].filter(Boolean)) apply(collect(scopes(scope)), (scope === 'site' ? d?.site : d?.page ?? d?.[slug])?.overrides)
      const meta = slug ? (edit ? d?.page?.meta : d?.[slug]?.meta) : null
      document.title = meta?.title || DEFAULT_TITLE
      metaDesc()?.setAttribute('content', meta?.description || DEFAULT_DESC)
      if (edit) {
        const list = s => collect(scopes(s)).map(({ node, ...x }) => x)
        window.parent.postMessage({ type: 'cms-items', slug, page: slug ? list(slug) : [], site: list('site') }, window.location.origin)
      }
    }
    let frame = 0
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(run) }
    const obs = new MutationObserver(muts => {
      let outside = false
      for (const m of muts) {
        if (m.type === 'characterData') {
          if (WRITTEN.get(m.target) === m.target.nodeValue) continue // our own change
          ORIGINAL.delete(m.target); WRITTEN.delete(m.target) // React changed the text: it is the new original
        }
        outside = true
      }
      if (outside) schedule()
    })
    obs.observe(document.body, { childList: true, subtree: true, characterData: true })
    schedule()
    // Edited links: follow the new address (internal links through the router).
    const onClick = e => {
      if (edit) {
        // In the preview a click picks the item to edit instead of following links or pressing buttons.
        e.preventDefault(); e.stopPropagation()
        const t = e.target
        const all = [...collect(scopes('site')).map(x => ({ ...x, scope: 'site' })), ...(slug ? collect(scopes(slug)).map(x => ({ ...x, scope: 'page' })) : [])]
        const box = t.closest?.('a,img')
        const it = all.find(x => x.kind !== 'text' && x.node === box) || all.find(x => x.kind === 'text' && t.contains?.(x.node))
        if (it) window.parent.postMessage({ type: 'cms-select', id: it.id, scope: it.scope }, window.location.origin)
        return
      }
      const a = e.target.closest?.('a[href]')
      if (!a) return
      const href = a.dataset.cmsHref
      if (!href || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      e.preventDefault(); e.stopPropagation()
      if (href.startsWith('/')) navigate(href); else window.location.href = href
    }
    document.addEventListener('click', onClick, true)
    const onMsg = e => {
      if (!edit || e.origin !== window.location.origin || e.source !== window.parent) return
      if (e.data?.type === 'cms-preview') { preview.current = e.data; schedule() }
      if (e.data?.type === 'cms-focus') {
        const it = collect(scopes(e.data.scope === 'site' ? 'site' : slug)).find(x => x.id === e.data.id)
        const el = it ? (it.node.nodeType === 3 ? it.node.parentElement : it.node) : null
        if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('cms-flash'); setTimeout(() => el.classList.remove('cms-flash'), 1600) }
      }
    }
    window.addEventListener('message', onMsg)
    if (edit) window.parent.postMessage({ type: 'cms-ready', slug }, window.location.origin)
    return () => { obs.disconnect(); cancelAnimationFrame(frame); document.removeEventListener('click', onClick, true); window.removeEventListener('message', onMsg); document.title = DEFAULT_TITLE; metaDesc()?.setAttribute('content', DEFAULT_DESC) }
  }, [slug, edit, published, navigate])

  return edit ? <style>{'.cms-flash{outline:3px solid #D4AF37 !important;outline-offset:3px;transition:outline .2s} main a,main img,main p,main h1,main h2,main h3,main li,main span,footer a,footer p,footer span,header a{cursor:pointer}'}</style> : null
}
