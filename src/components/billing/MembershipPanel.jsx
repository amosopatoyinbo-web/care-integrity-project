import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiAward, FiClock, FiAlertTriangle, FiCheckCircle } from 'react-icons/fi'
import { billingApi } from '../../lib/api'
import { toast, confirmDialog } from '../feedback/feedback'
import BillingDetailsForm from './BillingDetailsForm'
import './Membership.css'

const PENDING_INVITE_KEY = 'cip_founding_invite'
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '')
const money = c => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format((c || 0) / 100)

/* Agency dashboard: membership status, Founding activation, and (Phase 2) Standard subscription.
   Also links a Founding invitation the agency opened before signing in. */
export function useMembership() {
  const [s, setS] = useState(null)
  const load = useCallback(async () => {
    try {
      const pending = localStorage.getItem(PENDING_INVITE_KEY)
      if (pending) {
        try { await billingApi.claim(pending); toast.success('Founding invitation added to your account.') } catch { /* invalid or used: ignore */ }
        localStorage.removeItem(PENDING_INVITE_KEY)
      }
      setS(await billingApi.me())
    } catch { setS(null) }
  }, [])
  useEffect(() => { load() }, [load])
  return [s, setS, load]
}

/* Short banner for the overview when access is blocked or Founding can be activated. */
export function MembershipBanner({ s, onOpen }) {
  if (!s) return null
  if (s.founding?.canActivate) {
    return (
      <div className="mb-banner mb-banner--invite" role="status">
        <FiAward aria-hidden="true" />
        <span>You have a Founding Agency invitation: complimentary access is ready to activate.</span>
        <button type="button" className="btn btn-sm btn-blue" onClick={onOpen}>Activate</button>
      </div>
    )
  }
  if (s.required && !s.access?.active) {
    return (
      <div className="mb-banner mb-banner--locked" role="status">
        <FiAlertTriangle aria-hidden="true" />
        <span>Your membership is not active. Professional search, profile viewing and new interview requests are paused.</span>
        <button type="button" className="btn btn-sm btn-blue" onClick={onOpen}>View membership</button>
      </div>
    )
  }
  if (s.access?.state === 'founding' && s.access.daysLeft <= 7) {
    return (
      <div className="mb-banner" role="status">
        <FiClock aria-hidden="true" />
        <span>Your complimentary Founding access ends on {fmt(s.access.endsAt)} ({s.access.daysLeft} day{s.access.daysLeft === 1 ? '' : 's'} left).</span>
        <button type="button" className="btn btn-sm btn-blue-outline" onClick={onOpen}>Membership options</button>
      </div>
    )
  }
  return null
}

export default function MembershipPanel({ s, onChange }) {
  const [busy, setBusy] = useState(false)
  if (!s) return <div className="mb-panel"><p className="mb-muted">Loading membership…</p></div>
  const a = s.access || {}

  async function activate() {
    const ok = await confirmDialog({
      title: 'Activate your Founding membership?',
      message: 'Your complimentary period starts now and ends automatically. No payment details are needed and nothing is charged.',
      confirmText: 'Activate now',
    })
    if (!ok) return
    setBusy(true)
    try {
      onChange(await billingApi.activate())
      toast.success('Founding membership activated. Welcome!')
    } catch (e) { toast.error(e.message || 'Could not activate.') } finally { setBusy(false) }
  }

  return (
    <div className="mb-panel">
      <h2 className="mb-title">Membership</h2>

      <div className={`mb-status mb-status--${a.active ? 'on' : 'off'}`}>
        {a.active ? <FiCheckCircle aria-hidden="true" /> : <FiAlertTriangle aria-hidden="true" />}
        <div>
          {a.state === 'founding' && <><strong>Founding Agency Membership</strong><span>Complimentary until {fmt(a.endsAt)} · {a.daysLeft} day{a.daysLeft === 1 ? '' : 's'} left</span></>}
          {a.state === 'active' && <><strong>Standard Employer Membership</strong><span>Renews on {fmt(a.endsAt)}</span></>}
          {a.state === 'canceled_until_period_end' && <><strong>Standard Employer Membership (cancelled)</strong><span>Access until {fmt(a.endsAt)}</span></>}
          {a.state === 'grace' && <><strong>Payment needed</strong><span>Your last payment didn't go through. Access continues until {fmt(a.endsAt)}.</span></>}
          {a.state === 'founding_ended' && <><strong>Founding period ended</strong><span>Your account is now a regular membership. Choose the Standard membership to continue.</span></>}
          {!a.active && !['founding_ended'].includes(a.state) && <><strong>No active membership</strong><span>{s.required ? 'Professional search, profiles and new interview requests are paused.' : 'Memberships are not required yet: all features are available.'}</span></>}
        </div>
      </div>

      {s.founding?.status === 'registered' && (
        <section className="mb-card mb-card--invite">
          <h3><FiAward aria-hidden="true" /> Founding Agency invitation</h3>
          <p>You've been invited to the Founding Agency program: complimentary access to professional search, profile viewing and interview requests. The period starts when you activate it.</p>
          {s.founding.blockedReason === 'ACCOUNT_NOT_APPROVED'
            ? <p className="mb-warn">You can activate it as soon as our team approves your account.</p>
            : <button type="button" className="btn btn-blue" disabled={busy} onClick={activate}>{busy ? 'Activating…' : 'Activate Founding membership'}</button>}
        </section>
      )}

      <section className="mb-card">
        <h3>Standard Employer Membership</h3>
        <p className="mb-price"><strong>{money(s.priceCents)}</strong> / month, plus applicable tax</p>
        <ul className="mb-list">
          <li>Search healthcare professionals</li>
          <li>View professional profiles</li>
          <li>Request interviews</li>
          <li>Cancel anytime; access continues until the end of the paid month</li>
        </ul>
          <p className="mb-muted">Subscribing is subject to our <Link to="/terms">Terms of Service</Link> and <Link to="/refund-policy">Refund Policy</Link>.</p>
        {s.membershipsOpen
          ? <p className="mb-muted">Online payment is being set up and will be available here shortly.</p>
          : <p className="mb-muted">Paid memberships are opening soon. We'll let you know as soon as you can subscribe.</p>}
        {a.state === 'founding' && <p className="mb-muted">You can stay on your complimentary Founding access until {fmt(a.endsAt)}.</p>}
      </section>

      <section className="mb-card">
        <h3>Billing details</h3>
        <p className="mb-muted">Used for tax and on your invoices. Businesses outside the US can add a VAT / tax ID.</p>
        <BillingDetailsForm />
      </section>

      <p className="mb-muted">See all packages on the <Link to="/pricing">pricing page</Link>.</p>
    </div>
  )
}
