import { useCallback, useEffect, useState } from 'react'
import { employmentVerificationApi, credentialReviewApi, documentAccessApi } from '../../lib/api'
import './AdminTrustQueues.css'

const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const fmtDay = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')

/* Opens a short-lived document link in a new tab (tab opened first so pop-up blockers allow it). */
async function openSigned(getUrl) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await getUrl()
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) { tab?.close(); alert(err.message || 'Could not open the document.') }
}

/* Asks for a required reason, then runs the action. */
function askReason(label) {
  const r = window.prompt(label)
  return r === null ? null : r.trim()
}

const STATUS_LABEL = { pending: 'Pending review', needs_info: 'Waiting on caregiver', approved: 'Approved', declined: 'Declined', cancelled: 'Cancelled' }

/* ── Employment verification queue ── */
function EmploymentQueue() {
  const [status, setStatus] = useState('pending')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await employmentVerificationApi.adminList(status)) } catch (err) { alert(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function act(item, kind) {
    let reason
    if (kind === 'decline') { reason = askReason('Reason for declining (sent to the caregiver):'); if (!reason) return }
    if (kind === 'request-info') { reason = askReason('What information is needed? (sent to the caregiver)'); if (!reason) return }
    if (kind === 'approve' && !window.confirm(`Approve ${item.caregiverId?.fullName}'s position as ${item.role} at ${item.orgName}? It will show a Verified badge.`)) return
    setBusy(item._id)
    try {
      if (kind === 'approve') await employmentVerificationApi.approve(item._id)
      if (kind === 'decline') await employmentVerificationApi.decline(item._id, reason)
      if (kind === 'request-info') await employmentVerificationApi.requestInfo(item._id, reason)
      if (kind === 'resend') await employmentVerificationApi.resendHr(item._id)
      await load()
    } catch (err) { alert(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {['pending', 'needs_info', 'approved', 'declined', 'cancelled'].map(s => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`atq-filter${status === s ? ' is-active' : ''}`} onClick={() => setStatus(s)}>
            {STATUS_LABEL[s]} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(item => {
        const hr = item.hr || {}
        const isOpen = open === item._id
        const actionable = item.status === 'pending' || item.status === 'needs_info'
        return (
          <article key={item._id} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{item.caregiverId?.fullName || 'Caregiver'} · {item.role} at {item.orgName}</h4>
                <p className="atq-card__meta">
                  {item.startDate || '?'} – {item.endDate || 'present'} · submitted {fmtDay(item.createdAt)}
                  {item.caregiverId?._id && <> · <a href={`/caregiver/profile?view=agency&id=${item.caregiverId._id}`} target="_blank" rel="noreferrer">View profile</a></>}
                </p>
              </div>
              <span className={`atq-pill atq-pill--${item.status}`}>{STATUS_LABEL[item.status]}</span>
            </header>

            <div className="atq-signals">
              <span className={`atq-signal ${item.evidence?.length ? 'is-ok' : ''}`}>Evidence: {item.evidence?.length || 0} file(s)</span>
              <span className={`atq-signal ${hr.response === 'confirmed' ? 'is-ok' : hr.response === 'denied' ? 'is-bad' : ''}`}>
                HR: {!hr.email ? 'none given' : hr.response ? `${hr.response} by ${hr.responderName}${hr.responderTitle ? ` (${hr.responderTitle})` : ''}` : hr.openedAt ? 'opened link, no answer yet' : hr.sentAt ? 'emailed, not opened' : 'email not sent'}
              </span>
              <span className={`atq-signal ${item.agency?.response === 'confirmed' ? 'is-ok' : item.agency?.response === 'denied' ? 'is-bad' : ''}`}>
                Platform employer: {!item.agencyId ? 'not on platform' : item.agency?.response ? `${item.agency.response} (${item.agencyId?.name})` : `waiting (${item.agencyId?.name || 'agency'})`}
              </span>
            </div>

            <button type="button" className="atq-toggle" onClick={() => setOpen(isOpen ? null : item._id)} aria-expanded={isOpen}>{isOpen ? 'Hide details' : 'Review details'}</button>
            {isOpen && (
              <div className="atq-details">
                {item.note && <p><strong>Caregiver note:</strong> {item.note}</p>}
                <p><strong>Evidence:</strong></p>
                <ul className="atq-files">
                  {(item.evidence || []).map(ev => (
                    <li key={ev._id}><button type="button" className="atq-link" onClick={() => openSigned(() => employmentVerificationApi.adminEvidence(item._id, ev._id))}>{ev.name}</button> <span className="atq-muted">{fmtDay(ev.uploadedAt)}</span></li>
                  ))}
                  {!item.evidence?.length && <li className="atq-muted">No files (opened by an employer response).</li>}
                </ul>
                {hr.email && (
                  <p><strong>HR contact:</strong> {hr.name ? `${hr.name}, ` : ''}{hr.email} · sent {hr.sendCount || 0}× {hr.sentAt && `(last ${fmt(hr.sentAt)})`}{hr.comment && <><br /><strong>HR comment:</strong> {hr.comment}</>}</p>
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
                <button type="button" className="btn btn-sm btn-green" disabled={busy === item._id} onClick={() => act(item, 'approve')}>Approve</button>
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
    try { setData(await credentialReviewApi.list(status)) } catch (err) { alert(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function act(row, approve) {
    const key = `${row.caregiverId}:${row.credentialId}`
    let reason
    if (!approve) { reason = askReason('Why could it not be verified? (sent to the caregiver)'); if (!reason) return }
    setBusy(key)
    try {
      if (approve) await credentialReviewApi.approve(row.caregiverId, row.credentialId)
      else await credentialReviewApi.decline(row.caregiverId, row.credentialId, reason)
      await load()
    } catch (err) { alert(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {[['pending', 'Pending'], ['verified', 'Verified'], ['rejected', 'Not verified']].map(([s, label]) => (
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
              </div>
              <span className={`atq-pill atq-pill--${row.state === 'verified' ? 'approved' : row.state === 'rejected' ? 'declined' : 'pending'}`}>{row.state === 'rejected' ? 'Not verified' : row.state}</span>
            </header>
            <div className="atq-actions">
              <button type="button" className="atq-link" onClick={() => openSigned(() => credentialReviewApi.document(row.caregiverId, row.credentialId))}>Open document{row.documentName ? ` (${row.documentName})` : ''}</button>
              {row.state !== 'verified' && <button type="button" className="btn btn-sm btn-green" disabled={busy === key} onClick={() => act(row, true)}>Verify</button>}
              {row.state === 'pending' && <button type="button" className="btn btn-sm atq-danger" disabled={busy === key} onClick={() => act(row, false)}>Can't verify</button>}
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
    try { setList(await documentAccessApi.adminList(status)) } catch (err) { alert(err.message) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { load() }, [load])

  async function cancel(r) {
    const note = window.prompt('Cancel this request? Optional note:', '')
    if (note === null) return
    setBusy(r._id)
    try { await documentAccessApi.adminCancel(r._id, note.trim() || undefined); await load() } catch (err) { alert(err.message) } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {['pending', 'approved', 'denied', 'revoked', 'cancelled'].map(s => (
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
  const TABS = [['employment', 'Employment Verification'], ['credentials', 'Credential Reviews'], ['access', 'Document Access']]
  return (
    <section className="atq" aria-label="Verification and document access">
      <h2 className="atq-title">Verification &amp; Document Access</h2>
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
