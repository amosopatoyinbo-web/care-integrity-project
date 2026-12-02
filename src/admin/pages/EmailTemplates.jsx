import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiMail, FiSliders, FiLock, FiEdit2, FiSend, FiRotateCcw, FiSave, FiCheckCircle, FiAlertTriangle } from 'react-icons/fi'
import { adminEmailApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, Pill, Modal, Alert, SearchBox, fmtDateTime } from '../ui'
import './comms.css'

/* Admin → Email Templates (Phase 4b): the wording of every email, plus sender and design settings. */
export default function EmailTemplates() {
  const [tab, setTab] = useState('templates')
  return (
    <>
      <PageHeader title="Email Templates" subtitle="The wording of every email the platform sends. Unedited emails use the standard wording." crumbs={[{ label: 'Communication' }, { label: 'Email Templates' }]} />
      <RequirePerm perm="comms.templates">
        <div className="ad-card" style={{ marginBottom: 20 }}>
          <Tabs value={tab} onChange={setTab} tabs={[{ key: 'templates', label: 'Emails', icon: FiMail }, { key: 'settings', label: 'Sender & design', icon: FiSliders }]} />
        </div>
        {tab === 'templates' ? <TemplateList /> : <SenderSettings />}
      </RequirePerm>
    </>
  )
}

function TemplateList() {
  const [data, setData] = useState(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => adminEmailApi.templates().then(setData).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const groups = useMemo(() => {
    if (!data) return []
    const rx = q.trim().toLowerCase()
    return data.groups.map(g => ({ ...g, items: data.templates.filter(t => t.group === g.key && (!rx || t.label.toLowerCase().includes(rx))) })).filter(g => g.items.length)
  }, [data, q])
  if (!data) return <div className="ad-card ad-skel" style={{ height: 300 }} />
  return (
    <>
      <div style={{ marginBottom: 16, maxWidth: 360 }}><SearchBox value={q} onChange={setQ} placeholder="Find an email" /></div>
      <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
        {groups.map(g => (
          <Card key={g.key} title={g.label} subtitle={`${g.items.length} email${g.items.length === 1 ? '' : 's'}${g.items.some(t => t.edited) ? ` · ${g.items.filter(t => t.edited).length} edited` : ''}`} flush>
            <ul className="ad-list cm-list">
              {g.items.map(t => (
                <li key={t.key}>
                  <button type="button" className="cm-row" onClick={() => setOpen(t.key)} data-ui={`admin.email.${t.key}`}>
                    <span className="ad-list__main"><strong>{t.label}</strong></span>
                    <span className="ad-actions">
                      {t.sensitive && <Pill status="soft"><FiLock aria-hidden="true" /> Security</Pill>}
                      {t.edited ? <Pill status="pending">Edited</Pill> : <Pill status="soft">Standard</Pill>}
                      <FiEdit2 aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {open && <TemplateEditor tkey={open} onClose={() => setOpen(null)} onSaved={load} />}
    </>
  )
}

const EMPTY = { subject: '', heading: '', message: '', buttonText: '' }
function TemplateEditor({ tkey, onClose, onSaved }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(EMPTY)
  const [tab, setTab] = useState('edit')
  const [pv, setPv] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  // Loads once per email (and after save/restore). Not tied to onClose, so a parent re-render never resets the form.
  const closeRef = useRef(onClose); closeRef.current = onClose
  const dirty = useRef(false) // edits in progress are never overwritten by a late load
  const load = useCallback((reset = false) => adminEmailApi.template(tkey).then(r => {
    setD(r); setPv(r.current)
    if (reset || !dirty.current) { setF({ ...EMPTY, ...(r.template || {}) }); dirty.current = false }
  }).catch(e => { toast.error(e.message); closeRef.current() }), [tkey])
  useEffect(() => { load() }, [load])
  const set = patch => { dirty.current = true; setF(x => ({ ...x, ...patch })) }
  const changed = d && JSON.stringify({ ...EMPTY, ...(d.template || {}) }) !== JSON.stringify(f)
  useEffect(() => {
    if (!d || tab !== 'preview') return
    const t = setTimeout(() => adminEmailApi.preview(tkey, f).then(r => { setPv(r); setErr('') }).catch(e => setErr(e.message)), 350)
    return () => clearTimeout(t)
  }, [f, tab, d, tkey])
  async function save() {
    setBusy('save'); setErr('')
    try { await adminEmailApi.save(tkey, f); toast.success('Email saved. New emails use this wording now.'); onSaved(); load(true) } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy('') }
  }
  async function test() {
    setBusy('test')
    try { const r = await adminEmailApi.test(tkey, f); toast.success(`Test sent to ${r.to}.`) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function restore() {
    if (!(await confirmDialog({ title: 'Restore the standard wording?', message: 'Your edits to this email are removed. New emails use the standard wording.', confirmText: 'Restore' }))) return
    setBusy('restore')
    try { await adminEmailApi.restore(tkey); toast.success('Standard wording restored.'); onSaved(); load(true) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  return (
    <Modal size="lg" title={d ? d.label : 'Email'} subtitle={d ? (d.template ? `Edited ${fmtDateTime(d.updatedAt)} by ${d.updatedBy}` : 'Standard wording') : ''} onClose={onClose}
      footer={d && (
        <>
          {d.template && <button type="button" className="ad-btn ad-btn--ghost" disabled={!!busy} onClick={restore}><FiRotateCcw aria-hidden="true" />Restore standard</button>}
          <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy || !d.default} onClick={test}><FiSend aria-hidden="true" />{busy === 'test' ? 'Sending…' : 'Send test to me'}</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!!busy || !changed || !Object.values(f).some(v => v.trim())} onClick={save}><FiSave aria-hidden="true" />{busy === 'save' ? 'Saving…' : 'Save'}</button>
        </>
      )}>
      {!d ? <div className="ad-skel" style={{ height: 320 }} /> : (
        <>
          <div style={{ margin: '-8px -22px 16px' }}><Tabs value={tab} onChange={setTab} tabs={[{ key: 'edit', label: 'Edit' }, { key: 'preview', label: 'Preview' }, { key: 'standard', label: 'Standard wording' }]} /></div>
          {d.sensitive && <div style={{ marginBottom: 12 }}><Alert kind="info"><FiLock aria-hidden="true" /> Security email. Keep the code or password placeholder in the message if you change it; the content is never stored in the Email Log.</Alert></div>}
          {tab === 'edit' && (
            <div className="ad-form">
              <p className="ad-hint" style={{ margin: 0 }}>Leave a field empty to keep the standard wording for that part. Parts that depend on the situation (amounts, dates, tables) stay automatic.</p>
              <div className="ad-field"><label className="ad-label" htmlFor="et-s">Subject</label><input id="et-s" className="ad-input" maxLength={200} value={f.subject} placeholder={d.default?.subject || ''} onChange={e => set({ subject: e.target.value })} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="et-h">Heading</label><input id="et-h" className="ad-input" maxLength={200} value={f.heading} placeholder="Standard heading" onChange={e => set({ heading: e.target.value })} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="et-m">Main message</label><textarea id="et-m" className="ad-textarea" rows={7} maxLength={5000} value={f.message} placeholder="Standard message. Leave a blank line between paragraphs." onChange={e => set({ message: e.target.value })} /><span className="ad-hint">The greeting ("Hi …,") stays at the top. A blank line starts a new paragraph.</span></div>
              <div className="ad-field"><label className="ad-label" htmlFor="et-b">Button text</label><input id="et-b" className="ad-input" maxLength={60} value={f.buttonText} placeholder="Standard button text" onChange={e => set({ buttonText: e.target.value })} /></div>
              {d.placeholders.length > 0 && (
                <div className="ad-field"><span className="ad-label">Placeholders for this email</span>
                  <div className="cm-chips">{d.placeholders.map(p => <button key={p} type="button" className="cm-chip" onClick={() => set({ message: `${f.message}${f.message && !f.message.endsWith(' ') ? ' ' : ''}{${p}}` })} title="Add to the message">{`{${p}}`}</button>)}</div>
                  <span className="ad-hint">Click to add to the message, or type them in any field.</span>
                </div>
              )}
              {err && <span className="ad-error" role="alert">{err}</span>}
            </div>
          )}
          {tab === 'preview' && (pv ? <><p className="cm-subject"><strong>Subject:</strong> {pv.subject}</p><iframe title="Email preview" srcDoc={pv.html} sandbox="" className="ad-email-frame" /><p className="ad-hint">Preview with sample data.</p></> : <Alert kind="info">No preview with sample data for this email.</Alert>)}
          {tab === 'standard' && (d.default ? <><p className="cm-subject"><strong>Subject:</strong> {d.default.subject}</p><iframe title="Standard email" srcDoc={d.default.html} sandbox="" className="ad-email-frame" /></> : <Alert kind="info">No preview with sample data for this email.</Alert>)}
        </>
      )}
    </Modal>
  )
}

function SenderSettings() {
  const [s, setS] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { adminEmailApi.settings().then(r => { setS(r); setF({ senderName: r.senderName || '', replyTo: r.replyTo || '', logoUrl: r.logoUrl || '', headerColor: r.headerColor || '', buttonColor: r.buttonColor || '', footerText: r.footerText || '', broadcastDailyLimit: String(r.broadcastDailyLimit || 100) }) }).catch(e => toast.error(e.message)) }, [])
  if (!f) return <div className="ad-card ad-skel" style={{ height: 300 }} />
  const set = patch => setF(x => ({ ...x, ...patch }))
  async function save() {
    setBusy(true); setErr('')
    try { const r = await adminEmailApi.saveSettings({ ...f, broadcastDailyLimit: Number(f.broadcastDailyLimit) || 100 }); setS(x => ({ ...x, ...r })); toast.success('Email settings saved. They apply within a minute.') } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  const colour = (k, label, def) => (
    <div className="ad-field"><label className="ad-label" htmlFor={`es-${k}`}>{label}</label>
      <span className="cm-colour"><input type="color" aria-label={`${label} picker`} value={f[k] || def} onChange={e => set({ [k]: e.target.value.toUpperCase() })} /><input id={`es-${k}`} className="ad-input" maxLength={7} value={f[k]} placeholder={def} onChange={e => set({ [k]: e.target.value })} /></span>
      <span className="ad-hint">Empty: {def}</span></div>
  )
  return (
    <div className="ad-grid ad-grid--2">
      <Card title="Sender" subtitle={`Emails are sent from ${s.fromAddress}.`}>
        <div className="ad-form">
          <div className="ad-field"><label className="ad-label" htmlFor="es-n">Sender name</label><input id="es-n" className="ad-input" maxLength={80} value={f.senderName} placeholder="The Care Integrity Project" onChange={e => set({ senderName: e.target.value })} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="es-r">Reply-to address</label><input id="es-r" className="ad-input" type="email" maxLength={200} value={f.replyTo} placeholder="Replies go to the sender address" onChange={e => set({ replyTo: e.target.value })} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="es-l">Broadcast emails per day</label><input id="es-l" className="ad-input" type="number" min={1} max={100000} value={f.broadcastDailyLimit} onChange={e => set({ broadcastDailyLimit: e.target.value })} /><span className="ad-hint">Your email plan's daily limit (Resend free plan: 100). Every email counts towards it; a broadcast pauses at the limit and continues the next day.</span></div>
          {s.webhookConfigured
            ? <Alert kind="success"><FiCheckCircle aria-hidden="true" /> Delivery tracking is on: the Email Log shows delivered, bounced and spam.</Alert>
            : <Alert kind="warning"><FiAlertTriangle aria-hidden="true" /> Delivery tracking is off. Add a Resend webhook for <strong>/api/email/webhook</strong> and set RESEND_WEBHOOK_SECRET on the server.</Alert>}
        </div>
      </Card>
      <Card title="Design" subtitle="Used in every email. Empty fields keep the standard design.">
        <div className="ad-form">
          <div className="ad-field"><label className="ad-label" htmlFor="es-logo">Logo (https:// image link)</label><input id="es-logo" className="ad-input" maxLength={500} value={f.logoUrl} placeholder="No logo" onChange={e => set({ logoUrl: e.target.value })} /></div>
          <div className="ad-form-row">{colour('headerColor', 'Header colour', '#0F4C81')}{colour('buttonColor', 'Button colour', '#2EAF8F')}</div>
          <div className="ad-field"><label className="ad-label" htmlFor="es-f">Footer text</label><input id="es-f" className="ad-input" maxLength={300} value={f.footerText} placeholder="e.g. Louisville, Kentucky" onChange={e => set({ footerText: e.target.value })} /></div>
          {err && <span className="ad-error" role="alert">{err}</span>}
          <div><button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : 'Save settings'}</button></div>
        </div>
      </Card>
    </div>
  )
}
