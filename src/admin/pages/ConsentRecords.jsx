import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiDownload, FiX } from 'react-icons/fi'
import { adminReportsApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, SearchBox, DataTable, Pager, Drawer, Alert, fmtDateTime } from '../ui'

/* Admin → Consent Records (Phase 5a): what each member agreed to at checkout, with the exact wording,
   document versions, time, IP address and browser. Read-only; records are never edited. */
export default function ConsentRecords() {
  const [q, setQ] = useState({ q: '', from: '', to: '', page: 1 })
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const filter = { q: q.q, from: q.from, to: q.to }
  const load = useCallback(() => { if (q.from && q.to && q.from > q.to) return; setData(null); adminReportsApi.consents(q).then(setData).catch(e => toast.error(e.message)) }, [q])
  useEffect(() => { load() }, [load])
  const set = patch => setQ(x => ({ ...x, ...patch, page: 1 }))
  const badRange = q.from && q.to && q.from > q.to
  async function exportCsv() {
    setBusy(true)
    try { await adminReportsApi.consentsCsv(Object.fromEntries(Object.entries(filter).filter(([, v]) => v))); toast.success('Download started.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <>
      <PageHeader title="Consent Records" subtitle="What each member agreed to when they chose a membership: the exact wording, the document versions, the time, IP address and browser." crumbs={[{ label: 'System' }, { label: 'Consent Records' }]}
        actions={<button type="button" className="ad-btn ad-btn--outline" disabled={busy || !data || !data.total || badRange} onClick={exportCsv}><FiDownload aria-hidden="true" />{busy ? 'Preparing…' : 'Export CSV'}</button>} />
      <RequirePerm perm={['content.legal', 'billing.view']}>
        <Card flush>
          <div className="ad-filters">
            <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search email, employer or professional name" />
            <label className="ad-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>From<input type="date" className="ad-input" style={{ width: 'auto' }} value={q.from} max={q.to || undefined} onChange={e => set({ from: e.target.value })} aria-label="From date" /></label>
            <label className="ad-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>To<input type="date" className="ad-input" style={{ width: 'auto' }} value={q.to} min={q.from || undefined} onChange={e => set({ to: e.target.value })} aria-label="To date" /></label>
            {(q.q || q.from || q.to) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', from: '', to: '' })}><FiX aria-hidden="true" />Clear</button>}
          </div>
          {badRange ? <div style={{ padding: 16 }}><Alert kind="warning">The start date must be on or before the end date.</Alert></div> : (
            <>
              <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} onRowClick={r => setOpen(r)} empty="No consent records match."
                columns={[
                  { key: 'at', label: 'Agreed', render: r => fmtDateTime(r.at) },
                  { key: 'email', label: 'Member', main: true, render: r => <><strong>{r.who || r.email || 'Deleted account'}</strong><span className="ad-sub">{r.email} · {r.type}</span></> },
                  { key: 'plan', label: 'Package', render: r => r.plan || '—' },
                  { key: 'documents', label: 'Documents', render: r => <span className="ad-sub">{r.documents || '—'}</span> },
                ]} />
              {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
            </>
          )}
        </Card>
        <p className="ad-hint" style={{ marginTop: 10 }}>Exports are recorded in the Audit Log. Changing a document on Legal Pages creates a new version; older records keep the version that was agreed.</p>
      </RequirePerm>
      {open && (
        <Drawer title={open.who || open.email || 'Consent record'} subtitle={`${open.type} · ${fmtDateTime(open.at)}`} onClose={() => setOpen(null)}>
          <dl className="ad-dl">
            <dt>Email</dt><dd>{open.userId ? <Link to={`/admin/users/${open.userId}`}>{open.email || 'Open account'}</Link> : open.email || '—'}</dd>
            <dt>Package</dt><dd>{open.plan || '—'}</dd>
            <dt>Purpose</dt><dd>{open.purpose || '—'}</dd>
            <dt>Documents</dt><dd>{open.documents || '—'}</dd>
            <dt>IP address</dt><dd className="ad-mono">{open.ip || '—'}</dd>
            <dt>Browser</dt><dd className="ad-sub" style={{ wordBreak: 'break-word' }}>{open.userAgent || '—'}</dd>
          </dl>
          <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}>Wording agreed</h3>
          <blockquote style={{ margin: 0, padding: '12px 14px', borderLeft: '3px solid var(--ad-primary)', background: 'var(--ad-primary-soft)', borderRadius: 6, whiteSpace: 'pre-wrap' }}>{open.text || '—'}</blockquote>
        </Drawer>
      )}
    </>
  )
}
