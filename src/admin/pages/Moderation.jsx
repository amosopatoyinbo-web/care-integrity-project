import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiFlag, FiAlertOctagon, FiAward, FiFilter, FiEyeOff, FiEye, FiCheckCircle, FiMail, FiExternalLink } from 'react-icons/fi'
import { moderationApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, FilterPill, DataTable, Pager, Drawer, Pill, Modal, fmtDate, fmtDateTime } from '../ui'
import { TextModal } from './Requests'

/* Admin → Reports & Moderation (Phase 4a): user reports ("Report this profile"), accountability reports and
   recognition entries. Hide or restore, resolve with an outcome, email the people involved. */
const REPORT_STATUS = [{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'dismissed', label: 'Dismissed' }, { value: 'all', label: 'All' }]
const SHOW = [{ value: 'active', label: 'Shown to users' }, { value: 'hidden', label: 'Hidden' }, { value: 'all', label: 'All' }]
const ACC_STATUS = { fact_submitted: 'Submitted', evidence_added: 'Evidence added', response_pending: 'Waiting for a response', resolved: 'Resolved', unresolved: 'Unresolved', corrected: 'Corrected' }
const userLink = (p, label) => (p?.userId ? <Link to={`/admin/users/${p.userId}`}>{label || p.name}</Link> : (label || p?.name || '—'))

export default function Moderation() {
  const [tab, setTab] = useState('reports')
  const [sum, setSum] = useState(null)
  const [filter, setFilter] = useState({ reports: 'open', accountability: 'active', recognition: 'active' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(null)
  const loadSum = useCallback(() => moderationApi.summary().then(setSum).catch(() => {}), [])
  const load = useCallback(() => {
    setData(null)
    const q = tab === 'reports' ? { status: filter.reports, page } : { show: filter[tab], page }
    moderationApi[tab](q).then(r => setData({ ...r, tab })).catch(e => toast.error(e.message))
  }, [tab, filter, page])
  useEffect(() => { loadSum() }, [loadSum])
  useEffect(() => { load() }, [load])
  const changed = () => { load(); loadSum() }
  // Rows belong to the tab they were loaded for (switching tabs must not draw old rows with new columns).
  const ready = data?.tab === tab
  const columns = {
    reports: [
      { key: 'createdAt', label: 'Reported', render: r => fmtDate(r.createdAt) },
      { key: 'target', label: 'Reported profile', main: true, render: r => <><strong>{r.target.name}</strong><span className="ad-sub">{r.target.type === 'caregiver' ? 'Healthcare professional' : 'Employer'}</span></> },
      { key: 'reason', label: 'Reason', render: r => r.reasonLabel },
      { key: 'reporter', label: 'Reported by', render: r => <span className="ad-sub">{r.reporter.name} ({r.reporter.role === 'agency' ? 'employer' : 'professional'})</span> },
      { key: 'status', label: 'Status', render: r => <Pill status={r.status === 'open' ? 'pending' : r.status === 'resolved' ? 'active' : 'inactive'}>{r.status === 'open' ? 'Open' : r.status === 'resolved' ? 'Resolved' : 'Dismissed'}</Pill> },
    ],
    accountability: [
      { key: 'createdAt', label: 'Filed', render: r => fmtDate(r.createdAt) },
      { key: 'parties', label: 'Employer → professional', main: true, render: r => <><strong>{r.agency.name} → {r.caregiver.name}</strong><span className="ad-sub">{r.fact.slice(0, 90)}{r.fact.length > 90 ? '…' : ''}</span></> },
      { key: 'status', label: 'Status', render: r => <Pill status={['resolved', 'corrected'].includes(r.status) ? 'active' : 'pending'}>{ACC_STATUS[r.status] || r.status}</Pill> },
      { key: 'shown', label: 'Shown', render: r => (r.hidden ? <Pill status="inactive"><FiEyeOff aria-hidden="true" /> Hidden</Pill> : <Pill status="soft"><FiEye aria-hidden="true" /> Shown</Pill>) },
    ],
    recognition: [
      { key: 'createdAt', label: 'Given', render: r => fmtDate(r.createdAt) },
      { key: 'parties', label: 'Employer → professional', main: true, render: r => <><strong>{r.agency.name} → {r.caregiver.name}</strong><span className="ad-sub">{r.standard}{r.notes ? ` · ${r.notes.slice(0, 80)}` : ''}</span></> },
      { key: 'shown', label: 'Shown', render: r => (r.hidden ? <Pill status="inactive"><FiEyeOff aria-hidden="true" /> Hidden</Pill> : <Pill status="soft"><FiEye aria-hidden="true" /> Shown</Pill>) },
    ],
  }
  return (
    <>
      <PageHeader title="Reports & Moderation" subtitle="Profiles reported by users, accountability reports and recognition entries. Hidden entries disappear from every user-facing page." crumbs={[{ label: 'Operations' }, { label: 'Reports & Moderation' }]} />
      <RequirePerm perm="moderation.manage">
        <div className="ad-card" style={{ marginBottom: 20 }}>
          <Tabs value={tab} onChange={t => { setTab(t); setPage(1) }} tabs={[
            { key: 'reports', label: 'User reports', icon: FiFlag, count: sum?.reportsOpen },
            { key: 'accountability', label: 'Accountability', icon: FiAlertOctagon, count: sum?.accountabilityOpen },
            { key: 'recognition', label: 'Recognition', icon: FiAward, count: sum?.recognition },
          ]} />
        </div>
        <Card flush>
          <div className="ad-filters">
            <FilterPill icon={FiFilter} label={tab === 'reports' ? 'Status' : 'Show'} value={filter[tab]} options={tab === 'reports' ? REPORT_STATUS : SHOW} onChange={v => { setFilter(f => ({ ...f, [tab]: v })); setPage(1) }} />
            {tab !== 'reports' && sum && <span className="ad-sub">{tab === 'accountability' ? sum.accountabilityHidden : sum.recognitionHidden} hidden</span>}
          </div>
          <DataTable rows={ready ? data.data : []} loading={!ready} rowKey={r => r._id} onRowClick={setOpen} empty={tab === 'reports' ? 'No reports here.' : 'Nothing here.'} columns={columns[tab]} />
          {ready && <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} />}
        </Card>
      </RequirePerm>
      {open && <ItemDrawer kind={tab} item={open} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); changed() }} />}
    </>
  )
}

function History({ items }) {
  if (!items?.length) return null
  return (
    <>
      <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}>History</h3>
      <ul className="ad-timeline">{items.map((h, i) => <li key={i}><strong>{h.event}</strong>{h.note && <span className="ad-sub">{h.note}</span>}<time>{fmtDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</time></li>)}</ul>
    </>
  )
}

function ItemDrawer({ kind, item, onClose, onChanged }) {
  const [modal, setModal] = useState(null)
  const isReport = kind === 'reports'
  const closed = isReport ? item.status !== 'open' : !!item.moderation?.resolvedAt
  const ok = msg => { toast.success(msg); setModal(null); onChanged() }
  const who = isReport
    ? [{ value: 'both', label: 'Both: the reporter and the reported profile' }, { value: 'reporter', label: `The reporter (${item.reporter.name})` }, { value: 'target', label: `The reported profile (${item.target.name})` }]
    : [{ value: 'both', label: 'Both parties' }, { value: 'agency', label: `The employer (${item.agency.name})` }, { value: 'caregiver', label: `The professional (${item.caregiver.name})` }]
  return (
    <Drawer title={isReport ? `Report: ${item.target.name}` : kind === 'accountability' ? 'Accountability report' : 'Recognition entry'} subtitle={fmtDateTime(item.createdAt)} onClose={onClose}
      footer={(
        <div className="ad-actions">
          {!isReport && (item.hidden
            ? <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('restore')}><FiEye aria-hidden="true" />Show again</button>
            : <button type="button" className="ad-btn ad-btn--danger-outline" onClick={() => setModal('hide')}><FiEyeOff aria-hidden="true" />Hide from users</button>)}
          {!closed && <button type="button" className="ad-btn ad-btn--green" onClick={() => setModal('resolve')}><FiCheckCircle aria-hidden="true" />{isReport ? 'Close report' : 'Record outcome'}</button>}
          <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('contact')}><FiMail aria-hidden="true" />Email</button>
        </div>
      )}>
      <dl className="ad-dl">
        {isReport ? (
          <>
            <dt>Reported profile</dt><dd>{userLink(item.target)} <span className="ad-sub">{item.target.type === 'caregiver' ? 'Healthcare professional' : 'Employer'}</span>
              {item.target.type === 'caregiver' && <a className="ad-sub" href={`/caregiver/profile?id=${item.target.id}&view=agency`} target="_blank" rel="noopener noreferrer">Public profile <FiExternalLink aria-hidden="true" /></a>}</dd>
            <dt>Reason</dt><dd>{item.reasonLabel}</dd>
            <dt>Details</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{item.details || '—'}</dd>
            <dt>Reported by</dt><dd>{userLink({ userId: item.reporter.userId, name: item.reporter.name })}<span className="ad-sub">{item.reporter.email} · {item.reporter.role === 'agency' ? 'employer' : 'professional'} · never shown to the reported person</span></dd>
            {item.requestId && <><dt>From request</dt><dd className="ad-mono">{item.requestId}</dd></>}
            <dt>Status</dt><dd>{item.status === 'open' ? 'Open' : `${item.status === 'resolved' ? 'Resolved' : 'Dismissed'} on ${fmtDate(item.resolvedAt)} by ${item.resolvedBy}`}</dd>
            {item.outcome && <><dt>Outcome</dt><dd>{item.outcome}{item.note ? <span className="ad-sub">{item.note}</span> : null}</dd></>}
          </>
        ) : (
          <>
            <dt>Employer</dt><dd>{userLink(item.agency)}</dd>
            <dt>Professional</dt><dd>{userLink(item.caregiver)}</dd>
            {kind === 'accountability' ? (
              <>
                <dt>Report</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{item.fact}</dd>
                {item.evidence && <><dt>Evidence</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{item.evidence}</dd></>}
                {item.evidenceLink && <><dt>Evidence link</dt><dd><a href={item.evidenceLink} target="_blank" rel="noopener noreferrer">{item.evidenceLink}</a></dd></>}
                {item.hasEvidenceDoc && <><dt>Evidence file</dt><dd>Attached (open from the parties' records)</dd></>}
                <dt>Status</dt><dd>{ACC_STATUS[item.status] || item.status}{item.outcome ? ` · ${item.outcome}` : ''}</dd>
                <dt>Responses</dt><dd>{item.responses.length ? item.responses.map((x, i) => <p key={i} style={{ margin: '0 0 6px' }}><strong>{x.by === 'agency' ? 'Employer' : 'Professional'}:</strong> {x.text || '—'}</p>) : 'None yet'}</dd>
              </>
            ) : (
              <><dt>Standard</dt><dd>{item.standard}</dd><dt>Notes</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{item.notes || '—'}</dd></>
            )}
            <dt>Shown to users</dt><dd>{item.hidden ? `No, hidden on ${fmtDate(item.moderation?.hiddenAt)} by ${item.moderation?.hiddenBy}${item.moderation?.reason ? `: ${item.moderation.reason}` : ''}` : 'Yes'}</dd>
            {item.moderation?.outcome && <><dt>Team outcome</dt><dd>{item.moderation.outcome}{item.moderation.note ? <span className="ad-sub">{item.moderation.note}</span> : null}</dd></>}
          </>
        )}
      </dl>
      <History items={isReport ? item.history : item.moderation?.history} />
      {modal === 'hide' && <TextModal title="Hide from users" intro="The entry disappears from every user-facing page. You can show it again later." label="Reason (kept in the history)" multiline confirm="Hide" danger
        onClose={() => setModal(null)} onSubmit={reason => moderationApi.hide(kind, item._id, reason).then(() => ok('Hidden from users.'))} />}
      {modal === 'restore' && <TextModal title="Show again" intro="The entry is shown to users again." label="Note (optional)" min={0} confirm="Show again"
        onClose={() => setModal(null)} onSubmit={reason => moderationApi.restore(kind, item._id, reason).then(() => ok('Shown again.'))} />}
      {modal === 'resolve' && <ResolveModal isReport={isReport} onClose={() => setModal(null)} onSubmit={body => moderationApi.resolve(kind, item._id, body).then(() => ok(isReport ? 'Report closed.' : 'Outcome recorded.'))} />}
      {modal === 'contact' && <ContactModal options={who} onClose={() => setModal(null)} onSubmit={body => moderationApi.contact(kind, item._id, body).then(r => ok(`${r.sent} email${r.sent === 1 ? '' : 's'} sent.`))} />}
    </Drawer>
  )
}

function useSubmit(onSubmit) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const run = async body => { setBusy(true); setErr(''); try { await onSubmit(body) } catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy(false) } }
  return { busy, err, run }
}
function ResolveModal({ isReport, onClose, onSubmit }) {
  const [status, setStatus] = useState('resolved')
  const [outcome, setOutcome] = useState('')
  const [note, setNote] = useState('')
  const s = useSubmit(onSubmit)
  return (
    <Modal title={isReport ? 'Close this report' : 'Record the outcome'} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Back</button><button type="button" className="ad-btn ad-btn--primary" disabled={s.busy || outcome.trim().length < 2} onClick={() => s.run({ outcome: outcome.trim(), note: note.trim(), ...(isReport ? { status } : {}) })}>{s.busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="ad-form">
        {isReport && (
          <div className="ad-field"><span className="ad-label">Result</span>
            <div className="ad-tabs ad-tabs--pills" role="radiogroup">
              {[['resolved', 'Action taken'], ['dismissed', 'No action needed']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={status === v} className={`ad-tab${status === v ? ' is-active' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}
            </div>
          </div>
        )}
        <div className="ad-field"><label className="ad-label" htmlFor="rm-o">Outcome</label><input id="rm-o" className="ad-input" maxLength={200} value={outcome} onChange={e => setOutcome(e.target.value)} placeholder={isReport ? 'e.g. Profile suspended pending ID check' : 'e.g. Both sides agreed a correction'} /></div>
        <div className="ad-field"><label className="ad-label" htmlFor="rm-n">Internal note (optional)</label><textarea id="rm-n" className="ad-textarea" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></div>
        {s.err && <span className="ad-error" role="alert">{s.err}</span>}
      </div>
    </Modal>
  )
}
function ContactModal({ options, onClose, onSubmit }) {
  const [to, setTo] = useState(options[0].value)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const s = useSubmit(onSubmit)
  return (
    <Modal title="Email the people involved" onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Back</button><button type="button" className="ad-btn ad-btn--primary" disabled={s.busy || subject.trim().length < 3 || message.trim().length < 10} onClick={() => s.run({ to, subject: subject.trim(), message: message.trim() })}>{s.busy ? 'Sending…' : 'Send email'}</button></>}>
      <div className="ad-form">
        <div className="ad-field"><label className="ad-label" htmlFor="cm-to">To</label><select id="cm-to" className="ad-select" value={to} onChange={e => setTo(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        <div className="ad-field"><label className="ad-label" htmlFor="cm-s">Subject</label><input id="cm-s" className="ad-input" maxLength={120} value={subject} onChange={e => setSubject(e.target.value)} /></div>
        <div className="ad-field"><label className="ad-label" htmlFor="cm-m">Message</label><textarea id="cm-m" className="ad-textarea" rows={7} maxLength={4000} value={message} onChange={e => setMessage(e.target.value)} /><span className="ad-hint">Sent from The Care Integrity Project team. A reporter's identity is never shared with the reported person.</span></div>
        {s.err && <span className="ad-error" role="alert">{s.err}</span>}
      </div>
    </Modal>
  )
}
