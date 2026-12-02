import { useCallback, useEffect, useState } from 'react'
import { FiFilter, FiTag, FiCalendar, FiX, FiRefreshCw, FiLock, FiCheckCircle, FiAlertTriangle, FiSend, FiMail } from 'react-icons/fi'
import { adminEmailApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, SearchBox, FilterPill, DataTable, Pager, Drawer, Pill, Alert, fmtDateTime, num } from '../ui'
import './comms.css'

/* Admin → Email Log (Phase 4b): every email the platform sent in the last 90 days. */
export const EMAIL_STATUS = { sent: ['Sent', 'soft'], delivered: ['Delivered', 'active'], delayed: ['Delayed', 'pending'], failed: ['Failed', 'inactive'], bounced: ['Bounced', 'inactive'], complained: ['Marked as spam', 'inactive'] }
const STATUS_OPTIONS = [{ value: '', label: 'Any status' }, { value: 'problems', label: 'Problems (failed, bounced, spam)' }, ...Object.entries(EMAIL_STATUS).map(([value, [label]]) => ({ value, label }))]
const DAYS = [{ value: '', label: 'Last 90 days' }, { value: '1', label: 'Last 24 hours' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]

export default function EmailLog() {
  const [q, setQ] = useState({ q: '', type: '', status: '', days: '', page: 1 })
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(() => { setData(null); adminEmailApi.log(q).then(setData).catch(e => toast.error(e.message)) }, [q])
  useEffect(() => { load() }, [load])
  const set = patch => setQ(x => ({ ...x, ...patch, page: patch.page || 1 }))
  const s7 = data?.last7Days || {}
  return (
    <>
      <PageHeader title="Email Log" subtitle="Every email the platform sent, kept for 90 days. Security emails (sign-in codes, password resets, staff login details) are listed without their content." crumbs={[{ label: 'Communication' }, { label: 'Email Log' }]} />
      <RequirePerm perm="comms.log">
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiSend} color="blue" label="Sent (7 days)" value={data ? num(Object.values(s7).reduce((a, b) => a + b, 0)) : '—'} sub="all emails" />
          <Kpi icon={FiCheckCircle} color="green" label="Delivered" value={data ? num(s7.delivered || 0) : '—'} sub="confirmed by the email provider" />
          <Kpi icon={FiAlertTriangle} color="red" label="Problems" value={data ? num((s7.failed || 0) + (s7.bounced || 0) + (s7.complained || 0)) : '—'} sub="failed, bounced or marked as spam" />
        </div>
        <Card flush>
          <div className="ad-filters">
            <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search recipient or subject" />
            <FilterPill icon={FiFilter} label="Status" value={q.status} options={STATUS_OPTIONS} onChange={v => set({ status: v })} />
            <FilterPill icon={FiTag} label="Type" value={q.type} options={[{ value: '', label: 'All types' }, ...(data?.types || []).map(t => ({ value: t.key, label: t.label }))]} onChange={v => set({ type: v })} />
            <FilterPill icon={FiCalendar} label="Date" value={q.days} options={DAYS} onChange={v => set({ days: v })} />
            {(q.q || q.type || q.status || q.days) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', type: '', status: '', days: '' })}><FiX aria-hidden="true" />Clear</button>}
          </div>
          <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} onRowClick={r => setOpen(r._id)} empty="No emails match."
            columns={[
              { key: 'createdAt', label: 'Sent', render: r => fmtDateTime(r.createdAt) },
              { key: 'to', label: 'To', main: true, render: r => <strong>{r.to}</strong> },
              { key: 'subject', label: 'Subject', render: r => <>{r.sensitive && <FiLock aria-label="Security email" style={{ marginRight: 4, verticalAlign: -2 }} />}{r.subject}<span className="ad-sub">{r.typeLabel}</span></> },
              { key: 'status', label: 'Status', render: r => <Pill status={(EMAIL_STATUS[r.status] || [])[1] || 'soft'}>{(EMAIL_STATUS[r.status] || [r.status])[0]}</Pill> },
            ]} />
          {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
        </Card>
        {data && <p className="ad-hint" style={{ marginTop: 10 }}>"Delivered", "Bounced" and "Marked as spam" come from the email provider's webhook. Without it, emails show as Sent or Failed only.</p>}
      </RequirePerm>
      {open && <EntryDrawer id={open} onClose={() => setOpen(null)} onResent={load} />}
    </>
  )
}

function EntryDrawer({ id, onClose, onResent }) {
  const [e, setE] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { adminEmailApi.logEntry(id).then(setE).catch(err => { toast.error(err.message); onClose() }) }, [id, onClose])
  async function resend() {
    if (!(await confirmDialog({ title: 'Resend this email?', message: `The same email is sent to ${e.to} again.`, confirmText: 'Resend' }))) return
    setBusy(true)
    try { await adminEmailApi.resend(id); toast.success('Email resent.'); onResent(); onClose() } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }
  return (
    <Drawer title={e?.subject || 'Email'} subtitle={e ? `${e.typeLabel} · ${fmtDateTime(e.createdAt)}` : ''} onClose={onClose}
      footer={e?.canResend && <button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={resend}><FiRefreshCw aria-hidden="true" />Resend</button>}>
      {!e ? <div className="ad-skel" style={{ height: 240 }} /> : (
        <>
          <dl className="ad-dl">
            <dt>To</dt><dd>{e.to}</dd>
            <dt>Status</dt><dd><Pill status={(EMAIL_STATUS[e.status] || [])[1] || 'soft'}>{(EMAIL_STATUS[e.status] || [e.status])[0]}</Pill></dd>
            {e.error && <><dt>Error</dt><dd style={{ color: 'var(--ad-red)' }}>{e.error}</dd></>}
            {e.replyTo && <><dt>Reply-to</dt><dd>{e.replyTo}</dd></>}
            {e.providerId && <><dt>Provider id</dt><dd className="ad-mono">{e.providerId}</dd></>}
            {(e.events || []).length > 0 && <><dt>Events</dt><dd>{e.events.map((x, i) => <span key={i} className="ad-sub">{fmtDateTime(x.at)} · {x.type.replace('email.', '').replace('_', ' ')}</span>)}</dd></>}
            {e.resendOf && <><dt>Resend of</dt><dd className="ad-mono">{e.resendOf}</dd></>}
          </dl>
          <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}><FiMail aria-hidden="true" /> Email</h3>
          {e.sensitive ? <Alert kind="info"><FiLock aria-hidden="true" /> Security email: the content is not stored, so it cannot be shown or resent. The user can ask for a new code.</Alert>
            : e.html ? <iframe title="Email content" srcDoc={e.html} sandbox="" className="ad-email-frame" /> : <Alert kind="info">The content of this email was not kept.</Alert>}
        </>
      )}
    </Drawer>
  )
}
