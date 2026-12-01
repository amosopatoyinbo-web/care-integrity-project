import { useCallback, useEffect, useState } from 'react'
import { adminBillingApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../feedback/feedback'
import { money } from '../billing/money'

/* Admin: all membership invoices, payment attempts and refunds. */
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const STATUS = { open: 'Due', paid: 'Paid', void: 'Cancelled', uncollectible: 'Unpaid', refunded: 'Refunded', partially_refunded: 'Partly refunded' }
const FILTERS = [['', 'All'], ['paid', 'Paid'], ['open', 'Due'], ['uncollectible', 'Unpaid'], ['refunded', 'Refunded'], ['partially_refunded', 'Partly refunded']]

export default function AdminInvoices() {
  const [status, setStatus] = useState('')
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => adminBillingApi.invoices(status).then(setData).catch(e => toast.error(e.message)), [status])
  useEffect(() => { load() }, [load])

  async function refund(inv) {
    const left = inv.totalCents - (inv.refundedCents || 0)
    const amount = await promptDialog({
      title: `Refund ${inv.number}`,
      message: `Paid ${money(inv.totalCents)} by ${inv.paymentMethod}. Up to ${money(left)} can be refunded. Enter the amount in dollars (leave as is for the full amount).`,
      defaultValue: (left / 100).toFixed(2), confirmText: 'Next',
    })
    if (amount === null) return
    const cents = Math.round(Number(String(amount).replace(/[$,\s]/g, '')) * 100)
    if (!Number.isFinite(cents) || cents <= 0 || cents > left) { toast.error(`Enter an amount between $0.01 and ${money(left)}.`); return }
    const reason = await promptDialog({ title: 'Reason for the refund', message: 'Kept with the invoice (not shown to the agency).', defaultValue: '', confirmText: 'Next' })
    if (reason === null) return
    const end = await confirmDialog({
      title: 'End the membership too?',
      message: `Choose "End membership" to stop the agency's access now (for a refund of the current month). Choose "Keep membership" to refund only.`,
      confirmText: 'End membership', cancelText: 'Keep membership',
    })
    if (!(await confirmDialog({ title: `Refund ${money(cents)}?`, message: `${money(cents)} goes back to the agency's ${inv.paymentMethod}.${end ? ' Their membership ends now.' : ''} This cannot be undone.`, confirmText: 'Refund' }))) return
    setBusy(inv._id)
    try {
      await adminBillingApi.refund(inv._id, { amountCents: cents, reason, endMembership: end })
      toast.success(`Refunded ${money(cents)}.`)
      load()
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  async function markPaid(inv) {
    const method = await promptDialog({ title: `Mark ${inv.number} as paid`, message: `For a payment made outside the platform (${money(inv.totalCents)}). How was it paid? Type: bank transfer, cheque, cash or other.`, defaultValue: 'bank transfer', confirmText: 'Next' })
    if (method === null) return
    const key = { 'bank transfer': 'bank_transfer', bank: 'bank_transfer', transfer: 'bank_transfer', cheque: 'cheque', check: 'cheque', cash: 'cash' }[method.trim().toLowerCase()] || 'other'
    const reference = await promptDialog({ title: 'Payment reference', message: 'For example the transfer number or cheque number. Shown on the receipt.', defaultValue: '', confirmText: 'Mark paid' })
    if (!reference) return
    setBusy(inv._id)
    try { await adminBillingApi.markPaid(inv._id, { method: key, reference }); toast.success(`${inv.number} marked as paid.`); load() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function voidIt(inv) {
    const reason = await promptDialog({ title: `Void ${inv.number}?`, message: inv.kind === 'renewal' ? 'Nothing will be charged for it. The membership will not renew and ends when the paid period ends. Reason:' : 'Nothing will be charged for it. Reason:', confirmText: 'Void invoice' })
    if (!reason) return
    setBusy(inv._id)
    try { await adminBillingApi.voidInvoice(inv._id, reason); toast.success(`${inv.number} voided.`); load() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  async function runNow() {
    if (!(await confirmDialog({ title: 'Run renewals now?', message: 'This runs the hourly renewal job straight away: renewal invoices, card charges, PayPal payment emails and expiry. Normally you do not need this.', confirmText: 'Run now' }))) return
    setBusy('run')
    try { const c = await adminBillingApi.runRenewals(); toast.success(`Done: ${c.raised} raised, ${c.charged} charged, ${c.failed} failed, ${c.reminded} reminded, ${c.expired} ended.`); load() }
    catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  const t = data?.totals
  return (
    <section className="atq" aria-label="Invoices">
      <div className="abl-head">
        <div>
          <h2 className="atq-title">Invoices &amp; payments</h2>
          {t && <p className="atq-sub">{t.count} paid invoice{t.count === 1 ? '' : 's'} · {money(t.paid)} collected · {money(t.tax)} tax · {money(t.refunded)} refunded</p>}
        </div>
        <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={runNow}>{busy === 'run' ? 'Running…' : 'Run renewals now'}</button>
      </div>
      <div className="apm-filters" role="group" aria-label="Filter invoices">
        {FILTERS.map(([k, label]) => <button key={k || 'all'} type="button" className={`apm-filter${status === k ? ' is-on' : ''}`} aria-pressed={status === k} onClick={() => setStatus(k)}>{label}</button>)}
      </div>
      {!data ? <p className="atq-empty">Loading…</p> : !data.data.length ? <p className="atq-empty">No invoices yet.</p> : (
        <div className="abl-table-wrap">
          <table className="abl-table">
            <thead><tr><th>Invoice</th><th>Agency</th><th>Amount</th><th>Status</th><th>Paid with</th><th></th></tr></thead>
            <tbody>
              {data.data.map(i => (
                <tr key={i._id}>
                  <td><strong>{i.number}</strong><span className="abl-sub">{i.planName || 'Standard Employer Membership'} · {i.kind === 'initial' ? 'First payment' : i.kind === 'upgrade' ? 'Package upgrade' : 'Renewal'} · {fmt(i.paidAt || i.createdAt)}</span>{i.discountCode && <span className="abl-sub">Code {i.discountCode} (−{money(i.discountCents)})</span>}</td>
                  <td>{i.agencyName}{i.payer === 'professional' && <span className="abl-sub">Healthcare professional</span>}</td>
                  <td>{money(i.totalCents)}{i.taxCents ? <span className="abl-sub">incl. {money(i.taxCents)} tax</span> : null}{i.refundedCents ? <span className="abl-sub">−{money(i.refundedCents)} refunded</span> : null}</td>
                  <td><span className={`abl-pill abl-pill--${i.status === 'paid' ? 'on' : 'off'}`}>{STATUS[i.status] || i.status}</span></td>
                  <td>{i.paymentMethod || '—'}</td>
                  <td>
                    <div className="abl-actions">
                      <button type="button" className="btn btn-sm btn-blue-outline" onClick={() => setOpen(open === i._id ? null : i._id)} aria-expanded={open === i._id}>{open === i._id ? 'Hide' : 'Details'}</button>
                      {['paid', 'partially_refunded'].includes(i.status) && <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => refund(i)}>{busy === i._id ? 'Refunding…' : 'Refund'}</button>}
                      {['open', 'uncollectible'].includes(i.status) && <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => markPaid(i)}>Mark paid</button>}
                      {i.status === 'open' && <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => voidIt(i)}>Void</button>}
                      <button type="button" className="btn btn-sm btn-blue-outline" onClick={() => adminBillingApi.invoicePdf(i._id, i.number).catch(e => toast.error(e.message))}>PDF</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {open && (() => {
            const i = data.data.find(x => x._id === open)
            if (!i) return null
            return (
              <div className="apm-detail">
                <p><strong>{i.number}</strong> · period {fmt(i.periodStart)} – {fmt(i.periodEnd)}{i.voidReason ? ` · ${i.voidReason}` : ''}</p>
                {(i.attempts || []).length ? (
                  <ul>{i.attempts.map((x, n) => <li key={n}>{fmt(x.at)} · {x.provider || '—'} · {x.ok ? 'succeeded' : `failed${x.code ? ` (${x.code})` : ''}${x.message ? `: ${x.message}` : ''}`}{x.offSession ? ' · automatic' : ''}</li>)}</ul>
                ) : <p className="abl-sub">No payment attempts yet.</p>}
                {(i.refunds || []).map((r, n) => <p key={n} className="abl-sub">Refund {money(r.amountCents)} on {fmt(r.at)}{r.reason ? ` · ${r.reason}` : ''}</p>)}
              </div>
            )
          })()}
        </div>
      )}
    </section>
  )
}
