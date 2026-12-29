import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiShield, FiCheckCircle, FiAlertTriangle, FiClock, FiFileText } from 'react-icons/fi'
import SecureDocUpload from '../onboarding/SecureDocUpload'
import { accountReviewApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import { DOC_INFO, CONSENT_TEXT, STATE_TEXT } from './verificationDocs'
import './AccountReview.css'

async function openFile(id) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await accountReviewApi.file(id)
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) { tab?.close(); toast.error(err.message || 'Could not open the file.') }
}

/* Dashboard banner + checklist for accounts waiting for approval.
   Renders nothing for approved (and pre-existing) accounts. onStatus(summary) lets the page react. */
export default function AccountStatusPanel({ type, onStatus }) {
  const [s, setS] = useState(null)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState({})
  const [npi, setNpi] = useState('')

  const apply = useCallback(next => { setS(next); onStatus?.(next); if (next?.npiNumber) setNpi(next.npiNumber) }, [onStatus])
  const load = useCallback(async () => {
    try { apply(await accountReviewApi.me()) } catch { /* not critical for the dashboard */ }
  }, [apply])
  useEffect(() => { load() }, [load])

  if (!s || s.approved) return null

  const editable = ['pending', 'changes_requested', 'submitted'].includes(s.state)
  const docsByKind = Object.fromEntries(s.documents.map(d => [d.kind, d]))
  const kinds = [...s.rules.required, ...s.rules.oneOf.flat(), ...s.rules.optional]
  const anyUploading = Object.values(uploading).some(Boolean)

  async function onUpload(kind, doc) {
    if (!doc) return
    try {
      const res = await accountReviewApi.addDocument(kind, doc)
      apply(res.summary)
      toast.success(`${DOC_INFO[kind]?.label || 'Document'} uploaded.`)
    } catch (err) { toast.error(err.message || 'Could not save the document.') }
  }

  async function submit() {
    setBusy(true)
    try {
      apply(await accountReviewApi.submit(type === 'agency' ? npi : undefined))
      toast.success('Submitted. Our team will review your account and email you.')
    } catch (err) {
      load()
      toast.error(err.message || 'Could not submit.')
    } finally { setBusy(false) }
  }

  const Icon = s.state === 'submitted' ? FiClock : s.state === 'rejected' || s.state === 'changes_requested' ? FiAlertTriangle : FiShield
  return (
    <section className={`acr-panel acr-panel--${s.state}`} aria-label="Account verification">
      <div className="acr-panel__head">
        <Icon className="acr-panel__icon" aria-hidden="true" />
        <div>
          <h2 className="acr-panel__title">
            {s.state === 'submitted'
              ? (type === 'agency' ? 'Account review in progress' : 'Your identity is under review')
              : s.state === 'rejected'
              ? (type === 'agency' ? 'Account was not approved' : 'Identity confirmation was not approved')
              : s.state === 'changes_requested'
              ? 'Supporting documents needed'
              : (type === 'agency' ? 'Account Pending Review' : 'Make Your Profile Visible to Employers')}
          </h2>
          <p className="acr-panel__text">
            {s.state === 'submitted'
              ? (type === 'agency'
                  ? 'Our team is reviewing your account. We will confirm your business registration through the state Secretary of State registry and notify you by email once your account is approved. You can complete your profile in the meantime.'
                  : STATE_TEXT.submitted)
              : s.state === 'rejected'
              ? (type === 'agency' ? 'Our team was unable to approve your account. Please contact support if you believe this is a mistake.' : STATE_TEXT.rejected)
              : s.state === 'changes_requested'
              ? (type === 'agency'
                  ? 'Our team was unable to confirm your business registration through the state registry. Please upload the requested documents so we can complete your account review.'
                  : STATE_TEXT.changes_requested)
              : type === 'agency'
              ? 'Your account is pending review. Our team will verify your business information and notify you once approved.'
              : 'Your profile is currently private. You can complete, edit and save your profile at any time. When you\'re ready to connect with employers, submit your government-issued photo ID for identity confirmation. Once your identity is confirmed and you have chosen to share your profile, it will become visible to approved employers with active network access.'}
          </p>
          {s.note && <blockquote className="acr-note">{s.note}</blockquote>}
        </div>
      </div>

      {editable && (
        <>
          {/* Agencies upload docs voluntarily or when requested — no consent gate, no submit button */}
          {type === 'agency' ? (
            <ul className="acr-list">
              {kinds.map(kind => {
                const d = docsByKind[kind]
                return (
                  <li key={kind} className={`acr-item${d ? ' is-done' : ''}`}>
                    <div className="acr-item__text">
                      <span className="acr-item__label">
                        {d ? <FiCheckCircle className="acr-ok" aria-hidden="true" /> : <FiFileText aria-hidden="true" />} {DOC_INFO[kind]?.label}
                        <span className="acr-slot__either"> (optional)</span>
                      </span>
                      <span className="acr-slot__hint">{DOC_INFO[kind]?.hint}</span>
                      {d && <button type="button" className="acr-link" onClick={() => openFile(d._id)}>View {d.name}</button>}
                    </div>
                    <SecureDocUpload value={null} onChange={v => onUpload(kind, v)} onBusyChange={b => setUploading(u => ({ ...u, [kind]: b }))} label={d ? 'Replace file' : 'Upload'} />
                  </li>
                )
              })}
            </ul>
          ) : (
          <>
          <label className="acr-consent">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>{CONSENT_TEXT}</span>
          </label>
          <ul className="acr-list">
            {kinds.map(kind => {
              const d = docsByKind[kind]
              const either = s.rules.oneOf.some(g => g.includes(kind))
              const optional = s.rules.optional.includes(kind)
              return (
                <li key={kind} className={`acr-item${d ? ' is-done' : ''}`}>
                  <div className="acr-item__text">
                    <span className="acr-item__label">
                      {d ? <FiCheckCircle className="acr-ok" aria-hidden="true" /> : <FiFileText aria-hidden="true" />} {DOC_INFO[kind]?.label}
                      {either && <span className="acr-slot__either"> (licence or EIN letter)</span>}
                      {optional && <span className="acr-slot__either"> (optional)</span>}
                    </span>
                    <span className="acr-slot__hint">{DOC_INFO[kind]?.hint}</span>
                    {d && <button type="button" className="acr-link" onClick={() => openFile(d._id)}>View {d.name}</button>}
                  </div>
                  {consent
                    ? <SecureDocUpload value={null} onChange={v => onUpload(kind, v)} onBusyChange={b => setUploading(u => ({ ...u, [kind]: b }))} label={d ? 'Replace file' : 'Upload'} />
                    : !d && <span className="acr-slot__hint">Tick the consent box above to upload.</span>}
                </li>
              )
            })}
          </ul>
          {s.missingFields.includes('licenseNumber') && (
            <p className="acr-warn">Add your licence / registry number to your profile. <Link to="/caregiver/profile/edit">Edit profile</Link></p>
          )}
          {type === 'agency' && (
            <label className="acr-slot acr-npi">
              <span className="acr-slot__label">NPI number <span className="acr-slot__either">(optional)</span></span>
              <input className="acr-input" inputMode="numeric" maxLength={10} value={npi} onChange={e => setNpi(e.target.value.replace(/\D/g, ''))} placeholder="10 digits" disabled={s.state === 'submitted'} />
            </label>
          )}
          {s.state !== 'submitted' && (
            <div className="acr-actions">
              <button type="button" className="btn btn-green" disabled={busy || anyUploading || !s.complete} onClick={submit}>
                {busy ? 'Submitting…' : type === 'caregiver' ? 'Make My Profile Visible' : 'Submit for review'}
              </button>
              {!s.complete && <span className="acr-slot__hint">Still needed: {[...s.missing.map(m => m.label), ...(s.missingFields.includes('licenseNumber') ? ['licence number'] : [])].join(', ')}.</span>}
            </div>
          )}
          </>
          )}
        </>
      )}
    </section>
  )
}
