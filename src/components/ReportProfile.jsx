import { useEffect, useState } from 'react'
import { FiFlag, FiX } from 'react-icons/fi'
import { reportsApi } from '../lib/api'
import { toast } from './feedback/feedback'
import './ReportProfile.css'

/* "Report this profile" (Phase 4a). Employers report a professional from the profile page; professionals report
   an employer from an interview request (requestId). The reported person is never told who reported them. */
export default function ReportProfile({ targetType, targetId, requestId, name, className = '', label = 'Report this profile' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={`rp-trigger ${className}`} onClick={() => setOpen(true)} data-ui="report.profile"><FiFlag aria-hidden="true" /> {label}</button>
      {open && <ReportDialog targetType={targetType} targetId={targetId} requestId={requestId} name={name} onClose={() => setOpen(false)} />}
    </>
  )
}

function ReportDialog({ targetType, targetId, requestId, name, onClose }) {
  const [reasons, setReasons] = useState([])
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { reportsApi.reasons().then(r => setReasons(r.reasons)).catch(() => {}) }, [])
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  const needDetails = reason === 'other'
  async function send() {
    setBusy(true); setErr('')
    try {
      await reportsApi.send({ targetType, targetId: String(targetId), ...(requestId ? { requestId: String(requestId) } : {}), reason, details: details.trim() })
      toast.success('Thank you. Our team will look into it. The person you reported is not told who sent the report.')
      onClose()
    } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  return (
    <div className="rp-backdrop" role="presentation" onClick={onClose}>
      <div className="rp-dialog" role="dialog" aria-modal="true" aria-labelledby="rp-title" onClick={e => e.stopPropagation()}>
        <div className="rp-head">
          <h2 id="rp-title">Report {name || (targetType === 'agency' ? 'this employer' : 'this profile')}</h2>
          <button type="button" className="rp-x" aria-label="Close" onClick={onClose}><FiX aria-hidden="true" /></button>
        </div>
        <p className="rp-intro">Tell our team what is wrong. Reports are confidential: the person you report is not told who sent it.</p>
        <fieldset className="rp-reasons">
          <legend>What is the problem?</legend>
          {reasons.map(r => (
            <label key={r.key} className={`rp-reason${reason === r.key ? ' is-on' : ''}`}>
              <input type="radio" name="rp-reason" value={r.key} checked={reason === r.key} onChange={() => setReason(r.key)} /> {r.label}
            </label>
          ))}
        </fieldset>
        <label className="rp-field">
          <span>Details {needDetails ? '(required)' : '(optional)'}</span>
          <textarea value={details} maxLength={2000} rows={4} onChange={e => setDetails(e.target.value)} placeholder="What happened? Include dates or messages if you can." />
        </label>
        {err && <p className="rp-error" role="alert">{err}</p>}
        <div className="rp-actions">
          <button type="button" className="btn btn-blue-outline" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-blue" disabled={busy || !reason || (needDetails && details.trim().length < 10)} onClick={send}>{busy ? 'Sending…' : 'Send report'}</button>
        </div>
      </div>
    </div>
  )
}
