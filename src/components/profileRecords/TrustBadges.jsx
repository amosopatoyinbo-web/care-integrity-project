import { useState } from 'react'
import { FiCheckCircle, FiAlertCircle, FiClock, FiFileText } from 'react-icons/fi'
import { documentAccessApi } from '../../lib/api'
import './TrustBadges.css'

/* Verified / Self-reported badge. `status` is the stored record status:
   'verified' -> Verified; everything else -> Self-reported (with "in review" when pending).
   `kind` picks the verified label: employment records show "Employment confirmed",
   credentials show "Verified". */
export function TrustBadge({ status, kind = 'employment', compact = false }) {
  if (status === 'verified') {
    if (kind === 'credential') {
      return <span className="tb tb--verified" title="Credential verified"><FiCheckCircle aria-hidden="true" /> Verified</span>
    }
    return <span className="tb tb--verified" title="Employment dates and role confirmed"><FiCheckCircle aria-hidden="true" /> Employment confirmed</span>
  }
  if (status === 'employer_confirmed') {
    return <span className="tb tb--verified" title="Job title and dates confirmed by registered employer"><FiCheckCircle aria-hidden="true" /> Employer Confirmed</span>
  }
  return (
    <span className="tb tb--unverified" title={status === 'pending_verification' ? 'Confirmation in progress' : 'Added by the professional; not yet confirmed by a former employer'}>
      {status === 'pending_verification' ? <FiClock aria-hidden="true" /> : <FiAlertCircle aria-hidden="true" />}
      {status === 'pending_verification' && !compact ? 'Self-reported · in review' : 'Self-reported'}
    </span>
  )
}

/* Short status line under a position, from its latest verification request. */
export function EmploymentRequestStatus({ request, onAddInfo, onCancel }) {
  if (!request || request.status === 'cancelled' || request.status === 'approved') return null
  if (request.status === 'pending') {
    const bits = ['Submitted for review']
    if (request.hr?.email) bits.push(request.hr.responded ? 'HR responded' : `HR contact emailed (${request.hr.email})`)
    if (request.agencyId) bits.push('employer asked to confirm')
    return (
      <div className="tb-status tb-status--pending">
        <span>{bits.join(' · ')}</span>
        {onCancel && <button type="button" className="tb-link" onClick={onCancel}>Cancel request</button>}
      </div>
    )
  }
  if (request.status === 'needs_info') {
    return (
      <div className="tb-status tb-status--info" role="alert">
        <span><strong>More information needed:</strong> {request.adminMessage}</span>
        {onAddInfo && <button type="button" className="btn btn-sm btn-green" onClick={onAddInfo}>Add information</button>}
      </div>
    )
  }
  if (request.status === 'declined') {
    return (
      <div className="tb-status tb-status--declined">
        <span><strong>Not verified.</strong> {request.adminMessage}</span>
      </div>
    )
  }
  return null
}

/* Caregiver's list of agency requests to view their documents. */
export function DocumentRequestsPanel({ requests, onDecide, busyId }) {
  const pending = requests.filter(r => r.status === 'pending')
  const active = requests.filter(r => r.status === 'approved')
  if (!pending.length && !active.length) return null
  const fmt = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <div className="tb-requests">
      <h3 className="tb-requests__title">Document view requests</h3>
      <p className="tb-requests__sub">Agencies only see your documents if you approve. Approved access lasts 30 days and you can revoke it at any time.</p>
      {pending.map(r => (
        <div key={r._id} className="tb-req">
          <div className="tb-req__body">
            <strong>{r.agency?.name || 'An agency'}</strong> wants to view <strong>{r.credentialName}</strong>
            {r.message && <span className="tb-req__msg">“{r.message}”</span>}
          </div>
          <div className="tb-req__actions">
            <button type="button" className="btn btn-sm btn-green" disabled={busyId === r._id} onClick={() => onDecide(r, 'approve')}>Approve</button>
            <button type="button" className="btn btn-sm btn-outline" disabled={busyId === r._id} onClick={() => onDecide(r, 'deny')}>Deny</button>
          </div>
        </div>
      ))}
      {active.map(r => (
        <div key={r._id} className="tb-req tb-req--active">
          <div className="tb-req__body">
            <strong>{r.agency?.name || 'An agency'}</strong> can view <strong>{r.credentialName}</strong>
            <span className="tb-req__msg">Access until {fmt(r.expiresAt)}</span>
          </div>
          <div className="tb-req__actions">
            <button type="button" className="btn btn-sm btn-outline" disabled={busyId === r._id} onClick={() => onDecide(r, 'revoke')}>Revoke access</button>
          </div>
        </div>
      ))}
    </div>
  )
}

/* Agency view of a caregiver's credential: request consent, wait, then view (short-lived link). */
export function DocumentAccessControl({ caregiverId, credential, request, onChange }) {
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const status = request?.status
  const run = async fn => { setBusy(true); setError(''); try { await fn(); await onChange?.() } catch (e) { setError(e.message || 'Something went wrong.') } finally { setBusy(false) } }

  async function view() {
    const tab = window.open('', '_blank')
    try {
      const { url } = await documentAccessApi.view(request._id)
      if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
    } catch (e) { tab?.close(); setError(e.message || 'Could not open the document.'); onChange?.() }
  }

  return (
    <div className="tb-access">
      <span className="tb-access__label"><FiFileText aria-hidden="true" /> Document on file</span>
      {status === 'approved' && (
        <>
          <button type="button" className="btn btn-sm btn-green" onClick={view} disabled={busy}>View document</button>
          <span className="tb-access__hint">Shared with you until {new Date(request.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
        </>
      )}
      {status === 'pending' && (
        <>
          <span className="tb-access__hint">Requested. Waiting for the professional to respond.</span>
          <button type="button" className="tb-link" disabled={busy} onClick={() => run(() => documentAccessApi.withdraw(request._id))}>Withdraw</button>
        </>
      )}
      {status !== 'approved' && status !== 'pending' && !asking && (
        <>
          <button type="button" className="btn btn-sm btn-blue-outline" onClick={() => setAsking(true)}>Request to view</button>
          {status && <span className="tb-access__hint">{{ denied: 'Your last request was declined.', revoked: 'Access was withdrawn.', expired: 'Your access has expired.', cancelled: 'Your last request was cancelled.' }[status]}</span>}
        </>
      )}
      {asking && (
        <div className="tb-access__form">
          <textarea className="tb-access__msg" rows={2} maxLength={500} value={message} onChange={e => setMessage(e.target.value)} placeholder="Optional: why you need to see it (e.g. pre-hire credential check)" />
          <div className="tb-req__actions">
            <button type="button" className="btn btn-sm btn-green" disabled={busy} onClick={() => run(async () => { await documentAccessApi.request(caregiverId, credential._id, message.trim() || undefined); setAsking(false); setMessage('') })}>
              {busy ? 'Sending…' : 'Send request'}
            </button>
            <button type="button" className="btn btn-sm btn-outline" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
          </div>
          <span className="tb-access__hint">The professional decides. Our team is notified of every request.</span>
        </div>
      )}
      {error && <span className="tb-access__error" role="alert">{error}</span>}
    </div>
  )
}