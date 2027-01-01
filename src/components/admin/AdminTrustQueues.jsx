import React, { useCallback, useEffect, useState } from 'react'
import { employmentVerificationApi, credentialReviewApi, documentAccessApi } from '../../lib/api'
import { toast, confirmDialog } from '../feedback/feedback'
import './AdminTrustQueues.css'
import QueueTools from './QueueTools'

const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const fmtDay = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')
function fmtYearMonth(ym) {
  if (!ym) return ''
  const [year, month] = ym.split('-')
  if (!year || !month) return ym
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/* Opens a short-lived document link in a new tab (tab opened first so pop-up blockers allow it). */
async function openSigned(getUrl) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await getUrl()
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) { tab?.close(); toast.error(err.message || 'Could not open the document.') }
}

/* ── Prewritten template sets ── */
const TEMPLATES = {
  employment: [
    { label: 'Select a template (optional)', value: '' },
    { label: 'Request another employer contact', value: 'Please provide the name and business email address of another authorized employer representative who can confirm your employment.' },
    { label: 'HR contact unreachable', value: 'We were unable to reach the employer contact provided. Please provide an updated business email address.' },
    { label: 'Review job title and dates', value: 'Please review and confirm your job title and dates of employment.' },
    { label: 'Information mismatch — review and resubmit', value: 'The information provided by the employer does not match your submitted employment history. Please review, correct and resubmit.' },
    { label: 'Request end date contact', value: 'Please provide an updated employer contact to confirm your employment end date.' },
  ],
}

/* ── Template-aware message dialog ── */
function TemplateDialog({ title, label, templates, onSubmit, onCancel }) {
  const [text, setText] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const ref = React.useRef(null)
  React.useEffect(() => { ref.current?.focus() }, [])
  async function submit(e) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try { onSubmit(text.trim()) } finally { setBusy(false) }
  }
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 28, maxWidth: 520, width: '92%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,.18)' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: '#0F4C81' }}>{title}</h3>
        <form onSubmit={submit} noValidate>
          {templates && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '.82rem', marginBottom: 4, color: '#555' }}>Use a template</label>
              <select
                style={{ width: '100%', border: '1px solid #d0d0d0', borderRadius: 6, padding: '7px 10px', fontSize: '.875rem', background: '#fff', cursor: 'pointer' }}
                defaultValue=""
                onChange={e => { if (e.target.value) setText(e.target.value) }}
              >
                {templates.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          )}
          <label style={{ display: 'block', fontWeight: 600, fontSize: '.82rem', marginBottom: 4, color: '#555' }}>{label}</label>
          <textarea
            ref={ref}
            rows={4}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="The professional will see this message."
            style={{ width: '100%', border: '1px solid #d0d0d0', borderRadius: 6, padding: '8px 10px', fontSize: '.875rem', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
          />
          <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
            <button type="button" onClick={onCancel} disabled={busy} style={{ padding: '8px 18px', border: '1px solid #d0d0d0', borderRadius: 6, background: '#fff', cursor: 'pointer', fontSize: '.9rem' }}>Cancel</button>
            <button type="submit" disabled={busy || !text.trim()} style={{ padding: '8px 18px', border: 'none', borderRadius: 6, background: '#0F4C81', color: '#fff', cursor: 'pointer', fontSize: '.9rem', fontWeight: 600 }}>Send</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* Show a template-aware dialog. Returns the trimmed text, or null if canceled. */
function askWithTemplates({ title, label, templates }) {
  return new Promise(resolve => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const ReactDOM = window.__reactDomClient__ || null
    // Render via dynamic import to keep the bundle tree-shakeable
    import('react-dom/client').then(({ createRoot }) => {
      const root = createRoot(container)
      const done = val => { root.unmount(); container.remove(); resolve(val) }
      root.render(<TemplateDialog title={title} label={label} templates={templates} onSubmit={done} onCancel={() => done(null)} />)
    })
  })
}

/* Asks for a required reason (employment-specific, with templates). */
function askReason(title, label) {
  return askWithTemplates({ title, label: label || 'Message to the professional', templates: null })
}

const STATUS_LABEL = { pending: 'Waiting for HR', needs_info: 'Waiting on professional', hr_responded: 'HR responded — review needed', approved: 'Approved', declined: 'Declined', cancelled: 'Canceled' }

/* ── Employment confirmation queue ── */
function EmploymentQueue() {
  const [status, setStatus] = useState('pending')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await employmentVerificationApi.adminList(status)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function act(item, kind) {
    let reason
    if (kind === 'decline') { reason = await askReason('Decline Employment Confirmation Request', 'Reason for declining (sent to the professional)'); if (!reason) return }
    if (kind === 'request-info') { reason = await askWithTemplates({ title: 'Request more information', label: 'What information is needed? (sent to the professional)', templates: TEMPLATES.employment }); if (!reason) return }
    if (kind === 'approve' && !(await confirmDialog({
      title: 'Approve Employment Confirmation',
      message: `Confirm ${item.caregiverId?.fullName}'s position as ${item.role} at ${item.orgName}? It will show as "Employment Confirmed" on their profile.`,
      confirmText: 'Approve',
    }))) return
    setBusy(item._id)
    try {
      if (kind === 'approve') await employmentVerificationApi.approve(item._id)
      if (kind === 'decline') await employmentVerificationApi.decline(item._id, reason)
      if (kind === 'request-info') await employmentVerificationApi.requestInfo(item._id, reason)
      if (kind === 'resend') await employmentVerificationApi.resendHr(item._id)
      toast.success({ approve: 'Employment Confirmed.', decline: 'Position declined. The professional has been told why.', 'request-info': 'Request sent to the professional.', resend: 'HR email sent again.' }[kind])
      await load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {['pending', 'hr_responded', 'needs_info', 'approved', 'declined', 'Canceled'].map(s => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`atq-filter${status === s ? ' is-active' : ''}`} onClick={() => setStatus(s)}>
            {STATUS_LABEL[s]} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(item => {
        const hr = item.hr || {}
        const isOpen = open === item._id
        const actionable = item.status === 'pending' || item.status === 'needs_info' || item.status === 'hr_responded'

        // Approve is only enabled when there is affirmative confirmation:
        // - HR responded with 'confirmed', OR
        // - Platform employer confirmed
        // In all other cases (no response, denied, unable) Approve is disabled.
        const hrConfirmed = hr.response === 'confirmed'
        const platformConfirmed = item.agency?.response === 'confirmed'
        const canApprove = hrConfirmed || platformConfirmed
        const approveBlockReason = !canApprove
          ? hr.response === 'denied'
            ? 'HR denied this position — cannot approve without affirmative confirmation'
            : hr.response === 'unable'
            ? 'HR was unable to confirm — cannot approve without affirmative confirmation'
            : 'Waiting for HR or employer confirmation before approval is available'
          : null

        // Self-confirmation flag: HR responder name matches the professional's name
        const possibleSelfConfirm = hr.responderName && item.caregiverId?.fullName &&
          hr.responderName.trim().toLowerCase() === item.caregiverId.fullName.trim().toLowerCase()
        return (
          <article key={item._id} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{item.caregiverId?.fullName || 'Caregiver'} · {item.role} at {item.orgName}</h4>
                <p className="atq-card__meta">
                  {fmtYearMonth(item.startDate) || '?'} – {fmtYearMonth(item.endDate) || 'present'} · submitted {fmtDay(item.createdAt)}
                  {item.caregiverId?._id && <> · <a href={`/caregiver/profile?view=agency&id=${item.caregiverId._id}`} target="_blank" rel="noreferrer">View profile</a></>}
                </p>
                <QueueTools queue="employment" itemId={item._id} since={item.createdAt} active={item.status === 'pending' && !platformConfirmed && !hrConfirmed} />
              </div>
              <span className={`atq-pill atq-pill--${item.status}`}>{STATUS_LABEL[item.status]}</span>
            </header>

            <div className="atq-signals">
              <span className={`atq-signal ${hr.response === 'confirmed' ? 'is-ok' : hr.response === 'denied' || hr.response === 'unable' ? 'is-bad' : ''}`}>
                HR: {!hr.email ? 'none given' : hr.response
                  ? `${hr.response === 'confirmed' ? 'confirmed' : hr.response === 'unable' ? 'unable to confirm' : 'denied'} by ${hr.responderName}${hr.responderTitle ? ` (${hr.responderTitle})` : ''}`
                  : hr.openedAt ? 'opened link, no answer yet' : hr.sentAt ? 'emailed, not opened' : 'email not sent'}
              </span>
              <span className={`atq-signal ${item.agency?.response === 'confirmed' ? 'is-ok' : item.agency?.response === 'denied' ? 'is-bad' : ''}`}>
                Platform employer: {!item.agencyId ? 'not on platform' : item.agency?.response ? `${item.agency.response} (${item.agencyId?.name})` : `waiting (${item.agencyId?.name || 'agency'})`}
              </span>
              {possibleSelfConfirm && (
                <span className="atq-signal is-bad" style={{ background: '#fff3cd', color: '#856404', borderColor: '#ffc107' }}>
                  ⚠ Possible self-confirmation — HR responder name matches the professional's name
                </span>
              )}
            </div>

            <button type="button" className="atq-toggle" onClick={() => setOpen(isOpen ? null : item._id)} aria-expanded={isOpen}>{isOpen ? 'Hide details' : 'Review details'}</button>
            {isOpen && (
              <div className="atq-details">
                {item.note && <p><strong>Professional note:</strong> {item.note}</p>}
                {item.currentEmployerConsent?.given && (
                  <p style={{ background: '#fffbe6', padding: '6px 10px', borderRadius: 6, borderLeft: '3px solid #f0c040', fontSize: '.875rem' }}>
                    <strong>Current employer consent recorded:</strong> Professional authorized contact on {fmt(item.currentEmployerConsent.givenAt)} for {item.currentEmployerConsent.employerName}.
                  </p>
                )}
                {hr.email && (
                  <p><strong>HR contact:</strong> {hr.name ? `${hr.name}, ` : ''}{hr.email} · sent {hr.sendCount || 0}× {hr.sentAt && `(last ${fmt(hr.sentAt)})`}</p>
                )}
                {item.agency?.note && <p><strong>Employer note:</strong> {item.agency.note}</p>}
                {item.admin?.reason && <p><strong>Last admin message:</strong> {item.admin.reason}</p>}
                <details className="atq-timeline"><summary>History ({item.timeline?.length || 0})</summary>
                  <ul>{(item.timeline || []).map((t, i) => <li key={i}><span className="atq-muted">{fmt(t.at)}</span> {t.event.replace(/_/g, ' ')}{t.by ? ` · ${t.by}` : ''}{t.note ? ` · ${t.note}` : ''}</li>)}</ul>
                </details>
              </div>
            )}

            {actionable && (
              <div className="atq-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-green"
                  disabled={busy === item._id || !canApprove}
                  title={approveBlockReason || 'Approve this employment confirmation'}
                  onClick={() => act(item, 'approve')}
                >
                  Approve
                </button>
                {approveBlockReason && (
                  <span className="atq-muted" style={{ fontSize: '.8rem', alignSelf: 'center' }}>{approveBlockReason}</span>
                )}
                <button type="button" className="btn btn-sm btn-outline" disabled={busy === item._id} onClick={() => act(item, 'request-info')}>Request more info</button>
                <button type="button" className="btn btn-sm atq-danger" disabled={busy === item._id} onClick={() => act(item, 'decline')}>Decline</button>
                {hr.email && !hr.respondedAt && <button type="button" className="atq-link" disabled={busy === item._id} onClick={() => act(item, 'resend')}>Resend HR email</button>}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

/* ── Credential document reviews ── */
function CredentialQueue() {
  const [status, setStatus] = useState('pending')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await credentialReviewApi.list(status)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function act(row, approve) {
    const key = `${row.caregiverId}:${row.credentialId}`
    let reason
    if (!approve) { reason = await askReason("Can't confirm this credential", 'Why could it not be confirmed? (sent to the professional)'); if (!reason) return }
    setBusy(key)
    try {
      if (approve) await credentialReviewApi.approve(row.caregiverId, row.credentialId)
      else await credentialReviewApi.decline(row.caregiverId, row.credentialId, reason)
      toast.success(approve ? `${row.name} confirmed for ${row.caregiverName}.` : 'Marked as unable to confirm. The professional has been told why.')
      await load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {[['pending', 'Pending'], ['verified', 'Confirmed'], ['rejected', 'Unable to Confirm Employment']].map(([s, label]) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`atq-filter${status === s ? ' is-active' : ''}`} onClick={() => setStatus(s)}>
            {label} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(row => {
        const key = `${row.caregiverId}:${row.credentialId}`
        return (
          <article key={key} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{row.name} · {row.caregiverName}</h4>
                <p className="atq-card__meta">
                  {row.org}{row.issuedDate ? ` · issued ${row.issuedDate}` : ''}{row.expiryDate ? ` · expires ${row.expiryDate}` : ''} · {row.caregiverRole}
                  {' · '}<a href={`/caregiver/profile?view=agency&id=${row.caregiverId}`} target="_blank" rel="noreferrer">View profile</a>
                </p>
                {row.reviewNote && <p className="atq-card__meta"><strong>Note:</strong> {row.reviewNote}</p>}
                <QueueTools queue="credentials" itemId={key} since={row.submittedAt} active={row.state === 'pending'} />
              </div>
              <span className={`atq-pill atq-pill--${row.state === 'verified' ? 'approved' : row.state === 'rejected' ? 'declined' : 'pending'}`}>{row.state === 'rejected' ? 'Unable to Confirm Employment' : row.state === 'verified' ? 'Confirmed' : row.state}</span>
            </header>
            <div className="atq-actions">
              <button type="button" className="atq-link" onClick={() => openSigned(() => credentialReviewApi.document(row.caregiverId, row.credentialId))}>Open document{row.documentName ? ` (${row.documentName})` : ''}</button>
              {row.state !== 'verified' && <button type="button" className="btn btn-sm btn-green" disabled={busy === key} onClick={() => act(row, true)}>Confirm</button>}
              {row.state === 'pending' && <button type="button" className="btn btn-sm atq-danger" disabled={busy === key} onClick={() => act(row, false)}>Can't confirm</button>}
            </div>
          </article>
        )
      })}
    </div>
  )
}

/* ── Document access requests (consent) ── */
function AccessQueue() {
  const [status, setStatus] = useState('pending')
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setList(await documentAccessApi.adminList(status)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function cancel(r) {
    const note = await promptDialog({ title: 'Cancel this request?', label: 'Optional note', confirmText: 'Cancel request', cancelText: 'Keep it', danger: true })
    if (note === null) return
    setBusy(r._id)
    try {
      await documentAccessApi.adminCancel(r._id, note || undefined)
      toast.success('request canceled.')
      await load()
    } catch (err) { toast.error(err.message) } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {['pending', 'approved', 'denied', 'revoked', 'Canceled'].map(s => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`atq-filter${status === s ? ' is-active' : ''}`} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : list.length === 0 ? <p className="atq-empty">Nothing here.</p> : list.map(r => (
        <article key={r._id} className="atq-card">
          <header className="atq-card__head">
            <div>
              <h4 className="atq-card__title">{r.agency?.name || 'Agency'} → {r.caregiver?.fullName || 'Caregiver'}</h4>
              <p className="atq-card__meta">{r.credentialName} · requested {fmt(r.createdAt)}{r.expiresAt && r.status === 'approved' ? ` · access until ${fmtDay(r.expiresAt)}` : ''}</p>
              {r.message && <p className="atq-card__meta">“{r.message}”</p>}
              <QueueTools queue="documents" itemId={r._id} since={r.createdAt} active={r.status === 'pending'} />
            </div>
            <span className={`atq-pill atq-pill--${r.status === 'approved' ? 'approved' : r.status === 'pending' ? 'pending' : 'declined'}`}>{r.status}</span>
          </header>
          {(r.status === 'pending' || r.status === 'approved') && (
            <div className="atq-actions"><button type="button" className="btn btn-sm atq-danger" disabled={busy === r._id} onClick={() => cancel(r)}>Cancel request</button></div>
          )}
        </article>
      ))}
    </div>
  )
}

export default function AdminTrustQueues() {
  const [tab, setTab] = useState('employment')
  const TABS = [['employment', 'Employment Confirmation'], ['credentials', 'Credential Reviews'], ['access', 'Document Access']]
  return (
    <section className="atq" aria-label="Confirmation and document access">
      <h2 className="atq-title">Confirmation &amp; Document Access</h2>
      <p className="atq-sub">Admin approval is the final step: HR replies and employer confirmations are evidence only.</p>
      <div className="atq-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`atq-tab${tab === k ? ' is-active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'employment' && <EmploymentQueue />}
      {tab === 'credentials' && <CredentialQueue />}
      {tab === 'access' && <AccessQueue />}
    </section>
  )
}
