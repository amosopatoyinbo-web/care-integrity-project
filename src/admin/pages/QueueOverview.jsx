import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiInbox, FiAlertTriangle, FiUser, FiArrowRight, FiSend, FiSave } from 'react-icons/fi'
import { queuesApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, Pill, Empty, num } from '../ui'
import QueueTools from '../../components/admin/QueueTools'

/* Admin → Review queues overview (Phase 4a): waiting and overdue items per queue, assignment, overdue hours. */
const REVIEW_PERMS = ['reviews.accounts', 'reviews.credentials', 'reviews.employment', 'reviews.documents', 'reviews.hiring']

export default function QueueOverview() {
  const [d, setD] = useState(null)
  const [settings, setSettings] = useState(null)
  const [hours, setHours] = useState({})
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => queuesApi.overview().then(setD).catch(e => toast.error(e.message)), [])
  useEffect(() => { load(); queuesApi.settings().then(s => { setSettings(s); setHours(Object.fromEntries(Object.entries(s.sla).map(([k, v]) => [k, String(v)]))) }).catch(() => {}) }, [load])
  async function save() {
    const sla = {}
    for (const [k, v] of Object.entries(hours)) { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 720) { toast.error('Hours must be whole numbers from 1 to 720.'); return } sla[k] = n }
    setBusy(true)
    try { const s = await queuesApi.saveSettings(sla); setSettings(x => ({ ...x, ...s })); toast.success('Overdue hours saved.'); load() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  async function digest() {
    if (!(await confirmDialog({ title: 'Send the overdue email now?', message: 'The admin team and each assigned staff member get the list of their overdue items.', confirmText: 'Send now' }))) return
    try { const r = await queuesApi.runDigest(); toast.success(r.overdue ? `${r.overdue} overdue item${r.overdue === 1 ? '' : 's'}; ${r.sent} email${r.sent === 1 ? '' : 's'} sent.` : 'Nothing is overdue. No email sent.') } catch (e) { toast.error(e.message) }
  }
  const queues = d ? Object.entries(d.queues) : []
  return (
    <>
      <PageHeader title="Review queue overview" subtitle="What is waiting in each review queue, what is overdue, and who it is assigned to. Overdue items are emailed every morning to the admin team and the assigned staff." crumbs={[{ label: 'Review queues' }, { label: 'Overview' }]} />
      <RequirePerm perm={REVIEW_PERMS}>
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiInbox} color="blue" label="Waiting" value={d ? num(d.totals.waiting) : '—'} sub="in the queues you review" />
          <Kpi icon={FiAlertTriangle} color="red" label="Overdue" value={d ? num(d.totals.overdue) : '—'} sub="waiting longer than the set hours" />
          <Kpi icon={FiUser} color="green" label="Assigned to you" value={d ? num(d.totals.mine) : '—'} sub="still waiting" />
        </div>
        {!d ? <div className="ad-grid ad-grid--3">{[0, 1, 2].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 220 }} />)}</div> : (
          <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
            {queues.map(([key, q]) => (
              <div key={key} className="ad-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }} data-ui={`admin.queue.${key}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                  <strong style={{ fontFamily: 'var(--font-heading)' }}>{q.label}</strong>
                  <span className="ad-sub" style={{ display: 'inline' }}>overdue after {q.hours} h</span>
                </div>
                <div className="ad-actions">
                  <Pill status="soft">{num(q.waiting)} waiting</Pill>
                  {q.overdue > 0 ? <Pill status="inactive"><FiAlertTriangle aria-hidden="true" /> {num(q.overdue)} overdue</Pill> : <Pill status="soft-green">None overdue</Pill>}
                  {q.unassigned > 0 && <Pill status="pending">{num(q.unassigned)} not assigned</Pill>}
                  {q.mine > 0 && <Pill status="active">{num(q.mine)} yours</Pill>}
                </div>
                {q.items.length === 0 ? <Empty>Nothing waiting.</Empty> : (
                  <ul className="ad-list" style={{ margin: 0 }}>
                    {q.items.slice(0, 5).map(i => (
                      <li key={i.itemId} style={{ display: 'block' }}>
                        <span className="ad-list__main"><strong>{i.label}</strong></span>
                        <QueueTools queue={key} itemId={i.itemId} since={i.since} onChange={load} />
                      </li>
                    ))}
                  </ul>
                )}
                {q.items.length > 5 && <span className="ad-sub">and {q.items.length - 5} more</span>}
                <Link to={q.path} className="ad-btn ad-btn--outline ad-btn--sm" style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>Open the queue <FiArrowRight aria-hidden="true" /></Link>
              </div>
            ))}
          </div>
        )}
        {settings?.canEdit && (
          <div style={{ marginTop: 20 }}>
            <Card title="Overdue rules" subtitle="Hours an item may wait before it is marked overdue. Only a Super Admin can change these."
              actions={<button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={digest}><FiSend aria-hidden="true" />Send overdue email now</button>}>
              <div className="ad-form">
                <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
                  {Object.entries(settings.queues).map(([k, q]) => (
                    <div key={k} className="ad-field">
                      <label className="ad-label" htmlFor={`sla-${k}`}>{q.label}</label>
                      <input id={`sla-${k}`} type="number" min={1} max={720} className="ad-input" value={hours[k] || ''} onChange={e => setHours(h => ({ ...h, [k]: e.target.value }))} />
                      <span className="ad-hint">Default {q.defaultHours} hours</span>
                    </div>
                  ))}
                </div>
                <div><button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : 'Save hours'}</button></div>
              </div>
            </Card>
          </div>
        )}
      </RequirePerm>
    </>
  )
}
