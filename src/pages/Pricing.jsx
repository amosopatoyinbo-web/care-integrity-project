import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiCheck, FiStar } from 'react-icons/fi'
import { billingApi, auth } from '../lib/api'
import './Pricing.css'

const money = cents => (cents === 0 ? 'Free' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100))

const BILLED = { month: 'Billed monthly.', quarter: 'Billed every 3 months.', year: 'Billed yearly.' }
/* The package's own feature list; when the admin left it empty, the included limits are listed instead. */
const featureLines = p => {
  if (p.features?.length) return p.features
  return (p.limits || []).filter(l => l.included && !l.comingSoon)
    .map(l => (l.countable && l.perMonth !== null && l.perMonth !== undefined ? `${l.label}: ${l.perMonth} ${l.unit} a month` : l.label))
}

/* Public packages & pricing page. Packages and prices come from the server (admin settings). */
export default function Pricing() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { billingApi.plans().then(setData).catch(e => setError(e.message || 'Could not load pricing.')) }, [])
  const role = auth.getUser()?.role

  // Built-in keys keep their links; packages the admin created are matched on audience and kind.
  const cta = p => {
    if (p.audience === 'professional' && p.kind === 'paid') return role === 'caregiver' ? { to: '/caregiver/dashboard?tab=membership', label: p.available ? 'Choose this package' : 'View my membership' } : { to: '/caregiver/register', label: 'Create a free profile to start' }
    if (p.audience === 'professional') return role === 'caregiver' ? { to: '/caregiver/dashboard', label: 'Go to my dashboard' } : { to: '/caregiver/register', label: 'Create a free profile' }
    if (p.kind === 'founding') return { to: '/founding-agency', label: 'About the Founding program', outline: true }
    if (role === 'agency') return { to: '/agency/dashboard?tab=membership', label: p.available ? 'Choose this membership' : 'View my membership' }
    return { to: '/agency/register', label: 'Register your agency' }
  }

  return (
    <main className="pr-page">
      <section className="pr-hero">
        <p className="pr-eyebrow">Packages &amp; Pricing</p>
        <h1 className="pr-title">Simple membership for professionals and employers</h1>
        <p className="pr-sub">Healthcare professionals join free. Employers choose a membership to search professionals, view profiles and request interviews.</p>
      </section>

      {error && <p className="pr-error" role="alert">{error}</p>}
      {!data && !error && <p className="pr-loading">Loading…</p>}

      {data && (
        <section className="pr-grid" aria-label="Membership packages">
          {data.packages.map(p => {
            const c = cta(p)
            return (
              <article key={p.id || p.key} className={`pr-card pr-card--${p.audience === 'professional' ? 'professional' : p.kind === 'founding' ? 'founding' : 'standard'}${p.popular ? ' pr-card--popular' : ''}`}>
                <header className="pr-card__head">
                  {p.popular && <span className="pr-badge pr-badge--popular"><FiStar aria-hidden="true" /> Most popular</span>}
                  <p className="pr-card__audience">{p.audience === 'professional' ? 'For healthcare professionals' : 'For employers'}</p>
                  <h2 className="pr-card__name">{p.name}</h2>
                  <p className="pr-card__price">
                    {p.kind === 'founding'
                      ? <><span className="pr-amount">{p.days} days</span> <span className="pr-unit">complimentary</span></>
                      : <><span className="pr-amount">{money(p.priceCents)}</span>{p.interval && <span className="pr-unit"> / {p.interval}</span>}</>}
                  </p>
                  {p.kind === 'paid' && <p className="pr-note">{BILLED[p.intervalKey] || 'Billed monthly.'} {data.tax?.enabled ? (data.tax.pricesIncludeTax ? 'Price includes applicable taxes.' : 'Applicable taxes are added at checkout.') : 'Taxes may apply.'}</p>}
                  {p.inviteOnly && <span className="pr-badge">By invitation only</span>}
                  {p.trialDays > 0 && p.available && <span className="pr-badge pr-badge--trial">{p.trialDays}-day free trial</span>}
                  {p.kind === 'paid' && !p.available && <span className="pr-badge pr-badge--soon">Opening soon</span>}
                </header>
                <ul className="pr-features">
                  {featureLines(p).map(f => <li key={f}><FiCheck aria-hidden="true" /> <span>{f}</span></li>)}
                </ul>
                <Link to={c.to} className={`btn ${c.outline ? 'btn-blue-outline' : p.audience === 'professional' ? 'btn-green' : 'btn-blue'} pr-card__cta`}>{c.label}</Link>
              </article>
            )
          })}
        </section>
      )}

      <section className="pr-faq">
        <h2>Good to know</h2>
        <dl>
          <dt>Is there a charge for healthcare professionals?</dt>
          <dd>No. Registration, your professional profile and responding to interview requests are free, with no monthly fee.{data?.packages?.some(p => p.audience === 'professional' && p.kind === 'paid') ? ' Optional paid packages add extras such as featured placement in employer search, a profile badge and premium training lessons.' : ''}</dd>
          <dt>How does the Founding Agency membership work?</dt>
          <dd>It is offered by invitation to a small group of agencies. The complimentary period starts when you activate it and ends automatically. You are never charged unless you choose the Standard membership.</dd>
          <dt>Can I cancel the Standard membership?</dt>
          <dd>Yes, anytime from your dashboard. Your access continues until the end of the month you have paid for.</dd>
          <dt>What happens if my membership is inactive?</dt>
          <dd>Your profile and history are kept, but professional search, profile viewing and new interview requests are paused until your membership is active again.</dd>
        </dl>
      </section>
    </main>
  )
}
