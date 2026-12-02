import { useCallback, useEffect, useState } from 'react'
import { FiPlus, FiEdit2, FiStopCircle, FiTrash2, FiInfo, FiAlertTriangle } from 'react-icons/fi'
import { adminAnnouncementsApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, DataTable, Pill, Modal, Tabs, fmtDateTime } from '../ui'
import '../../components/AnnouncementBanner.css'

/* Admin → Announcements (Phase 4a): a banner on the professional and/or employer dashboards. */
const AUD = { professional: 'Healthcare professionals', employer: 'Employers', both: 'Everyone' }
const STATE = { active: ['Showing now', 'active'], scheduled: ['Scheduled', 'pending'], past: ['Ended', 'inactive'] }
const local = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16) }

export default function Announcements() {
  const [data, setData] = useState(null)
  const [tab, setTab] = useState('current')
  const [edit, setEdit] = useState(null)
  const load = useCallback(() => adminAnnouncementsApi.list().then(setData).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const rows = (data?.data || []).filter(a => (tab === 'current' ? a.state !== 'past' : a.state === 'past'))
  async function end(a) {
    if (!(await confirmDialog({ title: 'End this announcement now?', message: 'It disappears from dashboards straight away.', confirmText: 'End now' }))) return
    try { await adminAnnouncementsApi.end(a._id); toast.success('Announcement ended.'); load() } catch (e) { toast.error(e.message) }
  }
  async function remove(a) {
    if (!(await confirmDialog({ title: 'Delete this announcement?', message: 'It is removed for good. This cannot be undone.', confirmText: 'Delete' }))) return
    try { await adminAnnouncementsApi.remove(a._id); toast.success('Announcement deleted.'); load() } catch (e) { toast.error(e.message) }
  }
  return (
    <>
      <PageHeader title="Announcements" subtitle="A banner at the top of the professional and employer dashboards, for example scheduled maintenance." crumbs={[{ label: 'Operations' }, { label: 'Announcements' }]}
        actions={<button type="button" className="ad-btn ad-btn--primary" onClick={() => setEdit({})}><FiPlus aria-hidden="true" />New announcement</button>} />
      <RequirePerm perm="comms.announcements">
        <div className="ad-card" style={{ marginBottom: 20 }}>
          <Tabs value={tab} onChange={setTab} tabs={[{ key: 'current', label: 'Showing and scheduled', count: data ? data.counts.active + data.counts.scheduled : undefined }, { key: 'past', label: 'Past', count: data?.counts.past }]} />
        </div>
        <Card flush>
          <DataTable rows={rows} loading={!data} rowKey={r => r._id} empty={tab === 'current' ? 'No announcements are showing or scheduled.' : 'No past announcements.'}
            columns={[
              { key: 'message', label: 'Message', main: true, render: a => <><span style={{ display: 'inline-flex', gap: 6, alignItems: 'flex-start' }}>{a.style === 'warning' ? <FiAlertTriangle aria-hidden="true" style={{ color: 'var(--ad-orange)', marginTop: 3 }} /> : <FiInfo aria-hidden="true" style={{ color: 'var(--ad-primary)', marginTop: 3 }} />}<strong>{a.message}</strong></span>{a.linkUrl && <span className="ad-sub">Link: {a.linkText || a.linkUrl}</span>}</> },
              { key: 'audience', label: 'Shown to', render: a => AUD[a.audience] },
              { key: 'when', label: 'When', render: a => <span className="ad-sub">{fmtDateTime(a.startsAt)} → {a.endedAt ? `ended ${fmtDateTime(a.endedAt)}` : a.endsAt ? fmtDateTime(a.endsAt) : 'until ended'}</span> },
              { key: 'state', label: 'Status', render: a => <Pill status={STATE[a.state][1]}>{STATE[a.state][0]}</Pill> },
              { key: 'act', label: '', render: a => (
                <div className="ad-actions" onClick={e => e.stopPropagation()}>
                  <button type="button" className="ad-btn ad-btn--icon" aria-label="Edit" onClick={() => setEdit(a)}><FiEdit2 /></button>
                  {a.state !== 'past' && <button type="button" className="ad-btn ad-btn--icon" aria-label="End now" onClick={() => end(a)}><FiStopCircle /></button>}
                  <button type="button" className="ad-btn ad-btn--icon is-danger" aria-label="Delete" onClick={() => remove(a)}><FiTrash2 /></button>
                </div>
              ) },
            ]} />
        </Card>
      </RequirePerm>
      {edit && <EditModal a={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function EditModal({ a, onClose, onSaved }) {
  const isNew = !a._id
  const [f, setF] = useState(() => ({ message: a.message || '', linkUrl: a.linkUrl || '', linkText: a.linkText || '', style: a.style || 'info', audience: a.audience || 'both', startsAt: local(a.startsAt || new Date()), endsAt: local(a.endsAt) }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = patch => setF(x => ({ ...x, ...patch }))
  async function save() {
    setBusy(true); setErr('')
    const body = { ...f, startsAt: new Date(f.startsAt).toISOString(), endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : '' }
    try { await (isNew ? adminAnnouncementsApi.create(body) : adminAnnouncementsApi.update(a._id, body)); toast.success(isNew ? 'Announcement saved.' : 'Announcement updated.'); onSaved() }
    catch (e) { setErr(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  return (
    <Modal size="lg" title={isNew ? 'New announcement' : 'Edit announcement'} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || f.message.trim().length < 5 || !f.startsAt} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="ad-form">
        <div className="ad-field"><label className="ad-label" htmlFor="an-m">Message</label><textarea id="an-m" className="ad-textarea" maxLength={500} value={f.message} onChange={e => set({ message: e.target.value })} placeholder="e.g. Scheduled maintenance on Sunday from 2am to 3am (ET). The site may be unavailable." /><span className="ad-hint">{f.message.length}/500</span></div>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="an-l">Link (optional)</label><input id="an-l" className="ad-input" value={f.linkUrl} onChange={e => set({ linkUrl: e.target.value })} placeholder="https://… or /pricing" /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="an-lt">Link text</label><input id="an-lt" className="ad-input" maxLength={60} value={f.linkText} onChange={e => set({ linkText: e.target.value })} placeholder="Learn more" /></div>
        </div>
        <div className="ad-form-row">
          <div className="ad-field"><span className="ad-label">Style</span>
            <div className="ad-tabs ad-tabs--pills" role="radiogroup">{[['info', 'Information', FiInfo], ['warning', 'Warning', FiAlertTriangle]].map(([v, l, I]) => <button key={v} type="button" role="radio" aria-checked={f.style === v} className={`ad-tab${f.style === v ? ' is-active' : ''}`} onClick={() => set({ style: v })}><I aria-hidden="true" />{l}</button>)}</div>
          </div>
          <div className="ad-field"><label className="ad-label" htmlFor="an-a">Shown to</label><select id="an-a" className="ad-select" value={f.audience} onChange={e => set({ audience: e.target.value })}>{Object.entries(AUD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="an-s">Starts</label><input id="an-s" type="datetime-local" className="ad-input" value={f.startsAt} onChange={e => set({ startsAt: e.target.value })} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="an-e">Ends (optional)</label><input id="an-e" type="datetime-local" className="ad-input" value={f.endsAt} onChange={e => set({ endsAt: e.target.value })} /><span className="ad-hint">Empty: shows until you end it.</span></div>
        </div>
        <div className="ad-field"><span className="ad-label">Preview</span><div className={`anb anb--${f.style}`} style={{ margin: 0 }}><span>{f.message || 'Your message'}</span>{f.linkUrl && <span className="anb__link">{f.linkText || 'Learn more'}</span>}</div></div>
        {err && <span className="ad-error" role="alert">{err}</span>}
      </div>
    </Modal>
  )
}
