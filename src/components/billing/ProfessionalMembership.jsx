import { useCallback, useEffect, useState } from 'react'
import { FiCheckCircle, FiStar, FiAward, FiBookOpen, FiInfo } from 'react-icons/fi'
import { billingApi } from '../../lib/api'
import StandardMembership from './StandardMembership'
import BillingDetailsForm from './BillingDetailsForm'
import './Membership.css'

/* Healthcare professional: Membership tab (Phase 3b). Reuses the employer package, checkout, card and invoice
   components; the API serves the professional's own packages, membership and invoices. */
const SUB = ['active', 'grace', 'canceled_until_period_end']
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '')

export function proFeatureLines(features, badge) {
  if (!features) return []
  return [
    features.featured && { key: 'featured', icon: FiStar, text: 'Featured placement: you are listed first in employer search ("Best match")' },
    features.badge && badge && { key: 'badge', icon: FiAward, text: `"${badge}" badge on your profile and search card` },
    features.premiumTraining && { key: 'premiumTraining', icon: FiBookOpen, text: 'Premium training lessons unlocked' },
  ].filter(Boolean)
}

export default function ProfessionalMembership({ onStatus }) {
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => billingApi.me().then(r => { setS(r); onStatus?.(r) }).catch(e => setError(e.message || 'Could not load your membership.')), [onStatus])
  useEffect(() => { load() }, [load])
  const onChange = useCallback(r => { if (r && r.access) { setS(r); onStatus?.(r) } else load() }, [load, onStatus])

  if (error) return <p className="mb-warn" role="alert">{error}</p>
  if (!s) return <p className="mb-muted">Loading your membership…</p>
  const a = s.access || {}
  const subscribed = SUB.includes(a.state)
  const lines = proFeatureLines(s.features, s.badge)
  return (
    <div className="mb-panel">
      <h2 className="mb-title">Membership</h2>
      <div className={`mb-status mb-status--${a.active ? 'on' : 'off'}`}>
        {a.active ? <FiCheckCircle aria-hidden="true" /> : <FiInfo aria-hidden="true" />}
        <div>
          {subscribed
            ? <><strong>{s.plan?.name}{a.state === 'canceled_until_period_end' ? ' (cancelled)' : ''}</strong>
              <span>{a.state === 'grace' ? `Your last payment didn't go through. Your package continues until ${fmt(a.endsAt)}.`
                : s.plan?.kind === 'free' ? 'Free membership with no renewal date'
                  : s.trialEndsAt ? `Free trial until ${fmt(s.trialEndsAt)}`
                    : a.state === 'canceled_until_period_end' ? `Your package continues until ${fmt(a.endsAt)}` : `Renews on ${fmt(a.endsAt)}`}</span></>
            : <><strong>Healthcare Professional Membership (free)</strong><span>Your profile, credentials, training and interview requests are free. A paid package adds the extras below.</span></>}
        </div>
      </div>
      {lines.length > 0 && (
        <ul className="mb-pro-features" aria-label="Included in your package">
          {lines.map(({ key, icon: Icon, text }) => <li key={key}><Icon aria-hidden="true" /> {text}</li>)}
        </ul>
      )}
      {s.ready === false
        ? <p className="mb-muted">Paid packages for professionals are being set up. Please check back soon.</p>
        : <StandardMembership s={s} onChange={onChange} reload={load} />}
      <section className="mb-card" id="billing-details">
        <h3>Billing details</h3>
        <p className="mb-muted">Used for tax and on your invoices.</p>
        <BillingDetailsForm audience="professional" plan={subscribed ? s.plan : (s.packages || []).find(p => p.kind === 'paid') || null} onSaved={() => window.dispatchEvent(new Event('cip:billing-details-saved'))} />
      </section>
    </div>
  )
}
