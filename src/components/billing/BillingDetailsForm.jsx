import { useEffect, useState } from 'react'
import { billingApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import { COUNTRIES, US_STATE_CODES } from '../../constants/regions'
import { money } from './money'

const EMPTY = { legalName: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: 'US', taxId: '' }

/* Agency billing details (used for tax and invoices) + live price breakdown. */
const PER = { month: 'month', quarter: '3 months', year: 'year' }
export default function BillingDetailsForm({ onSaved, plan, audience = 'employer' }) {
  const [d, setD] = useState(EMPTY)
  const [q, setQ] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  // Price box for the agency's own package (Standard when it has none yet); hidden for a free package.
  const planId = plan?.kind === 'paid' ? plan.id : undefined
  const loadQuote = () => billingApi.quote(planId).then(setQ).catch(() => {})
  useEffect(() => {
    billingApi.details().then(x => x && setD({ ...EMPTY, ...Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)) })).catch(() => {})
  }, [])
  useEffect(() => { loadQuote() }, [planId]) // eslint-disable-line react-hooks/exhaustive-deps
  const per = PER[plan?.intervalKey] || 'month'
  const set = k => e => { setD(v => ({ ...v, [k]: e.target.value, ...(k === 'country' ? { region: '' } : {}) })); setErrors(x => ({ ...x, [k]: '' })) }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const body = Object.fromEntries(Object.entries(d).filter(([k]) => k in EMPTY))
      await billingApi.saveDetails(body)
      toast.success('Billing details saved.')
      setErrors({})
      await loadQuote()
      onSaved?.()
    } catch (err) {
      const fe = Object.fromEntries((err.errors || []).map(x => [x.field, x.message]))
      setErrors(fe)
      toast.error(err.errors?.length ? 'Please check the highlighted fields.' : err.message || 'Could not save.')
    } finally { setBusy(false) }
  }

  const field = (k, label, props = {}) => (
    <label className="bd-field">
      <span className="bd-label">{label}</span>
      <input className="bd-input" value={d[k] || ''} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <span className="bd-error">{errors[k]}</span>}
    </label>
  )
  return (
    <form className="bd-form" onSubmit={save} noValidate>
      <div className="bd-grid">
        {audience === 'professional'
          ? field('legalName', 'Full name *', { maxLength: 150, autoComplete: 'name' })
          : field('legalName', 'Legal business name *', { maxLength: 150, autoComplete: 'organization' })}
        <label className="bd-field">
          <span className="bd-label">Country *</span>
          <select className="bd-input" value={d.country} onChange={set('country')} autoComplete="country">
            {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        {field('line1', 'Address line 1 *', { maxLength: 150, autoComplete: 'address-line1' })}
        {field('line2', 'Address line 2', { maxLength: 150, autoComplete: 'address-line2' })}
        {field('city', 'City *', { maxLength: 100, autoComplete: 'address-level2' })}
        {d.country === 'US' ? (
          <label className="bd-field">
            <span className="bd-label">State *</span>
            <select className="bd-input" value={d.region} onChange={set('region')} aria-invalid={!!errors.region} autoComplete="address-level1">
              <option value="">Choose a state</option>
              {US_STATE_CODES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
            {errors.region && <span className="bd-error">{errors.region}</span>}
          </label>
        ) : field('region', 'State / province / region', { maxLength: 50, autoComplete: 'address-level1' })}
        {field('postalCode', d.country === 'US' ? 'ZIP code' : 'Postal code', { maxLength: 20, autoComplete: 'postal-code' })}
        {field('taxId', 'VAT / tax ID (businesses, optional)', { maxLength: 30, placeholder: d.country === 'US' ? 'Optional' : 'e.g. GB123456789' })}
      </div>
      <button type="submit" className="btn btn-blue" disabled={busy}>{busy ? 'Saving…' : 'Save billing details'}</button>

      {q && plan?.kind !== 'free' && (
        <div className="bd-quote" aria-live="polite">
          <h4>{per === 'month' ? 'Your monthly price' : `Your price per ${per}`}</h4>
          {!q.hasDetails && <p className="mb-muted">Add your billing address to see tax for your location.</p>}
          <dl>
            <div><dt>{q.inclusive ? 'Price (before tax)' : plan?.name || 'Standard membership'}</dt><dd>{money(q.subtotalCents)}</dd></div>
            {q.lines.map(l => <div key={l.ruleId}><dt>{l.name} ({l.rate}%)</dt><dd>{money(l.amountCents)}</dd></div>)}
            {q.exemptions.map(x => <div key={x.ruleId}><dt>{x.name}</dt><dd>Reverse charge</dd></div>)}
            <div className="bd-total"><dt>Total per {per}</dt><dd>{money(q.totalCents)}</dd></div>
          </dl>
        </div>
      )}
    </form>
  )
}
