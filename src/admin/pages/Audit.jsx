import { useCallback, useEffect, useState } from 'react'
import { FiUser, FiTag, FiCalendar, FiDownload, FiX } from 'react-icons/fi'
import { auditApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, SearchBox, FilterPill, DataTable, Pager, Drawer, Pill, fmtDateTime } from '../ui'

/* Audit log: every admin action and security event (read only). */
const AREA = { user: 'Users', users: 'Users', staff: 'Staff', role: 'Roles', auth: 'Sign-in', membership: 'Memberships', settings: 'Settings', api: 'Other changes', audit: 'Audit' }
const DAYS = [{ value: '', label: 'Any time' }, { value: '1', label: 'Last 24 hours' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]
const json = v => (v === undefined || v === null ? '—' : JSON.stringify(v, null, 2))

export default function Audit() {
  const [q, setQ] = useState({ q: '', actor: '', action: '', days: '', page: 1 })
  const [facets, setFacets] = useState({ actors: [], actions: [] })
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(null)
  const params = useCallback(() => ({ q: q.q, actor: q.actor, action: q.action, from: q.days ? new Date(Date.now() - Number(q.days) * 86400000).toISOString().slice(0, 10) : undefined }), [q])
  useEffect(() => { auditApi.facets().then(setFacets).catch(() => {}) }, [])
  useEffect(() => { setData(null); auditApi.list({ ...params(), page: q.page }).then(setData).catch(e => toast.error(e.message)) }, [q, params])
  const set = patch => setQ(x => ({ ...x, ...patch, page: patch.page || 1 }))
  return (
    <>
      <PageHeader title="Audit Log" subtitle="A read-only record of every admin action and security event. Entries are kept for 2 years." crumbs={[{ label: 'Settings' }, { label: 'Audit Log' }]} />
      <RequirePerm perm="audit.view">
        <Card flush>
          <div className="ad-filters">
            <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search actions, users, emails" />
            <FilterPill icon={FiUser} label="Staff member" value={q.actor} options={[{ value: '', label: 'Everyone' }, ...facets.actors.map(a => ({ value: a.id, label: a.name }))]} onChange={v => set({ actor: v })} />
            <FilterPill icon={FiTag} label="Area" value={q.action} options={[{ value: '', label: 'All areas' }, ...facets.actions.map(a => ({ value: a, label: AREA[a] || a }))]} onChange={v => set({ action: v })} />
            <FilterPill icon={FiCalendar} label="Date" value={q.days} options={DAYS} onChange={v => set({ days: v })} />
            {(q.q || q.actor || q.action || q.days) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', actor: '', action: '', days: '' })}><FiX aria-hidden="true" />Clear</button>}
            <div className="ad-filters__right"><button type="button" className="ad-btn ad-btn--outline" onClick={() => auditApi.export(params()).catch(e => toast.error(e.message))}><FiDownload aria-hidden="true" />Export</button></div>
          </div>
          <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} onRowClick={setOpen} empty="No entries match."
            columns={[
              { key: 'at', label: 'When', render: r => fmtDateTime(r.at) },
              { key: 'who', label: 'Who', render: r => <><strong>{r.actorName || r.actorEmail || 'System'}</strong>{r.actorRole && <span className="ad-sub">{r.actorRole}</span>}</> },
              { key: 'what', label: 'Action', main: true, render: r => <><span>{r.summary || r.action}</span>{r.reason && <span className="ad-sub">Reason: {r.reason}</span>}</> },
              { key: 'area', label: 'Area', render: r => <Pill status="soft">{AREA[r.action.split('.')[0]] || r.action.split('.')[0]}</Pill> },
              { key: 'target', label: 'Record', render: r => <span className="ad-sub">{r.targetLabel || r.targetType || '—'}</span> },
            ]} />
          {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
        </Card>
      </RequirePerm>
      {open && (
        <Drawer title="Audit entry" subtitle={fmtDateTime(open.at)} onClose={() => setOpen(null)}>
          <dl className="ad-dl">
            <dt>Action</dt><dd>{open.summary || open.action}</dd>
            <dt>Code</dt><dd className="ad-mono">{open.action}</dd>
            <dt>By</dt><dd>{open.actorName || '—'} {open.actorEmail && `(${open.actorEmail})`}</dd>
            <dt>Role</dt><dd>{open.actorRole || '—'}</dd>
            <dt>Record</dt><dd>{open.targetType || '—'} {open.targetLabel && `· ${open.targetLabel}`}</dd>
            <dt>Reason</dt><dd>{open.reason || '—'}</dd>
            <dt>IP address</dt><dd>{open.ip || '—'}</dd>
            {open.path && <><dt>Request</dt><dd className="ad-mono">{open.method} {open.path}</dd></>}
          </dl>
          <h3 style={{ fontSize: '0.9rem', margin: '18px 0 8px' }}>Before</h3>
          <pre className="ad-secret" style={{ textAlign: 'left', fontSize: '0.78rem', letterSpacing: 0, whiteSpace: 'pre-wrap' }}>{json(open.before)}</pre>
          <h3 style={{ fontSize: '0.9rem', margin: '18px 0 8px' }}>After</h3>
          <pre className="ad-secret" style={{ textAlign: 'left', fontSize: '0.78rem', letterSpacing: 0, whiteSpace: 'pre-wrap' }}>{json(open.after)}</pre>
        </Drawer>
      )}
    </>
  )
}
