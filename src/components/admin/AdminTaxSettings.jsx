import { useCallback, useEffect, useState } from 'react'
import { adminBillingApi } from '../../lib/api'
import { toast, confirmDialog } from '../feedback/feedback'
import { COUNTRIES, US_STATE_CODES, placeLabel } from '../../constants/regions'
import { money } from '../billing/money'
import '../billing/Membership.css'

const TYPES = { sales_tax: 'Sales tax', vat: 'VAT', gst: 'GST', other: 'Other' }
const EMPTY = { name: '', type: 'sales_tax', country: 'US', region: '', rate: '', exemptWithTaxId: false, note: '' }

function Toggle({ on, disabled, onClick, labelId }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelId} disabled={disabled} className="ahr-toggle" onClick={onClick}>
      <span className="ahr-toggle__knob" aria-hidden="true" />
      <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
    </button>
  )
}

/* Admin: platform tax / VAT on or off, tax-inclusive pricing, rules per country / state, and a calculator. */
export default function AdminTaxSettings({ settings, onSettings, saving }) {
  const [rules, setRules] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [calc, setCalc] = useState({ country: 'US', region: 'KY', taxId: '' })
  const [calcResult, setCalcResult] = useState(null)
  const load = useCallback(() => adminBillingApi.taxRules().then(setRules).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])

  async function toggleSetting(key, next, title, msg) {
    if (!(await confirmDialog({ title, message: msg, confirmText: next ? 'Turn on' : 'Turn off' }))) return
    onSettings({ [key]: next })
  }

  async function saveRule(e) {
    e.preventDefault()
    const rate = Number(form.rate)
    if (!form.name.trim() || !(rate >= 0 && rate <= 100) || form.rate === '') { toast.error('Enter a name and a rate from 0 to 100%.'); return }
    setBusy(true)
    try {
      const body = { name: form.name.trim(), type: form.type, country: form.country, region: form.region || '', rate, exemptWithTaxId: !!form.exemptWithTaxId, note: form.note || '' }
      if (editing) await adminBillingApi.updateTaxRule(editing, body); else await adminBillingApi.createTaxRule(body)
      toast.success(editing ? 'Tax rule updated.' : 'Tax rule added.')
      setForm(EMPTY); setEditing(null); load()
    } catch (err) { toast.error(err.errors?.[0]?.message || err.message || 'Could not save the rule.') } finally { setBusy(false) }
  }
  async function toggleRule(r) {
    try { await adminBillingApi.updateTaxRule(r._id, { enabled: !r.enabled }); load() } catch (e) { toast.error(e.message) }
  }
  async function removeRule(r) {
    if (!(await confirmDialog({ title: `Delete "${r.name}"?`, message: 'It will no longer be applied to new charges.', confirmText: 'Delete', danger: true }))) return
    try { await adminBillingApi.deleteTaxRule(r._id); toast.success('Tax rule deleted.'); load() } catch (e) { toast.error(e.message) }
  }
  async function runCalc(e) {
    e.preventDefault()
    try { setCalcResult(await adminBillingApi.taxPreview({ country: calc.country, region: calc.region, taxId: calc.taxId })) } catch (err) { toast.error(err.message) }
  }

  const on = !!settings?.taxEnabled, inclusive = !!settings?.pricesIncludeTax
  // US: pick a state; elsewhere: optional region code. Empty = the whole country.
  const regionInput = (country, value, onChange, emptyLabel) => country === 'US'
    ? <select className="bd-input" value={value} onChange={onChange}><option value="">{emptyLabel}</option>{US_STATE_CODES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}</select>
    : <input className="bd-input" value={value} onChange={onChange} placeholder="Region code (optional)" maxLength={10} />

  return (
    <section className="atq" aria-label="Tax and VAT">
      <h2 className="atq-title">Tax &amp; VAT</h2>
      <p className="atq-sub">Taxes are calculated from each employer's billing address and shown on checkout and invoices. Check rates with your accountant; this tool applies the rules you enter.</p>
      <div className="ahr-switches">
        <div className={`ahr-switch${on ? ' is-on' : ''}`}>
          <div className="ahr-switch__text">
            <span className="ahr-switch__title" id="tax-on">Charge tax / VAT</span>
            <span className="ahr-switch__desc">{on ? 'Enabled rules below are applied to memberships.' : 'No tax is added to any charge.'}</span>
          </div>
          <Toggle on={on} disabled={!settings || saving} labelId="tax-on" onClick={() => toggleSetting('taxEnabled', !on, `Turn ${on ? 'off' : 'on'} tax / VAT?`, on ? 'No tax will be added to new charges.' : 'Enabled tax rules will be applied to new charges, based on each employer\'s billing address.')} />
        </div>
        <div className={`ahr-switch${inclusive ? ' is-on' : ''}`}>
          <div className="ahr-switch__text">
            <span className="ahr-switch__title" id="tax-incl">Prices include tax</span>
            <span className="ahr-switch__desc">{inclusive ? `The $${((settings?.standardPriceCents || 9900) / 100).toFixed(0)} price already includes tax; invoices show the tax part.` : 'Tax is added on top of the price at checkout.'}</span>
          </div>
          <Toggle on={inclusive} disabled={!settings || saving} labelId="tax-incl" onClick={() => toggleSetting('pricesIncludeTax', !inclusive, inclusive ? 'Add tax on top of the price?' : 'Make prices include tax?', inclusive ? 'Employers pay the price plus tax.' : 'Employers pay the same price everywhere; it is split into net and tax on the invoice.')} />
        </div>
      </div>

      <h3 className="abl-h3">Tax rules</h3>
      {!rules ? <p className="atq-empty">Loading…</p> : rules.length === 0 ? <p className="atq-empty">No tax rules yet.</p> : (
        <div className="abl-table-wrap">
          <table className="abl-table">
            <thead><tr><th>Name</th><th>Applies to</th><th>Rate</th><th>Business tax ID</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {rules.map(r => (
                <tr key={r._id}>
                  <td><strong>{r.name}</strong><span className="abl-sub">{TYPES[r.type]}{r.note ? ` · ${r.note}` : ''}</span></td>
                  <td>{placeLabel(r.country, r.region)}</td>
                  <td>{r.rate}%</td>
                  <td>{r.exemptWithTaxId ? 'Exempt (reverse charge)' : 'Charged'}</td>
                  <td><button type="button" className={`abl-pill abl-pill--${r.enabled ? 'on' : 'off'} abl-pill-btn`} onClick={() => toggleRule(r)} aria-label={`${r.enabled ? 'Disable' : 'Enable'} ${r.name}`}>{r.enabled ? 'Enabled' : 'Disabled'}</button></td>
                  <td><div className="abl-actions">
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => { setEditing(r._id); setForm({ name: r.name, type: r.type, country: r.country, region: r.region || '', rate: String(r.rate), exemptWithTaxId: r.exemptWithTaxId, note: r.note || '' }) }}>Edit</button>
                    <button type="button" className="btn btn-sm atq-danger" onClick={() => removeRule(r)}>Delete</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form className="abl-taxform" onSubmit={saveRule} noValidate>
        <h3 className="abl-h3">{editing ? 'Edit tax rule' : 'Add a tax rule'}</h3>
        <div className="bd-grid">
          <label className="bd-field"><span className="bd-label">Name on invoices *</span><input className="bd-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Kentucky Sales Tax" maxLength={80} /></label>
          <label className="bd-field"><span className="bd-label">Type</span><select className="bd-input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="bd-field"><span className="bd-label">Country *</span><select className="bd-input" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value, region: '' }))}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label className="bd-field"><span className="bd-label">State / region</span>{regionInput(form.country, form.region, e => setForm(f => ({ ...f, region: e.target.value })), 'Whole country')}</label>
          <label className="bd-field"><span className="bd-label">Rate (%) *</span><input className="bd-input" type="number" min="0" max="100" step="0.001" value={form.rate} onChange={e => setForm(f => ({ ...f, rate: e.target.value }))} placeholder="e.g. 6" /></label>
          <label className="bd-field"><span className="bd-label">Internal note</span><input className="bd-input" value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} maxLength={300} placeholder="Optional" /></label>
        </div>
        <label className="abl-check"><input type="checkbox" checked={form.exemptWithTaxId} onChange={e => setForm(f => ({ ...f, exemptWithTaxId: e.target.checked }))} /> <span>Don't charge businesses that give a valid VAT / tax ID (reverse charge)</span></label>
        <div className="abl-actions">
          <button type="submit" className="btn btn-blue" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add rule'}</button>
          {editing && <button type="button" className="btn btn-outline" onClick={() => { setEditing(null); setForm(EMPTY) }}>Cancel</button>}
        </div>
      </form>

      <form className="abl-taxform" onSubmit={runCalc} noValidate>
        <h3 className="abl-h3">Check a price</h3>
        <div className="bd-grid">
          <label className="bd-field"><span className="bd-label">Country</span><select className="bd-input" value={calc.country} onChange={e => setCalc(c => ({ ...c, country: e.target.value, region: '' }))}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label className="bd-field"><span className="bd-label">State / region</span>{regionInput(calc.country, calc.region, e => setCalc(c => ({ ...c, region: e.target.value })), 'None')}</label>
          <label className="bd-field"><span className="bd-label">VAT / tax ID</span><input className="bd-input" value={calc.taxId} onChange={e => setCalc(c => ({ ...c, taxId: e.target.value }))} placeholder="Optional" /></label>
        </div>
        <button type="submit" className="btn btn-outline">Calculate</button>
        {calcResult && (
          <div className="bd-quote">
            <dl>
              <div><dt>{calcResult.inclusive ? 'Net price' : 'Standard membership'}</dt><dd>{money(calcResult.subtotalCents)}</dd></div>
              {calcResult.lines.map(l => <div key={l.ruleId}><dt>{l.name} ({l.rate}%)</dt><dd>{money(l.amountCents)}</dd></div>)}
              {calcResult.exemptions.map(x => <div key={x.ruleId}><dt>{x.name}</dt><dd>Reverse charge</dd></div>)}
              <div className="bd-total"><dt>Total</dt><dd>{money(calcResult.totalCents)}</dd></div>
            </dl>
            {calcResult.reason === 'TAX_OFF' && <p className="mb-muted">Tax is switched off, so no tax is added.</p>}
            {calcResult.reason === 'NO_RULE' && <p className="mb-muted">No enabled rule matches this location.</p>}
          </div>
        )}
      </form>
    </section>
  )
}
