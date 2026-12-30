import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react'
import { Link } from 'react-router-dom'
import { billingApi } from '../../lib/api'
import './Membership.css'

/* Checkout consent checkbox (Terms of Service + Refund Policy + recurring charge authorisation).
   The wording and document versions come from GET /billing/consent, so what the agency sees is exactly
   what is recorded. Usage at checkout:

     const consentRef = useRef(null)
     <CheckoutConsent ref={consentRef} onChange={setAgreed} />
     ...on pay: const consentId = await consentRef.current.record()   // throws if not ticked / outdated

   `record()` posts the consent; when the documents changed meanwhile (409 CONSENT_OUTDATED) it reloads
   the wording, unticks the box and throws, so the agency reviews and agrees again. */
const LINKS = { terms: '/terms', refund: '/refund-policy' }

const CheckoutConsent = forwardRef(function CheckoutConsent({ onChange, disabled, planId }, ref) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  const [checked, setChecked] = useState(false)

  const load = useCallback(() => {
    setError('')
    return billingApi.consent(planId).then(setInfo).catch(e => setError(e.message || 'Could not load the terms.'))
  }, [planId])
  // A different package has its own wording, so the box is unticked whenever the package changes.
  useEffect(() => { setChecked(false); onChange?.(false); load() }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const tick = v => { setChecked(v); onChange?.(v) }
  const missing = !info || info.documents.some(d => d.missing)

  useImperativeHandle(ref, () => ({
    get checked() { return checked && !missing },
    async record() {
      if (missing) throw new Error('Our terms are being updated. Please try again shortly.')
      if (!checked) throw new Error('Please check the box to agree to the terms.')
      try {
        const r = await billingApi.giveConsent(info.documents.map(d => ({ slug: d.slug, version: d.version })), planId)
        return r.consentId
      } catch (e) {
        if (e.status === 409) { tick(false); await load() }
        throw e
      }
    },
  }), [checked, missing, info, load])

  if (error) return <p className="mb-consent mb-consent--error" role="alert">{error} <button type="button" className="mb-linkbtn" onClick={load}>Try again</button></p>
  if (!info) return <p className="mb-consent mb-muted">Loading terms…</p>

  return (
    <div className="mb-consent">
      <label className="mb-consent__label">
        <input type="checkbox" checked={checked} disabled={disabled || missing} onChange={e => tick(e.target.checked)} />
        <span>{info.text}</span>
      </label>
      <p className="mb-consent__docs">
        Read the{' '}
        {info.documents.map((d, i) => (
          <span key={d.slug}>
            {i > 0 && (i === info.documents.length - 1 ? ' and ' : ', ')}
            <Link to={d.path || LINKS[d.slug]} target="_blank" rel="noopener noreferrer">{d.title || d.slug}</Link>
            {d.version ? ` (version ${d.version})` : ''}
          </span>
        ))}
        .
      </p>
    </div>
  )
})

export default CheckoutConsent
