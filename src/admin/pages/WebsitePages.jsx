import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiSave, FiUploadCloud, FiTrash2, FiRotateCcw, FiExternalLink, FiMonitor, FiSmartphone, FiType, FiLink, FiImage, FiClock, FiSearch, FiCrosshair, FiAlertTriangle } from 'react-icons/fi'
import { adminContentApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Alert, Pill, Tabs, fmtDateTime } from '../ui'
import { CMS_PAGES } from '../../components/cms/SiteContent'
import './websitePages.css'

/* Admin → Website Pages (Phase 5b): edit the text, buttons/links and images of the public pages inside their
   existing layout, with a live preview, drafts, publishing and version history. "Header & footer" edits apply
   on every page. Nothing changes for visitors until you publish. */
const SCOPES = [...CMS_PAGES, { slug: 'site', path: '/', label: 'Header & footer' }]
const KIND_ICON = { text: FiType, link: FiLink, image: FiImage }
const short = (s, n = 70) => (s.length > n ? `${s.slice(0, n)}…` : s)
const emptyData = () => ({ overrides: {}, meta: { title: '', description: '' } })
const clean = d => ({ overrides: Object.fromEntries(Object.entries(d.overrides).filter(([, v]) => (typeof v === 'string' ? v.trim() : v && (v.href?.trim() || v.src?.trim() || typeof v.alt === 'string')))), meta: { title: d.meta.title?.trim() || '', description: d.meta.description?.trim() || '' } })
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b))

export default function WebsitePages() {
  const [slug, setSlug] = useState('home')
  const [doc, setDoc] = useState(null)
  const [other, setOther] = useState(null)   // the other scope's published edits, for a faithful preview
  const [data, setData] = useState(null)
  const [items, setItems] = useState(null)
  const [q, setQ] = useState('')
  const [width, setWidth] = useState('desktop')
  const [busy, setBusy] = useState('')
  const [picked, setPicked] = useState('')
  const frame = useRef(null)
  const scope = SCOPES.find(s => s.slug === slug)
  const isSite = slug === 'site'
  const baseline = useMemo(() => (doc ? { ...emptyData(), ...(doc.draft || doc.published || {}), meta: { ...emptyData().meta, ...((doc.draft || doc.published)?.meta || {}) } } : null), [doc])
  const dirty = data && baseline && !same(data, baseline)

  const load = useCallback(async s => {
    setDoc(null); setData(null); setItems(null); setPicked('')
    try {
      const [d, o] = await Promise.all([adminContentApi.page(s), adminContentApi.page(s === 'site' ? 'home' : 'site')])
      setDoc(d); setOther(o.published)
      const base = d.draft || d.published
      setData({ overrides: { ...(base?.overrides || {}) }, meta: { title: base?.meta?.title || '', description: base?.meta?.description || '' } })
    } catch (e) { toast.error(e.message) }
  }, [])
  useEffect(() => { load(slug) }, [slug, load])
  useEffect(() => {
    if (!dirty) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  // Live preview: send the working copy to the page in the iframe.
  const send = useCallback(() => {
    const w = frame.current?.contentWindow
    if (!w || !data) return
    const mine = { overrides: data.overrides, meta: data.meta }
    w.postMessage(isSite ? { type: 'cms-preview', site: mine, page: other || null } : { type: 'cms-preview', page: mine, site: other || null }, window.location.origin)
  }, [data, isSite, other])
  useEffect(() => { send() }, [send])
  useEffect(() => {
    const onMsg = e => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return
      if (e.data?.type === 'cms-ready') send()
      if (e.data?.type === 'cms-items') setItems(isSite ? e.data.site : e.data.page)
      if (e.data?.type === 'cms-select' && (e.data.scope === 'site') === isSite) {
        setPicked(e.data.id); setQ('')
        requestAnimationFrame(() => document.getElementById(`wp-${btoa(unescape(encodeURIComponent(e.data.id))).replace(/=/g, '')}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [send, isSite])

  const setEdit = (id, v) => setData(d => { const o = { ...d.overrides }; if (v === undefined) delete o[id]; else o[id] = v; return { ...d, overrides: o } })
  const focus = id => frame.current?.contentWindow?.postMessage({ type: 'cms-focus', id, scope: isSite ? 'site' : 'page' }, window.location.origin)
  async function switchTo(s) {
    if (s === slug) return
    if (dirty && !(await confirmDialog({ title: 'Leave without saving?', message: 'Your changes to this page are not saved. Save a draft first to keep them.', confirmText: 'Leave', danger: true }))) return
    setSlug(s)
  }
  const ids = useMemo(() => new Set((items || []).map(i => i.id)), [items])
  const stale = data ? Object.keys(data.overrides).filter(id => items && !ids.has(id)) : []
  const editCount = data ? Object.keys(clean(data).overrides).length : 0
  async function saveDraft() {
    setBusy('draft')
    try { const d = await adminContentApi.saveDraft(slug, clean(data)); setDoc(d); toast.success('Draft saved. Visitors still see the published page.') } catch (e) { toast.error(e.errors?.[0]?.message || e.message) } finally { setBusy('') }
  }
  async function discard() {
    if (!(await confirmDialog({ title: 'Discard the draft?', message: 'Your unpublished changes are removed. The published page is not affected.', confirmText: 'Discard draft', danger: true }))) return
    setBusy('discard')
    try { await adminContentApi.discardDraft(slug); await load(slug); toast.success('Draft discarded.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function publish() {
    const n = editCount
    if (stale.length && !(await confirmDialog({ title: 'Some edits are no longer on the page', message: `${stale.length} edit${stale.length === 1 ? '' : 's'} no longer match the page (its wording was changed in the code). They are kept but have no effect. Publish anyway?`, confirmText: 'Publish anyway' }))) return
    if (!(await confirmDialog({ title: `Publish ${scope.label}?`, message: n ? `${n} edit${n === 1 ? '' : 's'} go live${isSite ? ' on every page' : ''} within a minute. The current version stays in the history.` : 'There are no edits, so the page goes back to its built-in wording.', confirmText: 'Publish' }))) return
    setBusy('publish')
    try { const d = await adminContentApi.publishPage(slug, clean(data)); setDoc(d); setData(x => ({ ...x })); toast.success(`${scope.label} published.`) } catch (e) { toast.error(e.errors?.[0]?.message || e.message) } finally { setBusy('') }
  }
  async function restore(h) {
    if (!(await confirmDialog({ title: `Restore version ${h.version}?`, message: `${h.original ? 'The page as built (no edits)' : `The version published ${fmtDateTime(h.at)} (${h.edits} edits)`} is published again.${dirty ? ' Your unsaved changes are lost.' : ''}`, confirmText: 'Restore' }))) return
    try { await adminContentApi.restorePage(slug, h.version); await load(slug); toast.success(`Version ${h.version} restored.`) } catch (e) { toast.error(e.message) }
  }

  const ql = q.trim().toLowerCase()
  const shown = (items || []).filter(i => !ql || i.original.toLowerCase().includes(ql) || (i.label || '').toLowerCase().includes(ql) || String(data?.overrides[i.id]?.href || data?.overrides[i.id] || '').toLowerCase().includes(ql))
  const groups = []
  for (const i of shown) { const g = groups[groups.length - 1]; if (g && g.heading === i.heading) g.items.push(i); else groups.push({ heading: i.heading, items: [i] }) }
  const status = !doc ? '' : doc.draft ? `Draft saved ${fmtDateTime(doc.draftAt)}${doc.draftBy ? ` by ${doc.draftBy}` : ''}` : doc.published ? `Version ${doc.version} published ${fmtDateTime(doc.publishedAt)}` : 'Built-in wording (no edits published)'

  return (
    <>
      <PageHeader title="Website Pages" subtitle="Change the text, buttons and images of the public pages. Layouts stay as they are." crumbs={[{ label: 'Content' }, { label: 'Website Pages' }]}
        actions={<>
          <a className="ad-btn ad-btn--outline" href={scope.path} target="_blank" rel="noopener noreferrer"><FiExternalLink aria-hidden="true" />View live</a>
          {doc?.draft && <button type="button" className="ad-btn ad-btn--ghost" disabled={!!busy} onClick={discard}><FiTrash2 aria-hidden="true" />Discard draft</button>}
          <button type="button" className="ad-btn ad-btn--outline" disabled={!data || !!busy || !dirty} onClick={saveDraft}><FiSave aria-hidden="true" />{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!data || !!busy || (!dirty && !doc?.draft)} onClick={publish}><FiUploadCloud aria-hidden="true" />{busy === 'publish' ? 'Publishing…' : 'Publish'}</button>
        </>} />
      <RequirePerm perm="content.pages">
        <div style={{ marginBottom: 12 }}>
          <Tabs pills value={slug} onChange={switchTo} tabs={SCOPES.map(s => ({ key: s.slug, label: s.label }))} />
        </div>
        <p className="ad-hint" style={{ margin: '0 0 14px' }}>{status}{dirty ? ' · unsaved changes' : ''}. Click any text, button or image in the preview to find it in the list.</p>
        <div className="wp-layout">
          <div className="wp-fields">
            {!isSite && data && (
              <Card title="Search engines and browser tab" subtitle="Leave empty to keep the site-wide title and description.">
                <div className="ad-field"><label className="ad-label" htmlFor="wp-title">Page title</label><input id="wp-title" className="ad-input" maxLength={120} value={data.meta.title} onChange={e => setData(d => ({ ...d, meta: { ...d.meta, title: e.target.value } }))} placeholder="The Care Integrity Project · Equipping caregivers. Elevating Care." /></div>
                <div className="ad-field"><label className="ad-label" htmlFor="wp-desc">Description</label><textarea id="wp-desc" className="ad-textarea" rows={2} maxLength={300} value={data.meta.description} onChange={e => setData(d => ({ ...d, meta: { ...d.meta, description: e.target.value } }))} /></div>
              </Card>
            )}
            <Card flush title={`Text, buttons and images${items ? ` (${items.length})` : ''}`} subtitle={editCount ? `${editCount} edited` : 'Nothing edited yet'}>
              <div className="ad-filters"><label className="ad-filters__search"><FiSearch aria-hidden="true" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Find text on this page" aria-label="Find text on this page" /></label></div>
              {!items ? <div className="ad-skel" style={{ height: 300, margin: 16 }} /> : (
                <div className="wp-list">
                  {stale.length > 0 && (
                    <div className="wp-group">
                      <Alert kind="warning"><FiAlertTriangle aria-hidden="true" /> {stale.length} edit{stale.length === 1 ? ' is' : 's are'} no longer on the page. The original wording changed, so {stale.length === 1 ? 'it has' : 'they have'} no effect.</Alert>
                      {stale.map(id => <div key={id} className="wp-item"><span className="ad-sub">{short(id.replace(/^[tai]:/, '').replace(/#\d+$/, ''))}</span><button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setEdit(id, undefined)}><FiTrash2 aria-hidden="true" />Remove</button></div>)}
                    </div>
                  )}
                  {groups.map((g, gi) => (
                    <div key={gi} className="wp-group">
                      {g.heading && <div className="wp-group__head">{short(g.heading, 60)}</div>}
                      {g.items.map(i => <Field key={i.id} item={i} value={data.overrides[i.id]} picked={picked === i.id} onChange={v => setEdit(i.id, v)} onFocus={() => focus(i.id)} />)}
                    </div>
                  ))}
                  {!shown.length && <p className="ad-hint" style={{ padding: 16 }}>Nothing matches.</p>}
                </div>
              )}
            </Card>
            {doc && (
              <Card title={<h2><FiClock aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Versions</h2>}>
                {doc.history.length === 0 ? <p className="ad-hint" style={{ margin: 0 }}>Earlier versions appear here after you publish.</p> : (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {doc.history.map(h => (
                      <li key={`${h.version}-${h.at}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--ad-border)' }}>
                        <span><strong>Version {h.version}</strong><span className="ad-sub">{h.original ? 'The page as built' : `${fmtDateTime(h.at)} · ${h.edits} edits${h.by ? ` · ${h.by}` : ''}`}</span></span>
                        <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => restore(h)}><FiRotateCcw aria-hidden="true" />Restore</button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
          </div>
          <div className="wp-preview">
            <div className="wp-preview__bar">
              <span><Pill status={dirty ? 'pending' : doc?.draft ? 'info' : 'active'}>{dirty ? 'Unsaved preview' : doc?.draft ? 'Draft preview' : 'Published'}</Pill> {isSite ? 'Shown on the home page' : scope.path}</span>
              <span className="ad-actions">
                <button type="button" className={`ad-btn ad-btn--icon${width === 'desktop' ? ' is-active' : ''}`} aria-label="Desktop width" aria-pressed={width === 'desktop'} onClick={() => setWidth('desktop')}><FiMonitor /></button>
                <button type="button" className={`ad-btn ad-btn--icon${width === 'phone' ? ' is-active' : ''}`} aria-label="Phone width" aria-pressed={width === 'phone'} onClick={() => setWidth('phone')}><FiSmartphone /></button>
              </span>
            </div>
            <div className={`wp-frame wp-frame--${width}`}>
              <iframe key={slug} ref={frame} title={`Preview of ${scope.label}`} src={`${scope.path}?cmsEdit=1`} onLoad={send} />
            </div>
          </div>
        </div>
      </RequirePerm>
    </>
  )
}

function Field({ item, value, picked, onChange, onFocus }) {
  const Icon = KIND_ICON[item.kind]
  const id = `wp-${btoa(unescape(encodeURIComponent(item.id))).replace(/=/g, '')}`
  const edited = value !== undefined
  return (
    <div id={id} className={`wp-item${picked ? ' is-picked' : ''}${edited ? ' is-edited' : ''}`}>
      <div className="wp-item__head">
        <span className="wp-item__kind"><Icon aria-hidden="true" />{item.kind === 'link' ? `Link: ${short(item.label || item.original, 40)}` : item.kind === 'image' ? 'Image' : 'Text'}</span>
        <span className="ad-actions">
          {edited && <Pill status="info">Edited</Pill>}
          <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label="Show on the page" title="Show on the page" onClick={onFocus}><FiCrosshair /></button>
          {edited && <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label="Back to the original" title="Back to the original" onClick={() => onChange(undefined)}><FiRotateCcw /></button>}
        </span>
      </div>
      {item.kind === 'text' && (item.original.length > 70
        ? <textarea className="ad-textarea" rows={3} maxLength={2000} aria-label={`Text: ${short(item.original, 60)}`} value={value ?? item.original} onFocus={onFocus} onChange={e => onChange(e.target.value === item.original ? undefined : e.target.value)} />
        : <input className="ad-input" maxLength={2000} aria-label={`Text: ${short(item.original, 60)}`} value={value ?? item.original} onFocus={onFocus} onChange={e => onChange(e.target.value === item.original ? undefined : e.target.value)} />)}
      {item.kind === 'link' && (
        <>
          <input className="ad-input" maxLength={500} aria-label={`Link address for ${short(item.label || item.original, 40)}`} value={value?.href ?? item.original} onFocus={onFocus} onChange={e => onChange(e.target.value === item.original ? undefined : { href: e.target.value })} />
          <span className="ad-hint">The button text is edited as text. Use a site path (/pricing) or a full https:// address.</span>
        </>
      )}
      {item.kind === 'image' && (
        <div className="wp-img">
          <img src={value?.src || item.original} alt="" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <input className="ad-input" maxLength={500} aria-label="Image address" value={value?.src ?? item.original} onFocus={onFocus} onChange={e => { const src = e.target.value; const alt = value?.alt; onChange(src === item.original && alt === undefined ? undefined : { ...(src !== item.original ? { src } : {}), ...(alt !== undefined ? { alt } : {}) }) }} />
            <input className="ad-input" style={{ marginTop: 6 }} maxLength={300} aria-label="Image description for screen readers" placeholder="Description (alt text)" value={value?.alt ?? item.alt ?? ''} onChange={e => { const alt = e.target.value; const src = value?.src; onChange(alt === (item.alt || '') && !src ? undefined : { ...(src ? { src } : {}), ...(alt !== (item.alt || '') ? { alt } : {}) }) }} />
          </div>
        </div>
      )}
      {edited && item.kind === 'text' && <span className="ad-hint">Original: {short(item.original, 120)}</span>}
    </div>
  )
}
