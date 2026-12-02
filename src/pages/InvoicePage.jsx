import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { auth, billingApi } from '../lib/api'
import { money } from '../components/billing/money'
import { countryName } from '../constants/regions'
import './InvoicePage.css'

/* Invoice / receipt (printable) for an employer or (Phase 3b) a healthcare professional. */
const back = () => `/${auth.getUser()?.role === 'caregiver' ? 'caregiver' : 'agency'}/dashboard?tab=membership`
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '')
const STATUS = { open: 'Payment due', paid: 'Paid', uncollectible: 'Unpaid', void: 'Cancelled', refunded: 'Refunded', partially_refunded: 'Partly refunded' }

export default function InvoicePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [inv, setInv] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const role = auth.getUser()?.role
    if (role !== 'agency' && role !== 'caregiver') { navigate('/agency/login', { replace: true }); return }
    billingApi.invoice(id).then(setInv).catch(e => setError(e.message || 'Invoice not found.'))
  }, [id, navigate])

  if (error) return <main className="inv-page"><div className="inv"><p role="alert">{error}</p><Link to={back()}>Back to Membership</Link></div></main>
  if (!inv) return <main className="inv-page"><div className="inv"><p>Loading…</p></div></main>
  const d = inv.billingDetails || {}
  return (
    <main className="inv-page">
      <div className="inv-actions">
        <Link to={back()} className="btn btn-blue-outline">← Membership</Link>
        <button type="button" className="btn btn-blue" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
      <article className="inv" aria-label={`Invoice ${inv.number}`}>
        <header className="inv-head">
          <div>
            <img src="/Main Logo.png" alt="The Care Integrity Project" className="inv-logo" />
            <p className="inv-from">
              {inv.seller?.name || 'The Care Integrity Project'}<br />{inv.seller ? inv.seller.website : 'www.thecareintegrityproject.com'}
              {inv.seller?.address && <><br />{inv.seller.address}</>}
              {(inv.seller?.email || inv.seller?.phone) && <><br />{[inv.seller.email, inv.seller.phone].filter(Boolean).join(' · ')}</>}
              {inv.seller?.taxId && <><br />Tax ID: {inv.seller.taxId}</>}
            </p>
          </div>
          <div className="inv-meta">
            <h1>{inv.status === 'paid' || inv.status?.includes('refund') ? 'Receipt' : 'Invoice'}</h1>
            <p><strong>{inv.number}</strong></p>
            <p>Date: {fmt(inv.paidAt || inv.createdAt)}</p>
            <p className={`inv-status inv-status--${inv.status}`}>{STATUS[inv.status] || inv.status}</p>
          </div>
        </header>
        <section className="inv-to">
          <h2>Billed to</h2>
          <p>
            {d.legalName || inv.agencyName}<br />
            {d.line1}{d.line2 ? <>, {d.line2}</> : null}<br />
            {[d.city, d.region, d.postalCode].filter(Boolean).join(', ')}<br />
            {d.country ? countryName(d.country) : null}
            {d.taxId ? <><br />Tax ID: {d.taxId}</> : null}
          </p>
        </section>
        <table className="inv-table">
          <thead><tr><th>Description</th><th>Period</th><th className="num">Amount</th></tr></thead>
          <tbody>
            <tr><td>{inv.description}</td><td>{fmt(inv.periodStart)} – {fmt(inv.periodEnd)}</td><td className="num">{money(inv.discountCents > 0 ? inv.listPriceCents : inv.tax?.inclusive ? inv.totalCents : inv.subtotalCents)}</td></tr>
          </tbody>
          <tfoot>
            {inv.discountCents > 0 && <tr><td colSpan="2">Discount{inv.discountCode ? ` (${inv.discountCode})` : ''}</td><td className="num">−{money(inv.discountCents)}</td></tr>}
            {!inv.tax?.inclusive && <tr><td colSpan="2">Subtotal</td><td className="num">{money(inv.subtotalCents)}</td></tr>}
            {(inv.tax?.lines || []).map(l => <tr key={l.name}><td colSpan="2">{l.name} ({l.rate}%){inv.tax.inclusive ? ' included' : ''}</td><td className="num">{money(l.amountCents)}</td></tr>)}
            {(inv.tax?.exemptions || []).map(e => <tr key={e.name}><td colSpan="2">{e.name}: {e.reason}</td><td className="num">{money(0)}</td></tr>)}
            <tr className="inv-total"><td colSpan="2">Total (USD)</td><td className="num">{money(inv.totalCents)}</td></tr>
            {inv.refundedCents > 0 && <tr><td colSpan="2">Refunded</td><td className="num">−{money(inv.refundedCents)}</td></tr>}
          </tfoot>
        </table>
        {inv.paidAt && <p className="inv-paid">Paid on {fmt(inv.paidAt)} with {inv.paymentMethod}.</p>}
        {(inv.refunds || []).map((r, i) => <p key={i} className="inv-paid">Refund of {money(r.amountCents)} on {fmt(r.at)}.</p>)}
        <p className="inv-foot">Questions about this invoice? See our <Link to="/refund-policy">Refund Policy</Link> or contact us.</p>
      </article>
    </main>
  )
}
