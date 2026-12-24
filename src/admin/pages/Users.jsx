import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiActivity, FiCalendar, FiDownload, FiEdit2, FiTrash2, FiShieldOff, FiCheckCircle, FiFilter, FiX, FiUsers, FiBriefcase, FiUserX } from 'react-icons/fi'
import { adminUsersApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Card, SearchBox, FilterPill, DataTable, Pager, Pill, Avatar, Modal, Alert, fmtDate, ago, num } from '../ui'

/* User Management list: professionals or employers. */
export const STATUS_LABEL = { active: 'Active', inactive: 'Inactive', pending: 'Pending', suspended: 'Suspended', deleted: 'Deleted', declined: 'Declined' }
const STATUS_OPTS = [{ value: '', label: 'All statuses' }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))]
const DATE_OPTS = [{ value: '', label: 'Any time' }, { value: '7', label: 'Joined in the last 7 days' }, { value: '30', label: 'Joined in the last 30 days' }, { value: '90', label: 'Joined in the last 90 days' }, { value: '365', label: 'Joined in the last year' }]

export function SuspendModal({ users, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [notify, setNotify] = useState(true)
  const [busy, setBusy] = useState(false)
  const REASONS = ['Breach of the Terms of Service', 'Suspected fraud or false information', 'Requested by the user', 'Safety concern being reviewed']
  async function go() {
    if (reason.trim().length < 2) { toast.error('Please give a reason.'); return }
    setBusy(true)
    let ok = 0
    for (const u of users) { try { await adminUsersApi.suspend(u.userId, { reason, note, notify }); ok++ } catch (e) { toast.error(`${u.name || u.email}: ${e.message}`) } }
    setBusy(false)
    if (ok) { toast.success(`${ok} account${ok === 1 ? '' : 's'} suspended.`); onDone() }
  }
  return (
    <Modal title={users.length === 1 ? `Suspend ${users[0].name || users[0].email}?` : `Suspend ${users.length} accounts?`} subtitle="They are signed out everywhere, cannot sign in, and are hidden from search. Their data is kept." onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--danger" disabled={busy} onClick={go}><FiShieldOff aria-hidden="true" />{busy ? 'Suspending…' : 'Suspend'}</button></>}>
      <div className="ad-form">
        <div className="ad-field">
          <label className="ad-label" htmlFor="sus-r">Reason</label>
          <select id="sus-r" className="ad-select" value={REASONS.includes(reason) ? reason : reason ? 'other' : ''} onChange={e => setReason(e.target.value === 'other' ? ' ' : e.target.value)}>
            <option value="">Choose a reason</option>{REASONS.map(r => <option key={r}>{r}</option>)}<option value="other">Other (write below)</option>
          </select>
          {!REASONS.includes(reason) && reason !== '' && <input className="ad-input" value={reason.trimStart()} onChange={e => setReason(e.target.value)} placeholder="Reason" aria-label="Other reason" maxLength={300} />}
        </div>
        <div className="ad-field"><label className="ad-label" htmlFor="sus-n">Internal note (optional)</label><textarea id="sus-n" className="ad-textarea" value={note} onChange={e => setNote(e.target.value)} maxLength={1000} /><span className="ad-hint">Saved in the user's notes. Not shown to the user.</span></div>
        <label className="ad-check"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Email the user (the reason is included)</label>
      </div>
    </Modal>
  )
}

export function DeleteModal({ user, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    try { await adminUsersApi.remove(user.userId, { reason, confirmEmail: confirm.trim().toLowerCase() }); toast.success('Account deleted. It can be restored for 30 days.'); onDone() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title={`Delete ${user.name || user.email}?`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--danger" disabled={busy || reason.trim().length < 2 || confirm.trim().toLowerCase() !== user.email.toLowerCase()} onClick={go}><FiTrash2 aria-hidden="true" />{busy ? 'Deleting…' : 'Delete account'}</button></>}>
      <div className="ad-form">
        <Alert kind="warning">The account is closed and hidden straight away, and removed for good after <strong>30 days</strong>. Until then you can restore it. Invoices are kept.</Alert>
        <div className="ad-field"><label className="ad-label" htmlFor="del-r">Reason</label><input id="del-r" className="ad-input" value={reason} onChange={e => setReason(e.target.value)} maxLength={300} placeholder="e.g. Requested by the user" /></div>
        <div className="ad-field"><label className="ad-label" htmlFor="del-c">Type the email <span className="ad-mono">{user.email}</span> to confirm</label><input id="del-c" className="ad-input" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" /></div>
      </div>
    </Modal>
  )
}

export default function Users({ type }) {
  const navigate = useNavigate()
  const { can } = useAdmin()
  const isAgency = type === 'agency'
  const [q, setQ] = useState({ q: '', status: '', days: '', verified: '', page: 1, limit: 25, sort: 'joined', dir: 'desc' })
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState([])
  const [suspend, setSuspend] = useState(null)
  const [del, setDel] = useState(null)
  const set = patch => setQ(x => ({ ...x, ...patch, page: patch.page || 1 }))
  const load = useCallback(() => {
    const from = q.days ? new Date(Date.now() - Number(q.days) * 86400000).toISOString().slice(0, 10) : undefined
    adminUsersApi.list({ type, q: q.q, status: q.status, verified: q.verified, from, page: q.page, limit: q.limit, sort: q.sort, dir: q.dir }).then(setData).catch(e => toast.error(e.message))
  }, [q, type])
  useEffect(() => { setData(null); load() }, [load])
  useEffect(() => { setSelected([]) }, [type, q.q, q.status, q.days, q.verified])

  const rows = data?.data || []
  const selRows = rows.filter(r => selected.includes(String(r.userId)))
  const filtered = q.q || q.status || q.days || q.verified
  const columns = [
    { key: 'name', label: isAgency ? 'Organization' : 'Full Name', sort: 'name', main: true, render: r => <div className="ad-person"><Avatar src={r.avatar} name={r.name || r.email} size="sm" /><div><strong>{r.name || '(no name yet)'}</strong><span>{isAgency ? r.orgType : r.category || 'Professional'}</span></div></div> },
    { key: 'email', label: 'Email', sort: 'email', render: r => <span style={{ whiteSpace: 'nowrap' }}>{r.email}</span> },
    { key: 'location', label: 'Location', render: r => r.location || '—' },
    { key: 'status', label: 'Status', sort: 'status', render: r => <Pill status={r.status}>{STATUS_LABEL[r.status] || r.status}</Pill> },
    isAgency
      ? { key: 'membership', label: 'Membership', render: r => <><Pill status={r.membershipActive ? 'soft-green' : 'soft'}>{r.membership}</Pill>{r.verified && <span className="ad-sub"><FiCheckCircle aria-hidden="true" /> Account Review Completed</span>}</> }
      : { key: 'creds', label: 'Credentials', render: r => (r.credentials ? `${r.verifiedCredentials} of ${r.credentials} verified` : 'None') },
    { key: 'joined', label: 'Joined Date', sort: 'joined', render: r => fmtDate(r.joined) },
    { key: 'last', label: 'Last Active', sort: 'lastActive', render: r => ago(r.lastActive) },
    { key: 'act', label: 'Actions', render: r => (
      <div className="ad-actions" style={{ flexWrap: 'nowrap' }}>
        <button type="button" className="ad-btn ad-btn--icon" onClick={() => navigate(`/admin/users/${r.userId}`)} aria-label={`Open ${r.name || r.email}`} title="Open"><FiEdit2 /></button>
        {can('users.suspend') && r.status !== 'suspended' && r.status !== 'deleted' && <button type="button" className="ad-btn ad-btn--icon is-danger" onClick={() => setSuspend([r])} aria-label={`Suspend ${r.name || r.email}`} title="Suspend"><FiShieldOff /></button>}
        {can('users.delete') && r.status !== 'deleted' && <button type="button" className="ad-btn ad-btn--icon is-danger" onClick={() => setDel(r)} aria-label={`Delete ${r.name || r.email}`} title="Delete"><FiTrash2 /></button>}
      </div>
    ) },
  ]
  const title = isAgency ? 'Employers' : 'Healthcare Professionals'
  return (
    <>
      <PageHeader title={title} subtitle="Manage all users in one place. Control access and monitor activity across the platform." crumbs={[{ label: 'User Management' }, { label: title }]} />
      <RequirePerm perm="users.view">
        <Card flush>
          <div className="ad-filters">
            <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder={isAgency ? 'Search name, email, location' : 'Search name, email, area, ZIP'} />
            <FilterPill icon={FiActivity} label="Status" value={q.status} options={STATUS_OPTS} onChange={v => set({ status: v })} />
            <FilterPill icon={FiCalendar} label="Date" value={q.days} options={DATE_OPTS} onChange={v => set({ days: v })} />
            <FilterPill icon={FiFilter} label={isAgency ? 'Account review' : 'Verified'} value={q.verified} options={[{ value: '', label: isAgency ? 'Review completed or not' : 'Verified or not' }, { value: 'yes', label: isAgency ? 'Account Review Completed' : 'Has a verified credential' }, { value: 'no', label: isAgency ? 'Review not completed' : 'No verified credential' }]} onChange={v => set({ verified: v })} />
            {filtered && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', status: '', days: '', verified: '' })}><FiX aria-hidden="true" />Clear</button>}
            <div className="ad-filters__right">
              {can('users.export') && <button type="button" className="ad-btn ad-btn--outline" onClick={() => adminUsersApi.export({ type, q: q.q, status: q.status, verified: q.verified }).catch(e => toast.error(e.message))}><FiDownload aria-hidden="true" />Export</button>}
            </div>
          </div>
          {selected.length > 0 && (
            <div className="ad-bulk">
              <strong>{selected.length} selected</strong>
              {can('users.suspend') && <button type="button" className="ad-btn ad-btn--danger-outline ad-btn--sm" onClick={() => setSuspend(selRows.filter(r => !['suspended', 'deleted'].includes(r.status)))} disabled={!selRows.some(r => !['suspended', 'deleted'].includes(r.status))}><FiUserX aria-hidden="true" />Suspend selected</button>}
              <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setSelected([])}>Clear selection</button>
            </div>
          )}
          <DataTable columns={columns} rows={rows} rowKey={r => String(r.userId)} loading={!data} selectable selected={selected} onSelect={setSelected}
            sort={{ key: q.sort, dir: q.dir }} onSort={(sort, dir) => set({ sort, dir })} onRowClick={r => navigate(`/admin/users/${r.userId}`)}
            empty={<>{isAgency ? <FiBriefcase aria-hidden="true" /> : <FiUsers aria-hidden="true" />}No {isAgency ? 'employers' : 'professionals'} match these filters.</>} />
          {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} onLimit={l => set({ limit: l })} />}
        </Card>
        {data && <p className="ad-hint" style={{ marginTop: 10 }}>{num(data.total)} {isAgency ? 'employers' : 'professionals'}. "Inactive" means no sign-in for 90 days. Deleted accounts appear only with the Deleted filter.</p>}
      </RequirePerm>
      {suspend && suspend.length > 0 && <SuspendModal users={suspend} onClose={() => setSuspend(null)} onDone={() => { setSuspend(null); setSelected([]); load() }} />}
      {del && <DeleteModal user={del} onClose={() => setDel(null)} onDone={() => { setDel(null); load() }} />}
    </>
  )
}
