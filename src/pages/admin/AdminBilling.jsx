import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminPageShell from '../../components/admin/AdminPageShell'
import AdminTaxSettings from '../../components/admin/AdminTaxSettings'
import AdminPaymentMethods from '../../components/admin/AdminPaymentMethods'
import AdminInvoices from '../../components/admin/AdminInvoices'
import AdminTaxReport from '../../components/admin/AdminTaxReport'
import { adminBillingApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import './AdminBilling.css'

const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const STATE = { founding: 'Founding', active: 'Standard', grace: 'Standard · payment due', canceled_until_period_end: 'Standard · cancelled', founding_ended: 'Founding ended', none: 'No membership', canceled: 'Cancelled', expired: 'Expired', past_due: 'Payment overdue' }

const SWITCHES = [
  { key: 'membershipsOpen', title: 'Paid memberships open',
    on: 'Approved employers can choose the Standard membership ($99/month).',
    off: 'The Standard membership shows as "opening soon". Nobody can subscribe yet.' },
  { key: 'membershipRequired', title: 'Membership required for employer features',
    on: 'Employers need an active membership (Founding or Standard) to search professionals, view profiles and request interviews.',
    off: 'All approved employers can use every feature, with or without a membership.' },
]

function Toggle({ on, disabled, onClick, labelId }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelId} disabled={disabled} className="ahr-toggle" onClick={onClick}>
      <span className="ahr-toggle__knob" aria-hidden="true" />
      <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
    </button>
  )
}

export default function AdminBilling() {
  const [s, setS] = useState(null)
  const [rows, setRows] = useState(null)
  const [saving, setSaving] = useState(false)
  const [grace, setGrace] = useState('')
  const [cap, setCap] = useState('')
  const [badge, setBadge] = useState('')

  const load = useCallback(async () => {
    try {
      const [settings, list] = await Promise.all([adminBillingApi.settings(), adminBillingApi.memberships()])
      setS(settings); setGrace(String(settings.graceDays)); setCap(String(settings.foundingCap)); setBadge(settings.proBadgeLabel || 'Pro Member'); setRows(list)
    } catch (e) { toast.error(e.message || 'Could not load billing settings.') }
  }, [])
  useEffect(() => { load() }, [load])

  async function save(patch, message) {
    setSaving(true)
    try { const next = await adminBillingApi.updateSettings(patch); setS(next); toast.success(message) }
    catch (e) { toast.error(e.message || 'Could not save.') } finally { setSaving(false) }
  }
  async function toggle(sw, next) {
    const extra = sw.key === 'membershipRequired' && next && rows
      ? `\n\n${rows.counts.inactive} of ${rows.counts.total} agencies have no active membership and will lose access to these features right away.` : ''
    if (!(await confirmDialog({ title: `Turn ${next ? 'on' : 'off'}: ${sw.title.toLowerCase()}?`, message: (next ? sw.on : sw.off) + extra, confirmText: next ? 'Turn on' : 'Turn off' }))) return
    await save({ [sw.key]: next }, `${sw.title}: ${next ? 'on' : 'off'}.`)
    load()
  }
  async function saveNumber(field, value, label, min, max) {
    const n = Number(value)
    if (!Number.isInteger(n) || n < min || n > max) { toast.error(`${label} must be a whole number from ${min} to ${max}.`); return }
    await save({ [field]: n }, `${label} saved.`)
  }

  return (
    <AdminPageShell title="Billing & Memberships">
      <section className="atq" aria-label="Membership settings">
        <div className="abl-head">
          <div>
            <h2 className="atq-title">Billing &amp; Memberships</h2>
            <p className="atq-sub">Packages: Healthcare Professional (free), Founding Agency ({s?.foundingDays || 30} days complimentary, by invitation) and Standard Employer (${((s?.standardPriceCents || 9900) / 100).toFixed(0)}/month).</p>
          </div>
          <Link to="/admin/founding-invites" className="btn btn-blue">Founding invitations</Link>
        </div>

        <div className="ahr-switches">
          {SWITCHES.map(sw => {
            const on = !!s?.[sw.key]
            return (
              <div key={sw.key} className={`ahr-switch${on ? ' is-on' : ''}`}>
                <div className="ahr-switch__text">
                  <span className="ahr-switch__title" id={`abl-${sw.key}`}>{sw.title}</span>
                  <span className="ahr-switch__desc">{on ? sw.on : sw.off}</span>
                </div>
                <Toggle on={on} disabled={!s || saving} onClick={() => toggle(sw, !on)} labelId={`abl-${sw.key}`} />
              </div>
            )
          })}
        </div>

        <div className="abl-numbers">
          <label className="abl-field">
            <span className="abl-field__label">Grace period after a failed payment</span>
            <span className="abl-field__row">
              <input type="number" min="0" max="60" className="abl-input" value={grace} onChange={e => setGrace(e.target.value)} aria-describedby="abl-grace-hint" />
              <span>days</span>
              <button type="button" className="btn btn-sm btn-outline" disabled={!s || saving || grace === String(s?.graceDays)} onClick={() => saveNumber('graceDays', grace, 'Grace period', 0, 60)}>Save</button>
            </span>
            <span className="abl-field__hint" id="abl-grace-hint">Access continues during this time while the card is retried every 24 hours (PayPal members get a daily payment reminder).</span>
          </label>
          <label className="abl-field">
            <span className="abl-field__label">Founding places</span>
            <span className="abl-field__row">
              <input type="number" min="1" max="100" className="abl-input" value={cap} onChange={e => setCap(e.target.value)} />
              <span>agencies at a time</span>
              <button type="button" className="btn btn-sm btn-outline" disabled={!s || saving || cap === String(s?.foundingCap)} onClick={() => saveNumber('foundingCap', cap, 'Founding places', 1, 100)}>Save</button>
            </span>
            <span className="abl-field__hint">Activation is refused once this many Founding memberships are running.</span>
          </label>
          <div className="abl-field">
            <span className="abl-field__label" id="abl-badge-label">Professional badge</span>
            <span className="abl-field__row">
              <input type="checkbox" checked={s?.proBadgeEnabled !== false} disabled={!s || saving} onChange={e => save({ proBadgeEnabled: e.target.checked }, e.target.checked ? 'Professional badge shown.' : 'Professional badge hidden.')} aria-label="Show the professional badge" />
              <input type="text" className="abl-input abl-input--text" maxLength={24} value={badge} onChange={e => setBadge(e.target.value)} aria-labelledby="abl-badge-label" disabled={!s || s.proBadgeEnabled === false} />
              <button type="button" className="btn btn-sm btn-outline" disabled={!s || saving || badge.trim().length < 2 || badge.trim() === s?.proBadgeLabel} onClick={() => save({ proBadgeLabel: badge.trim() }, 'Badge text saved.')}>Save</button>
            </span>
            <span className="abl-field__hint">One badge for every professional package that includes "Profile badge". Shown on their profile and search card while the package is active.</span>
          </div>
        </div>
      </section>

      <AdminPaymentMethods settings={s} saving={saving} onSettings={(patch, msg) => save(patch, msg)} />
      <AdminTaxSettings settings={s} saving={saving} onSettings={patch => save(patch, 'Tax setting saved.')} />

      <section className="atq" aria-label="Agency memberships">
        <h2 className="atq-title">Agency memberships</h2>
        {!rows ? <p className="atq-empty">Loading…</p> : (
          <>
            <div className="abl-counts">
              <span><strong>{rows.counts.founding}</strong> Founding</span>
              <span><strong>{rows.counts.standard}</strong> Standard</span>
              <span><strong>{rows.counts.inactive}</strong> without a membership</span>
              <span><strong>{rows.counts.total}</strong> agencies</span>
            </div>
            <div className="abl-table-wrap">
              <table className="abl-table">
                <thead><tr><th>Agency</th><th>Membership</th><th>Access until</th><th>Founding invite</th></tr></thead>
                <tbody>
                  {rows.data.map(r => (
                    <tr key={r.agencyId}>
                      <td><strong>{r.name}</strong><span className="abl-sub">{r.email}</span></td>
                      <td><span className={`abl-pill abl-pill--${r.access.active ? 'on' : 'off'}`}>{STATE[r.access.state] || r.access.state}</span></td>
                      <td>{r.access.active ? fmt(r.access.endsAt) : '—'}</td>
                      <td>{r.founding ? r.founding : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <AdminInvoices />
      <AdminTaxReport />
    </AdminPageShell>
  )
}
