import { useEffect, useMemo, useState } from 'react'
import { FiDownload, FiEye, FiUsers, FiCreditCard, FiDollarSign, FiBriefcase, FiFileText } from 'react-icons/fi'
import { adminReportsApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, DataTable, Alert, Empty, num } from '../ui'

/* Admin → Reports & Exports (Phase 5a): run a report for a date range, preview it, download it as CSV.
   Each report needs its own permission, so the list only shows what this admin may run. */
const GROUP_ICONS = { Users: FiUsers, Memberships: FiCreditCard, Money: FiDollarSign, Hiring: FiBriefcase }
const GROUP_ORDER = ['Users', 'Memberships', 'Money', 'Hiring']
const iso = d => d.toISOString().slice(0, 10)
const daysAgo = n => iso(new Date(Date.now() - n * 86400000))
const PRESETS = [
  { label: 'Last 7 days', from: () => daysAgo(6) },
  { label: 'Last 30 days', from: () => daysAgo(29) },
  { label: 'Last 90 days', from: () => daysAgo(89) },
  { label: 'This year', from: () => `${new Date().getFullYear()}-01-01` },
]

export default function ReportsExports() {
  const [list, setList] = useState(null)
  const [key, setKey] = useState('')
  const [range, setRange] = useState({ from: daysAgo(29), to: iso(new Date()) })
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState('')
  useEffect(() => { adminReportsApi.list().then(r => { setList(r.reports); if (r.reports[0]) setKey(r.reports[0].key) }).catch(e => { toast.error(e.message); setList([]) }) }, [])
  const report = list?.find(r => r.key === key)
  const groups = useMemo(() => GROUP_ORDER.map(g => ({ g, items: (list || []).filter(r => r.group === g) })).filter(x => x.items.length), [list])
  const badRange = report?.range && (!range.from || !range.to || range.from > range.to)
  const q = report?.range ? range : { to: iso(new Date()) }
  function pick(k) { setKey(k); setPreview(null) }
  async function run() {
    setBusy('preview')
    try { setPreview(await adminReportsApi.run(key, q)) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function download() {
    setBusy('csv')
    try { await (report.key === 'tax' ? adminReportsApi.taxCsv(range) : adminReportsApi.download(key, q)); toast.success('Download started.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  return (
    <>
      <PageHeader title="Reports & Exports" subtitle="Download platform data as CSV files that open in Excel, Numbers or Google Sheets." crumbs={[{ label: 'System' }, { label: 'Reports & Exports' }]} />
      <RequirePerm perm={['users.export', 'billing.view', 'analytics.view']}>
        {list && list.length === 0 ? <Card><Empty icon={FiFileText}>Your role cannot run any reports.</Empty></Card> : (
          <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
            <Card title="Choose a report" flush>
              {!list ? <div className="ad-skel" style={{ height: 320, margin: 16 }} /> : groups.map(({ g, items }) => {
                const Icon = GROUP_ICONS[g] || FiFileText
                return (
                  <fieldset key={g} style={{ border: 0, margin: 0, padding: '12px 18px' }}>
                    <legend className="ad-label" style={{ padding: 0, marginBottom: 6 }}><Icon aria-hidden="true" style={{ verticalAlign: -2, marginRight: 6 }} />{g}</legend>
                    {items.map(r => (
                      <label key={r.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', cursor: 'pointer' }}>
                        <input type="radio" name="report" value={r.key} checked={key === r.key} onChange={() => pick(r.key)} style={{ marginTop: 3 }} />
                        <span>{r.label}<span className="ad-sub">{r.range ? 'For a date range' : 'As of today'}</span></span>
                      </label>
                    ))}
                  </fieldset>
                )
              })}
            </Card>
            <Card title={report ? report.label : 'Report'} subtitle={report ? (report.range ? 'Choose the dates to include.' : 'This report shows the current state, so it has no date range.') : ''}
              footer={report && <span className="ad-actions">
                {report.key !== 'tax' && <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy || badRange} onClick={run}><FiEye aria-hidden="true" />{busy === 'preview' ? 'Loading…' : 'Preview'}</button>}
                <button type="button" className="ad-btn ad-btn--primary" disabled={!!busy || badRange} onClick={download}><FiDownload aria-hidden="true" />{busy === 'csv' ? 'Preparing…' : 'Download CSV'}</button>
              </span>}>
              {!report ? <div className="ad-skel" style={{ height: 120 }} /> : (
                <>
                  {report.range && (
                    <>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <div className="ad-field" style={{ flex: '1 1 140px' }}><label className="ad-label" htmlFor="rp-from">From</label><input id="rp-from" type="date" className="ad-input" value={range.from} max={range.to} onChange={e => { setRange(r => ({ ...r, from: e.target.value })); setPreview(null) }} /></div>
                        <div className="ad-field" style={{ flex: '1 1 140px' }}><label className="ad-label" htmlFor="rp-to">To</label><input id="rp-to" type="date" className="ad-input" value={range.to} min={range.from} onChange={e => { setRange(r => ({ ...r, to: e.target.value })); setPreview(null) }} /></div>
                      </div>
                      <div className="ad-actions" style={{ flexWrap: 'wrap', marginTop: 4 }}>
                        {PRESETS.map(p => <button key={p.label} type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => { setRange({ from: p.from(), to: iso(new Date()) }); setPreview(null) }}>{p.label}</button>)}
                      </div>
                      {badRange && <p className="ad-hint" style={{ color: 'var(--ad-red)' }}>The start date must be on or before the end date.</p>}
                    </>
                  )}
                  {report.columns && <p className="ad-hint" style={{ marginTop: 12 }}>Columns: {report.columns.join(', ')}.</p>}
                  {report.key === 'tax' && <p className="ad-hint" style={{ marginTop: 12 }}>The full tax view is on Billing & Memberships. This downloads the same CSV.</p>}
                </>
              )}
            </Card>
          </div>
        )}
        {preview && (
          <div style={{ marginTop: 20 }}>
            <Card title={`Preview: ${preview.label}`} subtitle={`${num(preview.total)} row${preview.total === 1 ? '' : 's'}${preview.total > preview.rows.length ? `, first ${preview.rows.length} shown. Download the CSV for all rows.` : '.'}`} flush>
              <DataTable rows={preview.rows.map((r, i) => ({ _i: i, r }))} rowKey={x => x._i} empty="No data for this range."
                columns={preview.columns.map((c, ci) => ({ key: `c${ci}`, label: c, main: ci === 0, render: x => (x.r[ci] === null || x.r[ci] === undefined || x.r[ci] === '' ? <span className="ad-sub">—</span> : String(x.r[ci])) }))} />
            </Card>
          </div>
        )}
        <div style={{ marginTop: 16 }}><Alert kind="info">Every download is recorded in the Audit Log. Files may contain personal information: store them securely and delete them when no longer needed.</Alert></div>
      </RequirePerm>
    </>
  )
}
