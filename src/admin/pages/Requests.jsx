import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiLayers, FiCalendar, FiX, FiCheckCircle, FiClock, FiSend, FiAward, FiXCircle, FiLink, FiRefreshCw, FiExternalLink, FiVideo } from 'react-icons/fi'
import { adminRequestsApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, SearchBox, FilterPill, DataTable, Pager, Drawer, Pill, Modal, Alert, fmtDate, fmtDateTime, num } from '../ui'

/* Admin → Interview Requests & Hires (Phase 4a): every request, its timeline, and team actions. */
export const STAGE_LABEL = {
  pending: 'Waiting for reply', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn', scheduled: 'Interview scheduled',
  offer: 'Offer sent', offer_accepted: 'Offer accepted', offer_declined: 'Offer declined', hire_review: 'Hire under review',
  hired: 'Hired', completed: 'Completed', not_selected: 'Not selected', cancelled: 'Cancelled',
}
const STAGE_PILL = { pending: 'pending', accepted: 'soft', scheduled: 'soft', offer: 'pending', offer_accepted: 'soft-green', hire_review: 'pending', hired: 'active', completed: 'active', declined: 'inactive', withdrawn: 'inactive', offer_declined: 'inactive', not_selected: 'inactive', cancelled: 'inactive' }
const DAYS = [{ value: '', label: 'Any time' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last 12 months' }]

export default function Requests() {
  const [q, setQ] = useState({ q: '', stage: '', days: '', page: 1 })
  const [data, setData] = useState(null)
  const [stats, setStats] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(() => {
    setData(null)
    adminRequestsApi.list({ q: q.q, stage: q.stage, from: q.days ? new Date(Date.now() - Number(q.days) * 86400000).toISOString().slice(0, 10) : undefined, page: q.page }).then(setData).catch(e => toast.error(e.message))
  }, [q])
  useEffect(() => { load() }, [load])
  useEffect(() => { adminRequestsApi.stats(90).then(setStats).catch(() => {}) }, [])
  const set = patch => setQ(x => ({ ...x, ...patch, page: patch.page || 1 }))
  const stageOptions = [{ value: '', label: 'All stages' }, ...Object.entries(STAGE_LABEL).map(([value, label]) => ({ value, label: `${label}${data?.stages?.[value] ? ` (${data.stages[value]})` : ''}` }))]
  return (
    <>
      <PageHeader title="Interview Requests & Hires" subtitle="Every interview request between employers and healthcare professionals, from the first message to the hire." crumbs={[{ label: 'Operations' }, { label: 'Interview Requests' }]} />
      <RequirePerm perm={['requests.view', 'requests.manage']}>
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiCheckCircle} color="green" label="Acceptance rate" value={stats?.acceptanceRatePct === null || !stats ? '—' : `${stats.acceptanceRatePct}%`} sub={stats ? `${num(stats.answered)} answered of ${num(stats.requests)} · last 90 days` : ' '} />
          <Kpi icon={FiClock} color="blue" label="Time to interview" value={stats?.avgDaysToInterview ? `${stats.avgDaysToInterview} days` : '—'} sub={stats ? `${num(stats.interviews)} interviews scheduled` : ' '} />
          <Kpi icon={FiSend} color="orange" label="Offers" value={stats ? num(stats.offersSent) : '—'} sub={stats ? `${num(stats.offersAccepted)} accepted · ${num(stats.offersDeclined)} declined` : ' '} />
          <Kpi icon={FiAward} color="purple" label="Hires" value={stats ? num(stats.hires) : '—'} sub={stats?.avgDaysToHire ? `${stats.avgDaysToHire} days from request to hire on average` : ' '} />
        </div>
        <Card flush>
          <div className="ad-filters">
            <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search employer or professional" />
            <FilterPill icon={FiLayers} label="Stage" value={q.stage} options={stageOptions} onChange={v => set({ stage: v })} />
            <FilterPill icon={FiCalendar} label="Requested" value={q.days} options={DAYS} onChange={v => set({ days: v })} />
            {(q.q || q.stage || q.days) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', stage: '', days: '' })}><FiX aria-hidden="true" />Clear</button>}
          </div>
          <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} onRowClick={r => setOpen(r._id)} empty="No interview requests match."
            columns={[
              { key: 'createdAt', label: 'Requested', render: r => fmtDate(r.createdAt) },
              { key: 'agency', label: 'Employer', main: true, render: r => <strong>{r.agency.name}</strong> },
              { key: 'caregiver', label: 'Professional', render: r => r.caregiver.name },
              { key: 'stage', label: 'Stage', render: r => <Pill status={STAGE_PILL[r.stage] || 'soft'}>{STAGE_LABEL[r.stage] || r.status}</Pill> },
              { key: 'scheduledAt', label: 'Interview', render: r => (r.scheduledAt ? fmtDateTime(r.scheduledAt) : <span className="ad-sub">—</span>) },
              { key: 'updatedAt', label: 'Last change', render: r => <span className="ad-sub">{fmtDate(r.updatedAt)}</span> },
            ]} />
          {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
        </Card>
      </RequirePerm>
      {open && <RequestDrawer id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </>
  )
}

function RequestDrawer({ id, onClose, onChanged }) {
  const { can } = useAdmin()
  const manage = can('requests.manage')
  const [d, setD] = useState(null)
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => adminRequestsApi.get(id).then(setD).catch(e => { toast.error(e.message); onClose() }), [id, onClose])
  useEffect(() => { load() }, [load])
  const done = msg => { toast.success(msg); setModal(null); load(); onChanged() }
  async function createMeet() {
    if (!(await confirmDialog({ title: 'Create a Google Meet link?', message: `A calendar event with a Meet link is created for ${fmtDateTime(d.scheduledAt)}. The employer gets a Google invite${d.meetLink ? ' and the link replaces the current one' : ''}. The professional is ${d.caregiverConfirmed ? 'invited and emailed the link' : 'given the link once they confirm the time'}.`, confirmText: 'Create Meet link' }))) return
    setBusy(true)
    try { await adminRequestsApi.googleMeet(id); done('Google Meet link created.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  async function resend() {
    if (!(await confirmDialog({ title: 'Resend the notification?', message: 'The email for the current stage is sent again.', confirmText: 'Resend' }))) return
    setBusy(true)
    try { const r = await adminRequestsApi.resend(id); done(`Resent: ${r.label}.`) } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Drawer title={d ? `${d.agency.name} → ${d.caregiver.name}` : 'Interview request'} subtitle={d ? `Requested ${fmtDateTime(d.createdAt)}` : ''} onClose={onClose}
      footer={d && manage && (
        <div className="ad-actions">
          {d.canCancel && <button type="button" className="ad-btn ad-btn--danger-outline" onClick={() => setModal('cancel')}><FiXCircle aria-hidden="true" />Cancel request</button>}
          {d.canCreateMeet && <button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={createMeet}><FiVideo aria-hidden="true" />Create Google Meet link</button>}
          {d.canCancel && <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('link')}><FiLink aria-hidden="true" />Fix meeting link</button>}
          {d.resendable && <button type="button" className="ad-btn ad-btn--outline" disabled={busy} onClick={resend}><FiRefreshCw aria-hidden="true" />Resend notification</button>}
        </div>
      )}>
      {!d ? <div className="ad-skel" style={{ height: 240 }} /> : (
        <>
          <div className="ad-actions" style={{ marginBottom: 14 }}><Pill status={STAGE_PILL[d.stage] || 'soft'}>{STAGE_LABEL[d.stage] || d.status}</Pill></div>
          <dl className="ad-dl">
            <dt>Employer</dt><dd>{d.agency.userId ? <Link to={`/admin/users/${d.agency.userId}`}>{d.agency.name}</Link> : d.agency.name}{d.agency.email && <span className="ad-sub">{d.agency.email}</span>}</dd>
            <dt>Professional</dt><dd>{d.caregiver.userId ? <Link to={`/admin/users/${d.caregiver.userId}`}>{d.caregiver.name}</Link> : d.caregiver.name}{d.caregiver.email && <span className="ad-sub">{d.caregiver.email}</span>}</dd>
            <dt>Reason</dt><dd>{d.reason}{d.contactPerson ? ` · contact: ${d.contactPerson}` : ''}</dd>
            {d.message && <><dt>Message</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{d.message}</dd></>}
            {d.scheduledAt && <><dt>Interview</dt><dd>{fmtDateTime(d.scheduledAt)}</dd></>}
            {d.meetLink && <><dt>Meeting link</dt><dd><a href={d.meetLink} target="_blank" rel="noopener noreferrer">{d.meetLink} <FiExternalLink aria-hidden="true" /></a><span className="ad-sub">{d.meetLinkSource === 'google' ? 'Google Meet (calendar invite sent)' : 'Added by hand'}</span></dd></>}
            {d.scheduledAt && !d.meetLink && d.status === 'scheduled' && <><dt>Meeting link</dt><dd><span className="ad-sub">{d.google?.connected ? 'None yet. Create a Google Meet link below.' : 'None. Google is not connected (see Integrations); the employer can add a link.'}</span></dd></>}
            {d.offer?.role && <><dt>Offer</dt><dd>{d.offer.role}{d.offer.payRate ? ` · $${d.offer.payRate} / ${d.offer.payUnit || 'hour'}` : ''}{d.offer.startDate ? ` · starts ${fmtDate(d.offer.startDate)}` : ''}</dd></>}
          </dl>
          <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}>Timeline</h3>
          <ul className="ad-timeline">
            {d.timeline.map((t, i) => (
              <li key={i}><strong>{t.event.replace(/(\d{4}-\d{2}-\d{2}T[\d:.]+Z)/, m => fmtDateTime(m))}</strong>{t.note && <span className="ad-sub" style={{ whiteSpace: 'pre-wrap' }}>{t.note}</span>}{t.at && <time>{fmtDateTime(t.at)}</time>}</li>
            ))}
          </ul>
          {!manage && <Alert kind="info">Your role can view requests but not change them.</Alert>}
        </>
      )}
      {modal === 'cancel' && <TextModal title="Cancel this interview request" intro="Both the employer and the professional are emailed with your reason. This cannot be undone." label="Reason (sent to both sides)" multiline confirm="Cancel request" danger
        onClose={() => setModal(null)} onSubmit={reason => adminRequestsApi.cancel(id, reason).then(() => done('Request cancelled. Both sides were emailed.'))} />}
      {modal === 'link' && <TextModal title="Fix the meeting link" intro={d?.scheduledAt ? 'The professional is emailed the new link.' : 'The link is saved on the request.'} label="Meeting link (https://…)" initial={d?.meetLink || ''} confirm="Save link"
        onClose={() => setModal(null)} onSubmit={link => adminRequestsApi.setLink(id, link).then(() => done('Meeting link saved.'))} />}
    </Drawer>
  )
}

/* One-field modal (reason, link). onSubmit returns a promise; errors stay in the modal. */
export function TextModal({ title, intro, label, initial = '', confirm, danger, multiline, onClose, onSubmit, min = 3 }) {
  const [v, setV] = useState(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true); setErr('')
    try { await onSubmit(v.trim()) } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title={title} onClose={onClose} footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Back</button><button type="button" className={`ad-btn ${danger ? 'ad-btn--danger' : 'ad-btn--primary'}`} disabled={busy || v.trim().length < min} onClick={go}>{busy ? 'Saving…' : confirm}</button></>}>
      <div className="ad-form">
        {intro && <p className="ad-hint" style={{ margin: 0 }}>{intro}</p>}
        <div className="ad-field">
          <label className="ad-label" htmlFor="tm-v">{label}</label>
          {multiline ? <textarea id="tm-v" className="ad-textarea" value={v} maxLength={1000} onChange={e => setV(e.target.value)} /> : <input id="tm-v" className="ad-input" value={v} maxLength={500} onChange={e => setV(e.target.value)} />}
          {err && <span className="ad-error" role="alert">{err}</span>}
        </div>
      </div>
    </Modal>
  )
}
