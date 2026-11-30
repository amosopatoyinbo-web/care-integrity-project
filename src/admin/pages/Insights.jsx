import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiDollarSign, FiTrendingUp, FiUsers, FiRepeat, FiRotateCcw, FiAlertTriangle, FiPercent, FiGift, FiDownload, FiRefreshCw, FiCalendar, FiClock, FiUserPlus } from 'react-icons/fi'
import { analyticsApi, adminMembershipApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Kpi, Card, Tabs, BarLineChart, Donut, BarList, Sparkline, DataTable, Empty, money, num, fmtDate, FilterPill } from '../ui'

/* Sales insights and user / hiring analytics. */
const iso = d => d.toISOString().slice(0, 10)
const RANGES = [
  { value: '30', label: 'Last 30 days' }, { value: 'month', label: 'This month' }, { value: '90', label: 'Last 90 days' },
  { value: 'year', label: 'This year' }, { value: '365', label: 'Last 12 months' }, { value: 'custom', label: 'Custom range' },
]
function rangeDates(r, custom) {
  const now = new Date()
  if (r === 'custom') return custom
  if (r === 'month') return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) }
  if (r === 'year') return { from: iso(new Date(now.getFullYear(), 0, 1)), to: iso(now) }
  return { from: iso(new Date(now - Number(r) * 86400000)), to: iso(now) }
}
const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : null)
const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }

export default function Insights() {
  const { can } = useAdmin()
  const [tab, setTab] = useState('sales')
  return (
    <>
      <PageHeader title="Sales Insights" subtitle="Revenue, memberships, payments and growth." crumbs={[{ label: 'Insights' }]} />
      <RequirePerm perm="analytics.view">
        <div className="ad-card" style={{ marginBottom: 20 }}><Tabs value={tab} onChange={setTab} tabs={[{ key: 'sales', label: 'Sales', icon: FiDollarSign }, { key: 'users', label: 'Users & hiring', icon: FiUsers }]} /></div>
        {tab === 'sales' ? <Sales canManage={can('billing.manage')} /> : <UsersInsights />}
      </RequirePerm>
    </>
  )
}

function Sales({ canManage }) {
  const [range, setRange] = useState('30')
  const [custom, setCustom] = useState({ from: iso(new Date(Date.now() - 30 * 86400000)), to: iso(new Date()) })
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => { setD(null); analyticsApi.sales(rangeDates(range, custom)).then(setD).catch(e => toast.error(e.message)) }, [range, custom])
  useEffect(() => { load() }, [load])

  async function retry(f) {
    if (!(await confirmDialog({ title: `Retry the payment of ${f.agency}?`, message: `The saved card is charged ${money(f.totalCents)} now (PayPal members get a payment email).`, confirmText: 'Retry now' }))) return
    setBusy(f.id)
    try { await adminMembershipApi.retry(f.agencyId); toast.success('Payment retried.'); load() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  function exportCsv() {
    const k = d.kpis
    const rows = [['Metric', 'This period', 'Previous period'],
      ['Gross revenue', money(k.grossCents), money(k.prev.grossCents)], ['Refunds', money(k.refundsCents), money(k.prev.refundsCents)], ['Net revenue', money(k.netCents), money(k.prev.netCents)],
      ['Tax collected', money(k.taxCents), money(k.prev.taxCents)], ['Invoices paid', k.invoicesPaid, k.prev.invoicesPaid], ['New subscribers', k.newSubscribers, k.prev.newSubscribers],
      ['Cancellations', k.cancellations, k.prev.cancellations], ['Failed payment attempts', k.failedPayments, k.prev.failedPayments],
      [], ['MRR', money(k.mrrCents)], ['ARR', money(k.arrCents)], ['Paying members', k.payingMembers], ['Churn %', k.churnPct],
      [], ['Month', 'Revenue', 'Refunds', 'New subscribers'], ...d.series.map(s => [s.month, money(s.revenueCents), money(s.refundsCents), s.newSubscribers]),
      [], ['Top agencies', 'Revenue', 'Invoices'], ...d.topAgencies.map(t => [t.name, money(t.totalCents), t.invoices])]
    const blob = new Blob(['\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `sales-insights-${rangeDates(range, custom).from}-to-${rangeDates(range, custom).to}.csv` })
    document.body.appendChild(a); a.click(); a.remove()
  }

  const k = d?.kpis
  return (
    <>
      <div className="ad-card" style={{ marginBottom: 20 }}>
        <div className="ad-filters" style={{ borderBottom: 'none' }}>
          <FilterPill icon={FiCalendar} label="Date range" value={range} options={RANGES} onChange={setRange} />
          {range === 'custom' && (
            <>
              <input type="date" className="ad-input" style={{ width: 'auto' }} value={custom.from} max={custom.to} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} aria-label="From" />
              <input type="date" className="ad-input" style={{ width: 'auto' }} value={custom.to} min={custom.from} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} aria-label="To" />
            </>
          )}
          {d && <span className="ad-hint">Compared with {fmtDate(d.range.prevFrom)} – {fmtDate(d.range.prevTo)}</span>}
          <div className="ad-filters__right">
            <button type="button" className="ad-btn ad-btn--outline" onClick={load}><FiRefreshCw aria-hidden="true" />Refresh</button>
            <button type="button" className="ad-btn ad-btn--outline" disabled={!d} onClick={exportCsv}><FiDownload aria-hidden="true" />Export</button>
          </div>
        </div>
      </div>
      {!d ? <div className="ad-grid ad-grid--kpi">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 140 }} />)}</div> : (
        <>
          <div className="ad-grid ad-grid--kpi">
            <Kpi icon={FiDollarSign} color="blue" label="Net revenue" value={money(k.netCents)} delta={pct(k.netCents, k.prev.netCents)} sub={`${money(k.grossCents)} gross · ${money(k.refundsCents)} refunded`} />
            <Kpi icon={FiTrendingUp} color="green" label="Monthly recurring revenue" value={money(k.mrrCents, { whole: true })} sub={`${money(k.arrCents, { whole: true })} a year (ARR)`} />
            <Kpi icon={FiUsers} color="purple" label="Paying members" value={num(k.payingMembers)} sub={`${money(k.arpuCents)} average per member`} />
            <Kpi icon={FiUserPlus} color="pink" label="New subscribers" value={num(k.newSubscribers)} delta={pct(k.newSubscribers, k.prev.newSubscribers)} />
            <Kpi icon={FiRepeat} color="orange" label="Churn" value={`${k.churnPct}%`} sub={`${num(k.cancellations)} cancelled or ended in this period`} />
            <Kpi icon={FiAlertTriangle} color="red" label="At risk (payment due)" value={money(k.atRiskCents)} sub={`${num(k.inGrace)} in the grace period · ${num(k.failedPayments)} failed attempts`} />
            <Kpi icon={FiPercent} color="gold" label="Tax collected" value={money(k.taxCents)} delta={pct(k.taxCents, k.prev.taxCents)} />
            <Kpi icon={FiGift} color="aqua" label="Founding → Standard" value={`${k.foundingConversionPct}%`} sub={`${k.foundingConverted} of ${k.foundingActivated} Founding agencies now pay`} />
          </div>

          <div className="ad-grid ad-grid--main ad-mt">
            <Card title="Earnings" subtitle="Revenue and refunds per month, with month-on-month growth">
              <BarLineChart data={d.series.map(s => ({ label: s.month, revenue: s.revenueCents, refunds: s.refundsCents, growth: s.growthPct }))}
                bars={[{ key: 'revenue', label: 'Revenue', color: '#0F4C81' }, { key: 'refunds', label: 'Refunds', color: '#C2417A' }]}
                line={{ key: 'growth', label: 'Growth', color: '#2EAF8F' }} format={(v, axis) => money(v, { whole: !!axis })} />
            </Card>
            <Card title="Payment methods" subtitle="Revenue in the selected period">
              {d.byProvider.length ? <Donut items={d.byProvider.map(p => ({ label: p.provider === 'stripe' ? 'Card (Stripe)' : p.provider === 'paypal' ? 'PayPal' : 'Other', value: p.totalCents, color: p.provider === 'stripe' ? '#0F4C81' : p.provider === 'paypal' ? '#E8891A' : '#999' }))} format={v => money(v, { whole: true })} label="Revenue by payment method" /> : <Empty>No payments in this period.</Empty>}
            </Card>
          </div>

          <div className="ad-grid ad-grid--3 ad-mt">
            <Card title="Revenue by place" subtitle="From billing addresses">
              {d.byRegion.length ? <BarList items={d.byRegion.map(r => ({ label: r.place, value: r.totalCents, right: `${money(r.totalCents)} · ${r.invoices} invoice${r.invoices === 1 ? '' : 's'}` }))} /> : <Empty>No payments in this period.</Empty>}
            </Card>
            <Card title="Sales funnel">
              <BarList items={d.funnel.map((f, i) => ({ label: f.step, value: f.n, color: ['#0F4C81', '#1A6DB5', '#2EAF8F', '#6A4FC7', '#E8891A'][i] }))} max={Math.max(1, d.funnel[0].n)} />
            </Card>
            <Card title="This period">
              <div className="ad-mini"><div><div className="ad-mini__label">Invoices paid</div><div className="ad-mini__value">{num(k.invoicesPaid)}</div></div><Sparkline values={d.daily.map(x => x.invoices)} color="#0F4C81" /></div>
              <div className="ad-mini"><div><div className="ad-mini__label">Average invoice</div><div className="ad-mini__value">{money(k.avgInvoiceCents)}</div></div><Sparkline values={d.daily.map(x => x.revenueCents / Math.max(1, x.invoices))} color="#C2417A" /></div>
              <div className="ad-mini"><div><div className="ad-mini__label">Revenue per day</div><div className="ad-mini__value">{money(k.grossCents / Math.max(1, d.daily.length || 1), { whole: true })}</div></div><Sparkline values={d.daily.map(x => x.revenueCents)} color="#2EAF8F" /></div>
              <div className="ad-mini"><div><div className="ad-mini__label">Renewals in the next 7 days</div><div className="ad-mini__value">{num(d.upcomingRenewals.length)}</div></div><Sparkline values={d.upcomingRenewals.map(r => r.amountCents)} color="#E8891A" /></div>
            </Card>
          </div>

          <div className="ad-grid ad-grid--2 ad-mt">
            <Card title="Failed payments" subtitle="Renewals waiting for payment" flush>
              <DataTable rows={d.failedPayments} rowKey={r => r.id} empty="No failed payments."
                columns={[
                  { key: 'agency', label: 'Agency', main: true, render: r => <><strong>{r.agency}</strong><span className="ad-sub">{r.number} · {r.attempts} failed attempt{r.attempts === 1 ? '' : 's'}</span></> },
                  { key: 'amount', label: 'Amount', render: r => money(r.totalCents) },
                  { key: 'err', label: 'Last error', render: r => <span className="ad-sub">{r.lastError || '—'}</span> },
                  { key: 'act', label: '', render: r => canManage ? <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={busy === r.id} onClick={() => retry(r)}><FiRotateCcw aria-hidden="true" />Retry</button> : null },
                ]} />
            </Card>
            <Card title="Upcoming renewals" subtitle="Next 7 days" flush>
              <DataTable rows={d.upcomingRenewals} rowKey={r => String(r.agencyId)} empty="No renewals in the next 7 days."
                columns={[
                  { key: 'agency', label: 'Agency', main: true, render: r => <strong>{r.agency}</strong> },
                  { key: 'on', label: 'Renews on', render: r => <><FiClock aria-hidden="true" /> {fmtDate(r.on)}</> },
                  { key: 'amt', label: 'Amount', render: r => money(r.amountCents) },
                  { key: 'via', label: 'Method', render: r => (r.provider === 'paypal' ? 'PayPal' : r.provider === 'stripe' ? 'Card' : '—') },
                ]} />
            </Card>
          </div>

          <div className="ad-grid ad-grid--2 ad-mt">
            <Card title="Top agencies by revenue" subtitle="All time, after refunds" flush>
              <DataTable rows={d.topAgencies} rowKey={r => String(r.agencyId)} empty="No paying agencies yet."
                columns={[
                  { key: 'name', label: 'Agency', main: true, render: r => <strong>{r.name}</strong> },
                  { key: 'total', label: 'Revenue', render: r => money(r.totalCents) },
                  { key: 'n', label: 'Invoices', render: r => num(r.invoices) },
                  { key: 'last', label: 'Last paid', render: r => fmtDate(r.lastPaid) },
                ]} />
            </Card>
            <Card title="Recent payments" flush actions={<Link to="/admin/billing" className="ad-btn ad-btn--ghost ad-btn--sm">All invoices</Link>}>
              <DataTable rows={d.recentPayments} rowKey={r => r.id} empty="No payments yet."
                columns={[
                  { key: 'n', label: 'Invoice', main: true, render: r => <><strong>{r.number}</strong><span className="ad-sub">{r.agency}</span></> },
                  { key: 'amt', label: 'Amount', render: r => money(r.totalCents) },
                  { key: 'm', label: 'Paid with', render: r => r.method || '—' },
                  { key: 'd', label: 'Date', render: r => fmtDate(r.paidAt) },
                ]} />
            </Card>
          </div>
        </>
      )}
    </>
  )
}

function UsersInsights() {
  const [d, setD] = useState(null)
  useEffect(() => { analyticsApi.users().then(setD).catch(e => toast.error(e.message)) }, [])
  if (!d) return <div className="ad-grid ad-grid--2">{[0, 1, 2, 3].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 240 }} />)}</div>
  const pc = d.profileCompletion
  const st = r => d.statuses[r] || {}
  return (
    <>
      <div className="ad-grid ad-grid--main">
        <Card title="Sign-ups" subtitle="New accounts per month">
          <BarLineChart data={d.signups.map(s => ({ label: s.month, professionals: s.professionals, employers: s.employers }))} bars={[{ key: 'professionals', label: 'Professionals', color: '#0F4C81' }, { key: 'employers', label: 'Employers', color: '#C2417A' }]} />
        </Card>
        <Card title="Account status">
          <Donut items={[
            { label: 'Professionals active', value: st('caregiver').active || 0, color: '#0F4C81' },
            { label: 'Employers active', value: st('agency').active || 0, color: '#C2417A' },
            { label: 'Suspended', value: (st('caregiver').suspended || 0) + (st('agency').suspended || 0), color: '#E8891A' },
            { label: 'Deleted (restorable)', value: (st('caregiver').deleted || 0) + (st('agency').deleted || 0), color: '#D64545' },
          ]} label="Accounts by status" />
        </Card>
      </div>
      <div className="ad-grid ad-grid--3 ad-mt">
        <Card title="Hiring funnel" subtitle={d.avgDaysToHire !== null ? `Average ${d.avgDaysToHire} days from request to hire` : 'No hires yet'}>
          <BarList items={d.hiringFunnel.map((f, i) => ({ label: f.step, value: f.n, color: ['#0F4C81', '#1A6DB5', '#6A4FC7', '#E8891A', '#2EAF8F'][i] }))} max={Math.max(1, d.hiringFunnel[0].n)} />
        </Card>
        <Card title="Professional profiles" subtitle={`${num(pc.professionals)} profiles`}>
          <BarList format={v => `${v}%`} max={100} items={[
            { label: 'With a photo', value: pc.withPhoto }, { label: 'With a bio', value: pc.withBio },
            { label: 'With credentials', value: pc.withCredentials }, { label: 'With employment history', value: pc.withEmployment }, { label: 'With a ZIP code (radius search)', value: pc.withZip },
          ]} />
        </Card>
        <Card title="Where users are">
          <h3 style={{ fontSize: '0.85rem', margin: '0 0 10px' }}>Professionals</h3>
          {d.areas.professionals.length ? <BarList items={d.areas.professionals.map(a => ({ label: a.place, value: a.n }))} /> : <Empty>No data.</Empty>}
          <h3 style={{ fontSize: '0.85rem', margin: '18px 0 10px' }}>Employers</h3>
          {d.areas.employers.length ? <BarList items={d.areas.employers.map(a => ({ label: a.place, value: a.n, color: '#C2417A' }))} /> : <Empty>No data.</Empty>}
        </Card>
      </div>
    </>
  )
}
