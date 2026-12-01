import { useCallback, useEffect, useState } from 'react'
import { adminBillingApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import { money } from '../billing/money'

/* Admin: tax collected per place and tax line for a date range (paid invoices). CSV for the accountant. */
const iso = d => d.toISOString().slice(0, 10)
export default function AdminTaxReport() {
  const now = new Date()
  const [q, setQ] = useState({ from: iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)), to: iso(now) })
  const [data, setData] = useState(null)
  const load = useCallback(() => { setData(null); adminBillingApi.taxReport(q).then(setData).catch(e => toast.error(e.message)) }, [q])
  useEffect(() => { load() }, [load])
  const t = data?.totals
  return (
    <section className="atq" aria-label="Tax report">
      <div className="abl-head">
        <div>
          <h2 className="atq-title">Tax report</h2>
          <p className="atq-sub">Tax collected on paid invoices, by place and tax rule. Dates are payment dates.</p>
        </div>
        <div className="abl-actions">
          <input type="date" className="abl-input" style={{ width: 'auto' }} value={q.from} max={q.to} onChange={e => setQ(x => ({ ...x, from: e.target.value }))} aria-label="From" />
          <input type="date" className="abl-input" style={{ width: 'auto' }} value={q.to} min={q.from} onChange={e => setQ(x => ({ ...x, to: e.target.value }))} aria-label="To" />
          <button type="button" className="btn btn-sm btn-blue-outline" disabled={!data} onClick={() => adminBillingApi.taxReportCsv(q).catch(e => toast.error(e.message))}>Download CSV</button>
        </div>
      </div>
      {!data ? <p className="atq-empty">Loading…</p> : (
        <>
          <div className="abl-counts">
            <span><strong>{t.invoices}</strong> paid invoices</span>
            <span><strong>{money(t.salesCents)}</strong> taxable sales</span>
            <span><strong>{money(t.taxCents)}</strong> tax collected</span>
            <span><strong>{money(t.refundedCents)}</strong> refunded on these invoices</span>
          </div>
          {!data.rows.length ? <p className="atq-empty">No paid invoices in this period.</p> : (
            <div className="abl-table-wrap">
              <table className="abl-table">
                <thead><tr><th>Place</th><th>Tax</th><th>Invoices</th><th>Taxable sales</th><th>Tax collected</th></tr></thead>
                <tbody>
                  {data.rows.map((r, i) => (
                    <tr key={i}>
                      <td>{[r.region, r.country].filter(Boolean).join(', ')}</td>
                      <td>{r.tax}{r.rate !== null && r.tax !== 'No tax' ? ` (${r.rate}%)` : ''}</td>
                      <td>{r.invoices}</td>
                      <td>{money(r.salesCents)}</td>
                      <td>{money(r.taxCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
