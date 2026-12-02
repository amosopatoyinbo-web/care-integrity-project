import { useCallback, useEffect, useState } from 'react'
import { FiPlus, FiSend, FiClock, FiUsers, FiXCircle, FiTrash2, FiEdit2, FiAlertTriangle } from 'react-icons/fi'
import { adminBroadcastsApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, DataTable, Pill, Modal, Steps, Drawer, Alert, fmtDateTime, num } from '../ui'
import './comms.css'

/* Admin → Email Broadcasts (Phase 4b): email a group of users. Every broadcast has an unsubscribe link;
   account, payment and service emails are not affected by unsubscribing. */
const STATUS = { draft: ['Draft', 'soft'], scheduled: ['Scheduled', 'pending'], sending: ['Sending', 'pending'], paused: ['Paused', 'pending'], sent: ['Sent', 'active'], cancelled: ['Cancelled', 'inactive'], failed: ['Failed', 'inactive'] }
const ROLES = [['both', 'Professionals and employers'], ['caregiver', 'Healthcare professionals'], ['agency', 'Employers']]
const local = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16) }

export default function Broadcasts() {
  const [data, setData] = useState(null)
  const [wizard, setWizard] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(() => adminBroadcastsApi.list().then(setData).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  useEffect(() => { // keep progress fresh while something is sending
    if (!data?.data?.some(b => ['sending', 'paused'].includes(b.status))) return
    const t = setInterval(load, 10000); return () => clearInterval(t)
  }, [data, load])
  return (
    <>
      <PageHeader title="Email Broadcasts" subtitle="Email a group of users, now or at a set time. Every broadcast includes an unsubscribe link; account and payment emails are always sent." crumbs={[{ label: 'Communication' }, { label: 'Email Broadcasts' }]}
        actions={<button type="button" className="ad-btn ad-btn--primary" onClick={() => setWizard({})}><FiPlus aria-hidden="true" />New broadcast</button>} />
      <RequirePerm perm="comms.broadcast">
        <Card flush>
          <DataTable rows={data?.data || []} loading={!data} rowKey={b => b._id} onRowClick={b => setOpen(b._id)} empty="No broadcasts yet."
            columns={[
              { key: 'subject', label: 'Subject', main: true, render: b => <><strong>{b.subject}</strong><span className="ad-sub">{b.audienceLabel}</span></> },
              { key: 'status', label: 'Status', render: b => <Pill status={STATUS[b.status][1]}>{STATUS[b.status][0]}</Pill> },
              { key: 'progress', label: 'Sent', render: b => (b.counts.total ? <span className="ad-sub">{num(b.counts.sent)} of {num(b.counts.total)}{b.counts.failed ? ` · ${b.counts.failed} failed` : ''}</span> : <span className="ad-sub">—</span>) },
              { key: 'when', label: 'When', render: b => <span className="ad-sub">{b.status === 'scheduled' ? `Scheduled ${fmtDateTime(b.scheduledAt)}` : b.finishedAt ? fmtDateTime(b.finishedAt) : b.startedAt ? `Started ${fmtDateTime(b.startedAt)}` : `Created ${fmtDateTime(b.createdAt)}`}</span> },
            ]} />
        </Card>
      </RequirePerm>
      {wizard && <Wizard b={wizard} onClose={() => setWizard(null)} onDone={() => { setWizard(null); load() }} />}
      {open && <Detail id={open} onClose={() => setOpen(null)} onChanged={load} onEdit={b => { setOpen(null); setWizard(b) }} />}
    </>
  )
}

function Wizard({ b, onClose, onDone }) {
  const [step, setStep] = useState(0)
  const [id, setId] = useState(b._id || null)
  const [aud, setAud] = useState(() => ({ type: 'professionals', role: 'both', state: '', category: '', status: 'any', ...(b.audience || {}) }))
  const [types, setTypes] = useState([])
  const [count, setCount] = useState(null)
  const [f, setF] = useState(() => ({ subject: b.subject || '', heading: b.heading || '', message: b.message || '', buttonText: b.buttonText || '', buttonUrl: b.buttonUrl || '' }))
  const [pv, setPv] = useState(null)
  const [when, setWhen] = useState(b.scheduledAt ? local(b.scheduledAt) : '')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => { adminBroadcastsApi.audiences().then(r => setTypes(r.audiences)).catch(() => {}) }, [])
  useEffect(() => {
    setCount(null)
    const t = setTimeout(() => adminBroadcastsApi.audience(aud.type === 'custom' ? aud : { type: aud.type }).then(setCount).catch(() => setCount(null)), 300)
    return () => clearTimeout(t)
  }, [aud])
  const set = patch => setF(x => ({ ...x, ...patch }))
  const body = () => ({ ...f, audience: aud.type === 'custom' ? aud : { type: aud.type } })
  async function saveDraft() {
    const r = id ? await adminBroadcastsApi.update(id, body()) : await adminBroadcastsApi.create(body())
    setId(r._id); return r._id
  }
  async function toReview() {
    setBusy('review'); setErr('')
    try { const bid = await saveDraft(); setPv(await adminBroadcastsApi.preview(bid)); setStep(2) } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy('') }
  }
  async function act(kind) {
    setErr('')
    if (kind === 'send' && !(await confirmDialog({ title: 'Send this broadcast now?', message: `It goes to ${count?.total ?? 'the'} people in the audience${count && count.daysNeeded > 1 ? `, over about ${count.daysNeeded} days because of the daily email limit` : ''}. This cannot be undone once sent.`, confirmText: 'Send now' }))) return
    setBusy(kind)
    try {
      const bid = await saveDraft()
      if (kind === 'test') { const r = await adminBroadcastsApi.test(bid); toast.success(`Test sent to ${r.to}.`) }
      if (kind === 'draft') { toast.success('Draft saved.'); onDone() }
      if (kind === 'schedule') { await adminBroadcastsApi.send(bid, new Date(when).toISOString()); toast.success('Broadcast scheduled.'); onDone() }
      if (kind === 'send') { await adminBroadcastsApi.send(bid); toast.success('Sending started.'); onDone() }
    } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy('') }
  }
  const okStep = [count ? count.total > 0 : false, f.subject.trim().length >= 3 && f.message.trim().length >= 10 && !f.buttonText.trim() === !f.buttonUrl.trim(), true][step]
  return (
    <Modal size="lg" title={b._id ? 'Edit broadcast' : 'New broadcast'} onClose={onClose}>
      <Steps steps={['Audience', 'Message', 'Review and send']} current={step} />
      {step === 0 && (
        <div className="ad-form">
          <div className="ad-field"><span className="ad-label">Who gets it?</span>
            <div className="cm-aud" role="radiogroup">
              {types.map(t => <label key={t.key} className={`cm-aud__opt${aud.type === t.key ? ' is-on' : ''}`}><input type="radio" name="aud" checked={aud.type === t.key} onChange={() => setAud(a => ({ ...a, type: t.key }))} /> {t.label}</label>)}
            </div>
          </div>
          {aud.type === 'custom' && (
            <div className="ad-form-row">
              <div className="ad-field"><label className="ad-label" htmlFor="bc-r">Users</label><select id="bc-r" className="ad-select" value={aud.role} onChange={e => setAud(a => ({ ...a, role: e.target.value }))}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <div className="ad-field"><label className="ad-label" htmlFor="bc-s">State (2 letters)</label><input id="bc-s" className="ad-input" maxLength={2} value={aud.state} placeholder="Any" onChange={e => setAud(a => ({ ...a, state: e.target.value.toUpperCase() }))} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="bc-c">Professional category</label><input id="bc-c" className="ad-input" maxLength={60} value={aud.category} placeholder="Any (e.g. cna)" onChange={e => setAud(a => ({ ...a, category: e.target.value }))} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="bc-st">Account</label><select id="bc-st" className="ad-select" value={aud.status} onChange={e => setAud(a => ({ ...a, status: e.target.value }))}><option value="any">Any</option><option value="approved">Approved</option><option value="pending">Waiting for approval</option></select></div>
            </div>
          )}
          <Alert kind={count && count.total === 0 ? 'warning' : 'info'}>
            <FiUsers aria-hidden="true" /> {count ? <><strong>{num(count.total)}</strong> {count.total === 1 ? 'person' : 'people'} will get it{count.unsubscribed ? `; ${num(count.unsubscribed)} unsubscribed and left out` : ''}.{count.daysNeeded > 1 ? ` At ${num(count.dailyLimit)} emails a day this takes about ${count.daysNeeded} days.` : ''}</> : 'Counting…'}
          </Alert>
        </div>
      )}
      {step === 1 && (
        <div className="ad-form">
          <div className="ad-field"><label className="ad-label" htmlFor="bc-subj">Subject</label><input id="bc-subj" className="ad-input" maxLength={150} value={f.subject} onChange={e => set({ subject: e.target.value })} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="bc-h">Heading (optional)</label><input id="bc-h" className="ad-input" maxLength={150} value={f.heading} onChange={e => set({ heading: e.target.value })} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="bc-m">Message</label><textarea id="bc-m" className="ad-textarea" rows={9} maxLength={10000} value={f.message} onChange={e => set({ message: e.target.value })} /><span className="ad-hint">Each email starts with "Hi {'{name}'}," automatically. Leave a blank line between paragraphs.</span></div>
          <div className="ad-form-row">
            <div className="ad-field"><label className="ad-label" htmlFor="bc-bt">Button text (optional)</label><input id="bc-bt" className="ad-input" maxLength={60} value={f.buttonText} onChange={e => set({ buttonText: e.target.value })} /></div>
            <div className="ad-field"><label className="ad-label" htmlFor="bc-bu">Button link</label><input id="bc-bu" className="ad-input" maxLength={500} value={f.buttonUrl} placeholder="https://…" onChange={e => set({ buttonUrl: e.target.value })} /></div>
          </div>
        </div>
      )}
      {step === 2 && pv && (
        <div className="ad-form">
          <p className="cm-subject"><strong>Subject:</strong> {pv.subject} · <strong>To:</strong> {count ? `${num(count.total)} people` : ''}</p>
          <iframe title="Broadcast preview" srcDoc={pv.html} sandbox="" className="ad-email-frame" />
          <div className="ad-field"><label className="ad-label" htmlFor="bc-w">Send later (optional)</label><input id="bc-w" type="datetime-local" className="ad-input" value={when} onChange={e => setWhen(e.target.value)} style={{ maxWidth: 260 }} /></div>
        </div>
      )}
      {err && <p className="ad-error" role="alert" style={{ margin: '10px 0 0' }}>{err}</p>}
      <div className="ad-wizard__foot">
        <button type="button" className="ad-btn ad-btn--outline" onClick={() => (step ? setStep(step - 1) : onClose())}>{step ? 'Back' : 'Cancel'}</button>
        {step === 0 && <button type="button" className="ad-btn ad-btn--primary" disabled={!okStep} onClick={() => setStep(1)}>Next</button>}
        {step === 1 && <button type="button" className="ad-btn ad-btn--primary" disabled={!okStep || !!busy} onClick={toReview}>{busy === 'review' ? 'Preparing…' : 'Next'}</button>}
        {step === 2 && (
          <div className="ad-actions">
            <button type="button" className="ad-btn ad-btn--ghost" disabled={!!busy} onClick={() => act('draft')}>Save draft</button>
            <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy} onClick={() => act('test')}><FiSend aria-hidden="true" />{busy === 'test' ? 'Sending…' : 'Send test to me'}</button>
            {when
              ? <button type="button" className="ad-btn ad-btn--primary" disabled={!!busy} onClick={() => act('schedule')}><FiClock aria-hidden="true" />Schedule</button>
              : <button type="button" className="ad-btn ad-btn--green" disabled={!!busy} onClick={() => act('send')}><FiSend aria-hidden="true" />Send now</button>}
          </div>
        )}
      </div>
    </Modal>
  )
}

function Detail({ id, onClose, onChanged, onEdit }) {
  const [b, setB] = useState(null)
  const load = useCallback(() => adminBroadcastsApi.get(id).then(setB).catch(e => { toast.error(e.message); onClose() }), [id, onClose])
  useEffect(() => { load() }, [load])
  async function cancel() {
    if (!(await confirmDialog({ title: 'Cancel this broadcast?', message: 'Nobody else receives it. Emails already sent are not recalled.', confirmText: 'Cancel broadcast' }))) return
    try { await adminBroadcastsApi.cancel(id); toast.success('Broadcast cancelled.'); load(); onChanged() } catch (e) { toast.error(e.message) }
  }
  async function remove() {
    if (!(await confirmDialog({ title: 'Delete this draft?', message: 'The draft is removed.', confirmText: 'Delete' }))) return
    try { await adminBroadcastsApi.remove(id); toast.success('Draft deleted.'); onChanged(); onClose() } catch (e) { toast.error(e.message) }
  }
  const c = b?.counts || {}
  const pct = c.total ? Math.round(((c.sent + c.failed) / c.total) * 100) : 0
  return (
    <Drawer title={b?.subject || 'Broadcast'} subtitle={b?.audienceLabel || ''} onClose={onClose}
      footer={b && (
        <div className="ad-actions">
          {['draft', 'scheduled'].includes(b.status) && <button type="button" className="ad-btn ad-btn--outline" onClick={() => onEdit(b)}><FiEdit2 aria-hidden="true" />Edit</button>}
          {['scheduled', 'sending', 'paused'].includes(b.status) && <button type="button" className="ad-btn ad-btn--danger-outline" onClick={cancel}><FiXCircle aria-hidden="true" />Cancel broadcast</button>}
          {b.status === 'draft' && <button type="button" className="ad-btn ad-btn--icon is-danger" aria-label="Delete draft" onClick={remove}><FiTrash2 /></button>}
        </div>
      )}>
      {!b ? <div className="ad-skel" style={{ height: 240 }} /> : (
        <>
          <div className="ad-actions" style={{ marginBottom: 14 }}><Pill status={STATUS[b.status][1]}>{STATUS[b.status][0]}</Pill></div>
          {b.pausedReason && <div style={{ marginBottom: 12 }}><Alert kind="warning"><FiAlertTriangle aria-hidden="true" /> {b.pausedReason}</Alert></div>}
          {c.total > 0 && <><div className="cm-progress" aria-label={`${pct}% done`}><span style={{ width: `${pct}%` }} /></div><p className="ad-hint">{num(c.sent)} sent of {num(c.total)} · {num(c.failed)} failed · {num(c.skipped)} unsubscribed or skipped · {num(c.delivered)} delivered · {num(c.bounced)} bounced</p></>}
          <dl className="ad-dl">
            <dt>Audience</dt><dd>{b.audienceLabel}{b.audience?.type === 'custom' ? ` (${[b.audience.role, b.audience.state, b.audience.category, b.audience.status].filter(Boolean).join(', ')})` : ''}</dd>
            {b.scheduledAt && <><dt>Scheduled</dt><dd>{fmtDateTime(b.scheduledAt)}</dd></>}
            {b.startedAt && <><dt>Started</dt><dd>{fmtDateTime(b.startedAt)}</dd></>}
            {b.finishedAt && <><dt>Finished</dt><dd>{fmtDateTime(b.finishedAt)}</dd></>}
            <dt>Created</dt><dd>{fmtDateTime(b.createdAt)} by {b.createdBy}</dd>
            {b.heading && <><dt>Heading</dt><dd>{b.heading}</dd></>}
            <dt>Message</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{b.message}</dd>
            {b.buttonText && <><dt>Button</dt><dd>{b.buttonText} → {b.buttonUrl}</dd></>}
          </dl>
          {b.failedRecipients?.length > 0 && <><h3 style={{ fontSize: '0.92rem', margin: '20px 0 8px' }}>Failed</h3><ul className="ad-list">{b.failedRecipients.map(r => <li key={r.email}><span className="ad-list__main">{r.name || r.email}</span><span className="ad-sub">{r.email}</span></li>)}</ul></>}
        </>
      )}
    </Drawer>
  )
}
