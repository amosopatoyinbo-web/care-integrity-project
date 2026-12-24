import SecureDocUpload from '../onboarding/SecureDocUpload'
import { accountReviewApi } from '../../lib/api'
import { DOC_INFO, CONSENT_TEXT, registrationKinds } from './verificationDocs'
import './AccountReview.css'

/* Registration step block: collects verification documents before the account exists.
   value: { [kind]: { key, token, filename } }. Files are attached after sign-up (attachRegistrationDocs). */
export default function RegistrationVerification({ type, licensed, value = {}, onChange, consent, onConsent, onUploadBusy, npi, onNpi }) {
  const kinds = registrationKinds(type, { licensed })
  const set = (kind, doc) => onChange({ ...value, [kind]: doc || undefined })
  return (
    <div className="acr-reg">
      <div className="acr-reg__head">
        <h3 className="acr-reg__title">Identity verification</h3>
        <p className="acr-reg__sub">
          {type === 'agency'
            ? 'To keep professionals safe, every agency is verified before using the platform. Upload your business registration document and a state licence or IRS EIN letter.'
            : 'You can save a private profile without uploading ID. If you choose to share your profile with approved employers, we will ask for a government-issued photo ID to confirm your identity.'}
          {' '}You can also complete this later from your dashboard.
        </p>
      </div>
      <label className="acr-consent">
        <input type="checkbox" checked={!!consent} onChange={e => onConsent(e.target.checked)} />
        <span>{CONSENT_TEXT}</span>
      </label>
      {kinds.map(kind => (
        <div key={kind} className="acr-slot">
          <span className="acr-slot__label">
            {DOC_INFO[kind].label}
            {type === 'agency' && (kind === 'state_license' || kind === 'ein_letter')
              ? <span className="acr-slot__either"> (licence or EIN letter)</span>
              : <span className="acr-req" aria-hidden="true"> *</span>}
          </span>
          <span className="acr-slot__hint">{DOC_INFO[kind].hint}</span>
          {consent
            ? <SecureDocUpload value={value[kind] || null} onChange={v => set(kind, v)} onBusyChange={b => onUploadBusy?.(kind, b)} label={`Upload ${DOC_INFO[kind].label.toLowerCase()}`} deferred />
            : <span className="acr-slot__hint">Tick the consent box above to upload.</span>}
        </div>
      ))}
      {type === 'agency' && onNpi && (
        <label className="acr-slot">
          <span className="acr-slot__label">NPI number <span className="acr-slot__either">(optional)</span></span>
          <span className="acr-slot__hint">10-digit National Provider Identifier, if your agency has one.</span>
          <input className="acr-input" inputMode="numeric" maxLength={10} value={npi || ''} onChange={e => onNpi(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 1234567890" />
        </label>
      )}
    </div>
  )
}

/* After sign-up: claims each uploaded file for the new account, then submits if complete.
   Returns { attached, failed: [labels], submitted }. Never throws. */
export async function attachRegistrationDocs(docs = {}, { npi } = {}) {
  const failed = []
  let attached = 0
  for (const [kind, doc] of Object.entries(docs)) {
    if (!doc?.key) continue
    try { await accountReviewApi.addDocument(kind, doc); attached++ } catch { failed.push(DOC_INFO[kind]?.label || kind) }
  }
  let submitted = false
  try {
    const s = await accountReviewApi.me()
    if (s.complete && (s.state === 'pending' || s.state === 'changes_requested')) {
      await accountReviewApi.submit(npi || undefined)
      submitted = true
    }
  } catch { /* incomplete: the dashboard panel shows what is missing */ }
  return { attached, failed, submitted }
}
