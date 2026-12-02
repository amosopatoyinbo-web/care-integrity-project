import { useState, useEffect, useRef } from 'react'
import { requestApi, agencyApi } from '../../lib/api'
import { listOptions } from '../../constants/choiceLists'
import './InterviewRequestModal.css'

/* Phase 5c: from Admin → Categories & Choice Lists (built-in list until edited) */
const REASONS = () => listOptions('other', 'interviewReasons')

export default function InterviewRequestModal({ caregiverName, caregiverId, onClose }) {
  const [form, setForm]     = useState({ org: '', contact: '', reason: '', message: '' })
  const [sent, setSent]     = useState(false)
  const [loading, setLoad]  = useState(false)
  const [error, setError]   = useState('')
  const firstRef = useRef()

  useEffect(() => {
    firstRef.current?.focus()
    document.body.style.overflow = 'hidden'

    // Pre-fill org name only if the viewer is an agency
    agencyApi.getMe().then(p => {
      if (p?.name) setForm(prev => ({ ...prev, org: p.name }))
    }).catch(() => {}) // silently ignore — caregiver/public viewers won't have an agency profile

    return () => { document.body.style.overflow = '' }
  }, [])

  function set(k, v) { setForm(p => ({ ...p, [k]: v })) }

  const canSend = form.org && form.contact && form.reason && form.message.length >= 10

  async function handleSend(e) {
    e.preventDefault()
    if (!caregiverId) { setError('Professional ID is missing.'); return }
    setLoad(true)
    setError('')
    try {
      await requestApi.send({
        caregiverId,
        contactPerson: form.contact,
        reason:        form.reason,
        message:       form.message,
      })
      setSent(true)
    } catch (err) {
      // Display detailed validation errors if available
      if (err.errors && Array.isArray(err.errors)) {
        const errorMessages = err.errors.map(e => `${e.field}: ${e.message}`).join(', ')
        setError(errorMessages)
      } else {
        setError(err.message || 'Could not send request. Please try again.')
      }
    } finally {
      setLoad(false)
    }
  }

  return (
    <div
      className="irm-overlay"
      role="dialog" aria-modal="true" aria-labelledby="irm-title"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="irm-modal">
        <button className="irm-close" onClick={onClose} aria-label="Close">✕</button>

        {sent ? (
          <div className="irm-success">
            <div className="irm-success__icon" aria-hidden="true">✓</div>
            <h2 className="irm-success__heading">Request Sent</h2>
            <p className="irm-success__body">
              Your interview request has been sent to <strong>{caregiverName}</strong>.
              They will review it and respond at their discretion.
            </p>
            <button className="btn btn-blue" onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <div className="irm-header">
              <h2 className="irm-title" id="irm-title">Request an Interview</h2>
              <p className="irm-sub">Connect with <strong>{caregiverName}</strong>. Your message will be shared with this professional.</p>
            </div>

            <form onSubmit={handleSend} className="irm-form" noValidate>
              <div className="irm-field">
                <label className="irm-label" htmlFor="irm-org">Organization <span aria-hidden="true">*</span></label>
                <input ref={firstRef} id="irm-org" className="irm-input" type="text" placeholder="Your organization name" value={form.org} onChange={e => set('org', e.target.value)} required />
              </div>
              <div className="irm-field">
                <label className="irm-label" htmlFor="irm-contact">Contact Person <span aria-hidden="true">*</span></label>
                <input id="irm-contact" className="irm-input" type="text" placeholder="Your name" value={form.contact} onChange={e => set('contact', e.target.value)} required />
              </div>
              <div className="irm-field">
                <label className="irm-label" htmlFor="irm-reason">Reason for Contact <span aria-hidden="true">*</span></label>
                <select id="irm-reason" className="irm-select" value={form.reason} onChange={e => set('reason', e.target.value)} required>
                  <option value="">Select a reason…</option>
                  {REASONS().map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="irm-field">
                <label className="irm-label" htmlFor="irm-message">
                  Message <span aria-hidden="true">*</span>
                  <span className="irm-char-count" aria-live="polite">
                    {form.message.length}/10 characters minimum
                  </span>
                </label>
                <textarea 
                  id="irm-message" 
                  className="irm-textarea" 
                  rows={4} 
                  placeholder="Introduce yourself and describe the opportunity… (minimum 10 characters)" 
                  value={form.message} 
                  onChange={e => set('message', e.target.value)} 
                  required 
                  minLength={10}
                  aria-describedby="irm-message-hint"
                />
                {form.message.length > 0 && form.message.length < 10 && (
                  <p id="irm-message-hint" className="irm-field-hint">
                    Message must be at least 10 characters long
                  </p>
                )}
              </div>

              {error && <p className="irm-error" role="alert">{error}</p>}

              <div className="irm-privacy">
                <span aria-hidden="true">🔒</span>
                <span>The professional's personal contact information remains private. They decide whether to accept or decline.</span>
              </div>
              <div className="irm-actions">
                <button type="button" className="btn btn-blue-outline" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn btn-green" disabled={!canSend || loading}>
                  {loading ? 'Sending…' : 'Send Request'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
