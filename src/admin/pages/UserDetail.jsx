import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  FiUser, FiFileText, FiBriefcase, FiActivity, FiCreditCard, FiDollarSign, FiMessageSquare, FiClock, FiShieldOff, FiShield,
  FiLogOut, FiKey, FiMail, FiTrash2, FiRotateCcw, FiCheckCircle, FiEdit2, FiExternalLink, FiImage, FiGift, FiCalendar, FiSend, FiXCircle, FiPlayCircle, FiAlertTriangle, FiMonitor,
} from 'react-icons/fi'
import api, { adminUsersApi, adminMembershipApi, plansApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, Pill, Avatar, Modal, Alert, DataTable, Empty, money, fmtDate, fmtDateTime, ago } from '../ui'
import { STATUS_LABEL, SuspendModal, DeleteModal } from './Users'

const REQ = { pending: 'Requested', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn', scheduled: 'Interview scheduled', hired: 'Hired', completed: 'Completed', cancelled: 'Cancelled', offer_sent: 'Offer sent', offer_accepted: 'Offer accepted', offer_declined: 'Offer declined', not_selected: 'Not selected', offer_pending_review: 'Offer waiting for admin', offer_changes_requested: 'Offer changes requested', offer_rejected: 'Offer not approved', hire_pending_review: 'Hire waiting for admin', hire_rejected: 'Hire not approved' }
const MEM = { founding: 'Founding', active: 'Standard (active)', grace: 'Payment due (grace period)', canceled_until_period_end: 'Cancelled, running until the end date', founding_ended: 'Founding ended', none: 'No membership', canceled: 'Cancelled', expired: 'Expired', past_due: 'Overdue' }
function fmtYearMonth(ym) {
  if (!ym) return ''
  const [year, month] = ym.split('-')
  if (!year || !month) return ym
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export default function UserDetail() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const { can } = useAdmin()
  const [d, setD] = useState(null)
  const [tab, setTab] = useState('account')
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => adminUsersApi.get(userId).then(setD).catch(e => { toast.error(e.message); if (e.status === 404) navigate('/admin/users/professionals') }), [userId, navigate])
  useEffect(() => { setD(null); load() }, [load])

  if (!d) return <><PageHeader title="User" crumbs={[{ label: 'User Management' }, { label: 'Loading…' }]} /><div className="ad-card ad-skel" style={{ height: 320 }} /></>
  const { user: u, profile: p } = d
  const isAgency = u.role === 'agency'
  // Professionals with a package (Phase 3b) also get the Membership and Invoices tabs.
  const hasBilling = isAgency || !!d.membership?.plan || (d.invoices || []).length > 0
  const name = (isAgency ? p?.name : p?.fullName) || u.email
  const row = { userId: u.id, name, email: u.email }
  const listPath = isAgency ? '/admin/users/employers' : '/admin/users/professionals'
  const act = async (key, fn, msg) => { setBusy(key); try { const r = await fn(); toast.success(msg || r?.message || 'Done.'); await load() } catch (e) { toast.error(e.message) } finally { setBusy('') } }

  const headerActions = (
    <div className="ad-actions">
      {can('users.suspend') && u.status === 'active' && <button type="button" className="ad-btn ad-btn--danger-outline ad-btn--sm" onClick={() => setModal('suspend')}><FiShieldOff aria-hidden="true" />Suspend</button>}
      {can('users.suspend') && u.status === 'suspended' && <button type="button" className="ad-btn ad-btn--green ad-btn--sm" disabled={busy === 'react'} onClick={async () => { if (await confirmDialog({ title: `Reactivate ${name}?`, message: 'They can sign in again and appear in search. They get an email.', confirmText: 'Reactivate' })) act('react', () => adminUsersApi.reactivate(u.id, { notify: true }), 'Account reactivated.') }}><FiShield aria-hidden="true" />Reactivate</button>}
      {can('users.delete') && u.status === 'deleted' && <button type="button" className="ad-btn ad-btn--green ad-btn--sm" onClick={async () => { if (await confirmDialog({ title: `Restore ${name}?`, message: 'The account becomes active again.', confirmText: 'Restore' })) act('restore', () => adminUsersApi.restore(u.id), 'Account restored.') }}><FiRotateCcw aria-hidden="true" />Restore</button>}
      {can('users.delete') && u.status !== 'deleted' && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => setModal('delete')}><FiTrash2 aria-hidden="true" />Delete</button>}
    </div>
  )
  const tabs = [
    { key: 'account', label: 'Account', icon: FiUser },
    { key: 'profile', label: isAgency ? 'Organization' : 'Profile', icon: FiEdit2 },
    !isAgency && { key: 'documents', label: 'Documents', icon: FiFileText, count: (p?.credentials || []).filter(c => c.status !== 'verified' && !c.reviewedAt && (c.documentUrl || c.documentPath)).length },
    !isAgency && { key: 'employment', label: 'Employment', icon: FiBriefcase },
    { key: 'activity', label: 'Activity', icon: FiActivity, count: d.requests.length || 0 },
    hasBilling && { key: 'membership', label: 'Membership', icon: FiCreditCard },
    hasBilling && { key: 'invoices', label: 'Invoices', icon: FiDollarSign, count: d.invoices.length || 0 },
    { key: 'notes', label: 'Notes', icon: FiMessageSquare, count: d.notes.length || 0 },
    { key: 'history', label: 'History', icon: FiClock },
  ]
  return (
    <>
      <PageHeader title={name} crumbs={[{ label: 'User Management' }, { label: isAgency ? 'Employers' : 'Healthcare Professionals', to: listPath }, { label: name }]} actions={headerActions} />
      <RequirePerm perm="users.view">
        <Card>
          <div className="ad-profile-head">
            <Avatar src={isAgency ? p?.logoUrl : p?.photoUrl} name={name} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2>{name}</h2>
              <p>{u.email} · {isAgency ? 'Employer' : 'Healthcare professional'} · joined {fmtDate(u.createdAt)}</p>
              <div className="ad-actions" style={{ marginTop: 8 }}>
                <Pill status={u.displayStatus}>{STATUS_LABEL[u.displayStatus] || u.displayStatus}</Pill>
                {isAgency && p?.verificationStatus === 'verified' && <Pill status="soft-green"><FiCheckCircle aria-hidden="true" /> Account Review Completed</Pill>}
                {hasBilling && d.membership && <Pill status="soft">{MEM[d.membership.access?.state] || 'No membership'}</Pill>}
                {u.locked && <Pill status="warning">Sign-in locked</Pill>}
              </div>
            </div>
          </div>
          {u.status === 'suspended' && <div style={{ marginTop: 14 }}><Alert kind="warning">Suspended {fmtDateTime(u.statusChangedAt)} by {u.statusChangedBy || 'an admin'}. Reason: {u.statusReason || '—'}</Alert></div>}
          {u.status === 'deleted' && <div style={{ marginTop: 14 }}><Alert kind="danger">Deleted {fmtDateTime(u.deletedAt)}. It will be removed for good on <strong>{fmtDate(u.purgeAt)}</strong> unless restored. Reason: {u.statusReason || '—'}</Alert></div>}
        </Card>

        <div className="ad-card ad-mt">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
          <div className="ad-card__body">
            {tab === 'account' && (
              <div className="ad-grid ad-grid--2">
                <div>
                  <dl className="ad-dl">
                    <dt>Email</dt><dd>{u.email} {u.emailVerified ? <Pill status="soft-green">Confirmed</Pill> : <Pill status="soft">Not confirmed</Pill>}</dd>
                    <dt>Phone</dt><dd>{u.phone || '—'}</dd>
                    <dt>Account status</dt><dd>{STATUS_LABEL[u.displayStatus] || u.displayStatus}</dd>
                    <dt>Approval</dt><dd>{p?.accountReview?.state ? p.accountReview.state.replace(/_/g, ' ') : 'Approved (existing account)'}</dd>
                    <dt>Joined</dt><dd>{fmtDateTime(u.createdAt)}</dd>
                    <dt>Last signed in</dt><dd>{fmtDateTime(u.lastSignIn)}</dd>
                    <dt>Last active</dt><dd>{ago(u.lastActiveAt)}</dd>
                  </dl>
                  <div className="ad-actions" style={{ marginTop: 18 }}>
                    {can('users.password') && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={busy === 'pw'} onClick={async () => { if (await confirmDialog({ title: 'Send a password reset?', message: `A 6-digit reset code is emailed to ${u.email}. It works for 15 minutes.`, confirmText: 'Send' })) act('pw', () => adminUsersApi.passwordReset(u.id)) }}><FiKey aria-hidden="true" />Send password reset</button>}
                    {can('users.suspend') && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={busy === 'so'} onClick={async () => { if (await confirmDialog({ title: 'Sign out everywhere?', message: 'Every session of this user ends now. They can sign in again.', confirmText: 'Sign out' })) act('so', () => adminUsersApi.signout(u.id), 'Signed out everywhere.') }}><FiLogOut aria-hidden="true" />Sign out everywhere</button>}
                    {can('users.edit') && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => setModal('email')}><FiMail aria-hidden="true" />Change email</button>}
                  </div>
                </div>
                <div>
                  <h3 style={{ fontSize: '0.92rem', marginBottom: 10 }}><FiMonitor aria-hidden="true" /> Recent sign-ins</h3>
                  {d.logins.length ? (
                    <ul className="ad-list">
                      {d.logins.slice(0, 8).map((l, i) => (
                        <li key={i}><span className="ad-list__main"><strong>{[l.browser, l.os].filter(Boolean).join(' on ') || 'Unknown device'}</strong><span className="ad-sub">{[l.location?.city, l.location?.country].filter(Boolean).join(', ') || l.ipAddress || ''} · {fmtDateTime(l.createdAt)}</span></span><Pill status={l.status === 'success' ? 'active' : l.status === 'blocked' ? 'danger' : 'warning'}>{l.status}</Pill></li>
                      ))}
                    </ul>
                  ) : <Empty>No sign-ins recorded.</Empty>}
                </div>
              </div>
            )}

            {tab === 'profile' && <ProfileTab p={p} isAgency={isAgency} canEdit={can('users.edit')} onEdit={() => setModal('profile')} onRemovePhoto={async () => { if (await confirmDialog({ title: `Remove the ${isAgency ? 'logo' : 'photo'}?`, message: 'Use this for inappropriate images. The user can upload a new one.', confirmText: 'Remove' })) act('photo', () => adminUsersApi.removePhoto(u.id), 'Removed.') }} canVerify={isAgency && can('reviews.agencies')} onVerify={async status => { if (await confirmDialog({ title: status === 'verified' ? 'Mark Account Review Completed?' : 'Remove Account Review Completed status?', message: status === 'verified' ? 'The agency will be marked as Account Review Completed and will receive a confirmation email.' : 'The agency will no longer show as Account Review Completed.', confirmText: status === 'verified' ? 'Mark completed' : 'Remove status' })) act('verify', () => adminUsersApi.verifyAgency(p._id, status), status === 'verified' ? 'Account review completed.' : 'Account review status removed.') }} />}

            {tab === 'documents' && <DocumentsTab p={p} canReview={can('reviews.credentials')} reload={load} />}

            {tab === 'employment' && (
              (p?.employment || []).length ? (
                <DataTable rows={p.employment} rowKey={e => e._id} columns={[
                  { key: 'org', label: 'Employer', main: true, render: e => <><strong>{e.orgName}</strong><span className="ad-sub">{e.role}</span></> },
                  { key: 'dates', label: 'Dates', render: e => `${fmtYearMonth(e.startDate) || '?'} – ${e.endDate ? fmtYearMonth(e.endDate) : 'present'}` },
                  { key: 'st', label: 'Confirmation', render: e => <Pill status={e.status === 'verified' ? 'verified' : e.status === 'disputed' ? 'danger' : 'soft'}>{(e.status || 'caregiver_reported').replace(/_/g, ' ')}</Pill> },
                ]} />
              ) : <Empty>No employment history.</Empty>
            )}

            {tab === 'activity' && (
              <>
                <div className="ad-actions" style={{ marginBottom: 14 }}>{Object.entries(d.requestCounts).map(([k, n]) => <Pill key={k} status="soft">{REQ[k] || k}: {n}</Pill>)}</div>
                <DataTable rows={d.requests} rowKey={r => r.id} empty="No interview requests." columns={[
                  { key: 'other', label: isAgency ? 'Professional' : 'Employer', main: true, render: r => <strong>{r.other || '—'}</strong> },
                  { key: 'st', label: 'Stage', render: r => REQ[r.status] || r.status },
                  { key: 'reason', label: 'Reason', render: r => <span className="ad-sub">{r.reason || '—'}</span> },
                  { key: 'when', label: 'Requested', render: r => fmtDate(r.createdAt) },
                  { key: 'sched', label: 'Interview', render: r => (r.scheduledAt ? fmtDateTime(r.scheduledAt) : '—') },
                ]} />
                {(d.verifications.length > 0 || d.documentAccess.length > 0) && <p className="ad-hint" style={{ marginTop: 12 }}>{d.verifications.length} employment confirmation{d.verifications.length === 1 ? '' : 's'} and {d.documentAccess.length} document request{d.documentAccess.length === 1 ? '' : 's'}. <Link to="/admin/verification">Open the confirmation queue</Link></p>}
              </>
            )}

            {tab === 'membership' && <MembershipTab d={d} agencyId={p?._id} name={name} can={can} reload={load} isAgency={isAgency} />}

            {tab === 'invoices' && (
              <DataTable rows={d.invoices} rowKey={i => i._id} empty="No invoices yet." columns={[
                { key: 'n', label: 'Invoice', main: true, render: i => <><strong>{i.number}</strong><span className="ad-sub">{i.kind === 'initial' ? 'First payment' : 'Renewal'} · {fmtDate(i.periodStart)} – {fmtDate(i.periodEnd)}</span></> },
                { key: 'amt', label: 'Amount', render: i => <>{money(i.totalCents)}{i.refundedCents ? <span className="ad-sub">−{money(i.refundedCents)} refunded</span> : null}</> },
                { key: 'st', label: 'Status', render: i => <Pill status={i.status}>{i.status.replace(/_/g, ' ')}</Pill> },
                { key: 'm', label: 'Paid with', render: i => i.paymentMethod || '—' },
                { key: 'd', label: 'Date', render: i => fmtDate(i.paidAt || i.createdAt) },
              ]} />
            )}

            {tab === 'notes' && <NotesTab notes={d.notes} canAdd={can('users.edit')} onAdd={text => act('note', () => adminUsersApi.addNote(u.id, text), 'Note added.')} />}

            {tab === 'history' && (
              d.history.length ? (
                <ul className="ad-timeline">
                  {d.history.map(h => <li key={h._id}><strong>{h.summary || h.action}</strong>{h.reason && <span className="ad-sub">Reason: {h.reason}</span>}<time>{fmtDateTime(h.at)} · {h.actorName || h.actorEmail || 'System'}</time></li>)}
                </ul>
              ) : <Empty>No admin actions recorded for this user yet.</Empty>
            )}
          </div>
        </div>
      </RequirePerm>

      {modal === 'suspend' && <SuspendModal users={[row]} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
      {modal === 'delete' && <DeleteModal user={row} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
      {modal === 'email' && <EmailModal u={u} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
      {modal === 'profile' && <ProfileModal u={u} p={p} isAgency={isAgency} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    </>
  )
}

function ProfileTab({ p, isAgency, canEdit, onEdit, onRemovePhoto, canVerify, onVerify }) {
  if (!p) return <Empty>This account has not created a profile yet.</Empty>
  const rows = isAgency
    ? [['Organization', p.name], ['Type', p.orgType], ['Size', p.size], ['Location', p.location], ['ZIP code', p.zipCode], ['Website', p.website], ['Care types', (p.careTypes || []).join(', ')], ['Service areas', (p.serviceAreas || []).join(', ')], ['Settings', (p.settings || []).join(', ')], ['Focus', (p.focus || []).join(', ')], ['Description', p.description], ['Legal name', p.legalName], ['Verification', p.verificationStatus]]
    : [['Full name', p.fullName], ['Service area', p.serviceArea], ['ZIP code', p.zipCode], ['Map position', p.geo?.coordinates ? 'Set (appears in radius search)' : 'Not set (missing from radius search)'], ['Experience', p.yearsExp], ['Looking for work', p.employmentStatus?.replace(/_/g, ' ')], ['Care types', (p.careTypes || []).join(', ')], ['Care settings', (p.careSettings || []).join(', ')], ['Skills', (p.skills || []).join(', ')], ['Travel distance', p.travelDistance], ['Work areas', (p.workAreas || []).join(', ')], ['Bio', p.bio]]
  return (
    <>
      <div className="ad-actions" style={{ marginBottom: 16 }}>
        {canEdit && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={onEdit}><FiEdit2 aria-hidden="true" />Edit details</button>}
        {canEdit && (isAgency ? p.logoUrl : p.photoUrl) && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={onRemovePhoto}><FiImage aria-hidden="true" />Remove {isAgency ? 'logo' : 'photo'}</button>}
        {canVerify && (p.verificationStatus === 'verified'
          ? <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => onVerify('pending')}><FiXCircle aria-hidden="true" />Remove Account Review Completed status</button>
          : <button type="button" className="ad-btn ad-btn--green ad-btn--sm" onClick={() => onVerify('verified')}><FiCheckCircle aria-hidden="true" />Mark as Account Review Completed</button>)}
        {!isAgency && <a className="ad-btn ad-btn--ghost ad-btn--sm" href={`/caregiver/profile?id=${p._id}&view=agency`} target="_blank" rel="noopener noreferrer"><FiExternalLink aria-hidden="true" />View public profile</a>}
      </div>
      <dl className="ad-dl">{rows.map(([k, v]) => <FragmentRow key={k} k={k} v={v} />)}</dl>
    </>
  )
}
const FragmentRow = ({ k, v }) => <><dt>{k}</dt><dd>{v || '—'}</dd></>

function DocumentsTab({ p, canReview, reload }) {
  const creds = p?.credentials || []
  const [busy, setBusy] = useState('')
  const open = async c => { try { const r = await api.get(`/admin/credentials/${p._id}/${c._id}/document`); window.open(r.url, '_blank', 'noopener') } catch (e) { toast.error(e.message) } }
  const review = async (c, ok) => {
    let reason = ''
    if (!ok) {
      const { promptDialog } = await import('../../components/feedback/feedback')
      reason = await promptDialog({ title: 'Why can this credential not be confirmed?', message: 'The professional sees this reason.', confirmText: 'Mark as unable to confirm' })
      if (reason === null) return
    } else if (!(await confirmDialog({ title: `Confirm ${c.name}?`, message: 'The credential shows as confirmed on the profile.', confirmText: 'Confirm' }))) return
    setBusy(c._id)
    try { await api.post(`/admin/credentials/${p._id}/${c._id}/${ok ? 'approve' : 'decline'}`, { reason }); toast.success(ok ? 'Credential confirmed.' : 'Marked as unable to confirm.'); reload() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  if (!creds.length) return <Empty>No credentials added.</Empty>
  return (
    <DataTable rows={creds} rowKey={c => c._id} columns={[
      { key: 'n', label: 'Credential', main: true, render: c => <><strong>{c.name}</strong><span className="ad-sub">{c.org || ''}{c.licenseNumber ? ` · ${c.licenseNumber}` : ''}</span></> },
      { key: 'exp', label: 'Expires', render: c => (c.expiryDate ? fmtDate(c.expiryDate) : '—') },
      { key: 'st', label: 'Status', render: c => <Pill status={c.status === 'verified' ? 'verified' : c.reviewedAt ? 'declined' : (c.documentUrl || c.documentPath) ? 'pending' : 'soft'}>{c.status === 'verified' ? 'Confirmed' : c.reviewedAt ? 'Unable to Confirm Employment' : (c.documentUrl || c.documentPath) ? 'Waiting for review' : 'No document'}</Pill> },
      { key: 'act', label: '', render: c => (
        <div className="ad-actions">
          {(c.documentUrl || c.documentPath) && canReview && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => open(c)}><FiExternalLink aria-hidden="true" />Open</button>}
          {canReview && (c.documentUrl || c.documentPath) && c.status !== 'verified' && <button type="button" className="ad-btn ad-btn--green ad-btn--sm" disabled={busy === c._id} onClick={() => review(c, true)}>Confirm</button>}
          {canReview && (c.documentUrl || c.documentPath) && !c.reviewedAt && c.status !== 'verified' && <button type="button" className="ad-btn ad-btn--danger-outline ad-btn--sm" disabled={busy === c._id} onClick={() => review(c, false)}>Decline</button>}
        </div>
      ) },
    ]} />
  )
}

function NotesTab({ notes, canAdd, onAdd }) {
  const [text, setText] = useState('')
  return (
    <div className="ad-grid ad-grid--2">
      <div>
        {notes.length ? <ul className="ad-timeline">{notes.map((n, i) => <li key={i}><span style={{ whiteSpace: 'pre-wrap' }}>{n.text}</span><time>{fmtDateTime(n.at)} · {n.byName || 'Admin'}</time></li>)}</ul> : <Empty>No notes yet.</Empty>}
      </div>
      {canAdd && (
        <form className="ad-form" onSubmit={e => { e.preventDefault(); if (text.trim()) { onAdd(text.trim()); setText('') } }}>
          <div className="ad-field"><label className="ad-label" htmlFor="note">Add an internal note</label><textarea id="note" className="ad-textarea" value={text} onChange={e => setText(e.target.value)} maxLength={2000} /><span className="ad-hint">Only the admin team sees notes.</span></div>
          <button type="submit" className="ad-btn ad-btn--primary" disabled={!text.trim()}><FiMessageSquare aria-hidden="true" />Add note</button>
        </form>
      )}
    </div>
  )
}

function EmailModal({ u, onClose, onDone }) {
  const [email, setEmail] = useState(u.email)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await adminUsersApi.changeEmail(u.id, { email: email.trim().toLowerCase(), reason, notify: true }); toast.success('Email changed. Both addresses were told.'); onDone() } catch (e) { toast.error(e.message) } finally { setBusy(false) } }
  return (
    <Modal title="Change sign-in email" onClose={onClose} footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || !/^\S+@\S+\.\S+$/.test(email) || email.trim().toLowerCase() === u.email} onClick={go}>{busy ? 'Saving…' : 'Change email'}</button></>}>
      <div className="ad-form">
        <Alert kind="info">The user signs in with the new email from now on. An email goes to both the old and the new address.</Alert>
        <div className="ad-field"><label className="ad-label" htmlFor="em">New email</label><input id="em" type="email" className="ad-input" value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div className="ad-field"><label className="ad-label" htmlFor="emr">Reason (optional)</label><input id="emr" className="ad-input" value={reason} onChange={e => setReason(e.target.value)} maxLength={300} /></div>
      </div>
    </Modal>
  )
}

function ProfileModal({ u, p, isAgency, onClose, onDone }) {
  const FIELDS = isAgency
    ? [['name', 'Organization name'], ['orgType', 'Organization type'], ['location', 'Location'], ['zipCode', 'ZIP code'], ['website', 'Website'], ['description', 'Description', true]]
    : [['fullName', 'Full name'], ['serviceArea', 'Service area'], ['zipCode', 'ZIP code'], ['yearsExp', 'Experience'], ['bio', 'Bio', true]]
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, p?.[k] || ''])))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const changed = Object.fromEntries(Object.entries(f).filter(([k, v]) => (p?.[k] || '') !== v))
  const go = async () => { setBusy(true); try { await adminUsersApi.editProfile(u.id, changed, reason); toast.success('Profile updated.'); onDone() } catch (e) { toast.error(e.message) } finally { setBusy(false) } }
  return (
    <Modal size="lg" title="Edit profile details" subtitle="Changes are recorded in the audit log with your reason." onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || !Object.keys(changed).length || reason.trim().length < 2} onClick={go}>{busy ? 'Saving…' : 'Save changes'}</button></>}>
      <div className="ad-form">
        <div className="ad-form-row">{FIELDS.filter(x => !x[2]).map(([k, label]) => <div key={k} className="ad-field"><label className="ad-label" htmlFor={`pf-${k}`}>{label}</label><input id={`pf-${k}`} className="ad-input" value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))} /></div>)}</div>
        {FIELDS.filter(x => x[2]).map(([k, label]) => <div key={k} className="ad-field"><label className="ad-label" htmlFor={`pf-${k}`}>{label}</label><textarea id={`pf-${k}`} className="ad-textarea" value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))} /></div>)}
        <div className="ad-field"><label className="ad-label" htmlFor="pf-r">Reason for the change</label><input id="pf-r" className="ad-input" value={reason} onChange={e => setReason(e.target.value)} maxLength={300} placeholder="e.g. Corrected the ZIP code at the user's request" /></div>
      </div>
    </Modal>
  )
}

function MembershipTab({ d, agencyId, name, can, reload, isAgency = true }) {
  const m = d.membership || {}
  const a = m.access || {}
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState('')
  const [pk, setPk] = useState(null)
  const [plans, setPlans] = useState([])
  useEffect(() => { if (agencyId) adminMembershipApi.usage(agencyId).then(setPk).catch(() => {}) }, [agencyId, d])
  useEffect(() => { if (can('billing.manage')) plansApi.list().then(r => setPlans(r.plans.filter(p => p.audience === (isAgency ? 'employer' : 'professional') && p.kind !== 'founding' && p.status === 'active' && (isAgency || p.kind === 'paid')))).catch(() => {}) }, [can, isAgency])
  const manage = can('billing.manage')
  const run = async (key, fn, msg) => { setBusy(key); try { await fn(); toast.success(msg); await reload() } catch (e) { toast.error(e.message) } finally { setBusy('') } }
  return (
    <>
      <div className="ad-grid ad-grid--2">
        <dl className="ad-dl">
          <dt>Membership</dt><dd>{MEM[a.state] || 'No membership'}</dd>
          {pk?.plan && <><dt>Package</dt><dd>{pk.plan.name}{pk.pendingPlan ? ` (changes to ${pk.pendingPlan.name} on ${fmtDate(pk.pendingPlan.on)})` : ''}</dd></>}
          {m.customPriceCents !== undefined && m.customPriceCents !== null && <><dt>Custom price</dt><dd>{money(m.customPriceCents)} from {fmtDate(m.customPriceFrom)}{m.customPriceReason ? ` · ${m.customPriceReason}` : ''}</dd></>}
          {m.discount?.code && <><dt>Discount code</dt><dd>{m.discount.code}{m.discount.periodsLeft ? ` (${m.discount.periodsLeft} more payment${m.discount.periodsLeft === 1 ? '' : 's'})` : ''}</dd></>}
          {m.trialEndsAt && <><dt>Free trial ends</dt><dd>{fmtDate(m.trialEndsAt)}</dd></>}
          {a.state === 'founding' && <><dt>Founding ends</dt><dd>{fmtDate(m.foundingEndsAt)} ({a.daysLeft} days left)</dd></>}
          {m.plan === 'standard' && <><dt>Paid until</dt><dd>{fmtDate(m.currentPeriodEnd)}</dd><dt>Price</dt><dd>{money(m.priceCents)} / {({ year: 'year', quarter: '3 months' })[pk?.plan?.interval] || 'month'}</dd><dt>Renews with</dt><dd>{m.provider === 'paypal' ? 'PayPal (payment link each month)' : m.card?.last4 ? `${m.card.brand} •••• ${m.card.last4}` : m.provider === 'stripe' ? 'Card' : '—'}</dd></>}
          {m.graceEndsAt && <><dt>Grace period ends</dt><dd>{fmtDate(m.graceEndsAt)}</dd></>}
          {m.lastPaymentError && <><dt>Last payment error</dt><dd style={{ color: 'var(--ad-red)' }}>{m.lastPaymentError}</dd></>}
          {m.retryCount ? <><dt>Retries so far</dt><dd>{m.retryCount}</dd></> : null}
        </dl>
        <div>
          {!manage ? <Alert kind="info">Your role can view memberships but not change them.</Alert> : (
            <div className="ad-actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('comp')}><FiGift aria-hidden="true" />{['active', 'grace', 'canceled_until_period_end', 'founding'].includes(a.state) ? 'Grant complimentary time' : 'Assign a package (no charge)'}</button>
              {m.plan === 'standard' && ['active', 'grace', 'canceled_until_period_end'].includes(a.state) && <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('price')}><FiDollarSign aria-hidden="true" />{m.customPriceCents !== undefined && m.customPriceCents !== null ? 'Change custom price' : 'Set a custom price'}</button>}
              {m.plan === 'standard' && ['active', 'canceled'].includes(m.status) && !m.renewalInvoiceId && <button type="button" className="ad-btn ad-btn--outline" onClick={() => setModal('date')}><FiCalendar aria-hidden="true" />Change renewal date</button>}
              {m.renewalInvoiceId && <button type="button" className="ad-btn ad-btn--outline" disabled={busy === 'retry'} onClick={async () => { if (await confirmDialog({ title: 'Retry the payment now?', message: 'The saved card is charged now. PayPal members get a payment email.', confirmText: 'Retry' })) run('retry', () => adminMembershipApi.retry(agencyId), 'Payment retried.') }}><FiRotateCcw aria-hidden="true" />Retry payment now</button>}
              {m.renewalInvoiceId && <button type="button" className="ad-btn ad-btn--outline" disabled={busy === 'link'} onClick={() => run('link', () => adminMembershipApi.paymentLink(agencyId), 'Payment link emailed.')}><FiSend aria-hidden="true" />Email a payment link</button>}
              {['active', 'grace'].includes(a.state) && <button type="button" className="ad-btn ad-btn--danger-outline" onClick={() => setModal('cancel')}><FiXCircle aria-hidden="true" />Cancel membership</button>}
              {a.state === 'canceled_until_period_end' && <button type="button" className="ad-btn ad-btn--green" disabled={busy === 'resume'} onClick={() => run('resume', () => adminMembershipApi.resume(agencyId), 'Membership resumed.')}><FiPlayCircle aria-hidden="true" />Resume membership</button>}
              {can('billing.refund') && <Link to="/admin/billing" className="ad-btn ad-btn--ghost"><FiDollarSign aria-hidden="true" />Refunds are on Billing &amp; Memberships</Link>}
            </div>
          )}
        </div>
      </div>
      {(m.history || []).length > 0 && (
        <>
          <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}>Membership history</h3>
          <ul className="ad-timeline">{m.history.map((h, i) => <li key={i}><strong>{h.event.replace(/_/g, ' ')}</strong>{h.note && <span className="ad-sub">{h.note}</span>}<time>{fmtDateTime(h.at)} · {h.by || 'system'}</time></li>)}</ul>
        </>
      )}
      {pk?.usage && (
        <>
          <h3 style={{ fontSize: '0.92rem', margin: '22px 0 10px' }}>Usage this month{pk.limitsApply ? '' : ' (limits not enforced: "Membership required" is off)'}</h3>
          <ul className="ad-list">{pk.usage.items.map(u => <li key={u.key}><span className="ad-list__main"><strong>{u.label}</strong></span><span className="ad-sub">{!u.included ? 'Not in the package' : !u.countable ? 'Included' : u.perMonth === null ? `${u.used} used · unlimited` : `${u.used} of ${u.perMonth} used`}</span></li>)}</ul>
          <p className="ad-hint">Limits reset on {fmtDate(pk.usage.resetsOn)}.</p>
        </>
      )}
      {modal === 'price' && <ReasonModal title={`Custom price for ${name}`} intro={`A negotiated price for this ${isAgency ? 'employer' : 'professional'}. It replaces the package price from the date you choose (default: the next renewal). Leave the amount empty to remove it. They get an email.`}
        fields={[{ key: 'amount', label: 'Price per billing period (USD)', initial: m.customPriceCents !== undefined && m.customPriceCents !== null ? (m.customPriceCents / 100).toFixed(2) : '' }, { key: 'from', label: 'Applies from', type: 'date', initial: m.currentPeriodEnd ? new Date(m.currentPeriodEnd).toISOString().slice(0, 10) : '' }]} confirm="Save price" icon={FiDollarSign}
        onClose={() => setModal(null)} onSubmit={v => adminMembershipApi.customPrice(agencyId, { priceCents: String(v.amount).trim() === '' ? null : Math.round(Number(String(v.amount).replace(/[$,]/g, '')) * 100), from: v.from || undefined, reason: v.reason }).then(() => { toast.success('Custom price saved.'); setModal(null); reload() })} />}
      {modal === 'comp' && <ReasonModal title={`Grant complimentary time to ${name}`} intro={a.state === 'founding' ? 'The Founding period is extended.' : ['active', 'grace', 'canceled_until_period_end'].includes(a.state) ? 'The paid period is extended; the next charge moves with it.' : `The ${isAgency ? 'agency' : 'professional'} gets the package until the end date. Nothing is charged at the end.`}
        fields={[{ key: 'days', label: 'Number of days', type: 'number', min: 1, max: 366, initial: 30 }, ...(['active', 'grace', 'canceled_until_period_end', 'founding'].includes(a.state) ? [] : [{ key: 'planId', label: 'Package', type: 'select', initial: isAgency ? '' : (plans[0]?._id || ''), options: [...(isAgency ? [{ value: '', label: 'Standard Employer Membership' }] : []), ...plans.filter(p => p.key !== 'standard').map(p => ({ value: p._id, label: `${p.name}${p.visibility === 'hidden' ? ' (hidden)' : ''}` }))] }])]} confirm="Grant" icon={FiGift}
        onClose={() => setModal(null)} onSubmit={v => adminMembershipApi.complimentary(agencyId, { days: Number(v.days), reason: v.reason, ...(v.planId ? { planId: v.planId } : {}) }).then(() => { toast.success('Complimentary time added.'); setModal(null); reload() })} />}
      {modal === 'date' && <ReasonModal title="Change the renewal date" intro={`Currently ${fmtDate(m.currentPeriodEnd)}. Access runs until the new date and the next charge moves to it.`}
        fields={[{ key: 'date', label: 'New renewal date', type: 'date', initial: m.currentPeriodEnd ? new Date(m.currentPeriodEnd).toISOString().slice(0, 10) : '' }]} confirm="Change date" icon={FiCalendar}
        onClose={() => setModal(null)} onSubmit={v => adminMembershipApi.renewalDate(agencyId, { date: v.date, reason: v.reason }).then(() => { toast.success('Renewal date changed.'); setModal(null); reload() })} />}
      {modal === 'cancel' && <ReasonModal title={`Cancel the membership of ${name}?`} intro="Nothing more is charged. Choose whether access ends now or at the end of the paid period. Refunds are separate." danger
        fields={[{ key: 'immediately', label: 'End access now (instead of at the end of the paid period)', type: 'checkbox' }]} confirm="Cancel membership" icon={FiAlertTriangle}
        onClose={() => setModal(null)} onSubmit={v => adminMembershipApi.cancel(agencyId, { reason: v.reason, immediately: !!v.immediately }).then(() => { toast.success('Membership cancelled.'); setModal(null); reload() })} />}
    </>
  )
}

/* Small reusable form modal with a required reason. */
export function ReasonModal({ title, intro, fields = [], confirm = 'Save', danger, icon: Icon, onClose, onSubmit }) {
  const [v, setV] = useState(() => Object.fromEntries(fields.map(f => [f.key, f.initial ?? (f.type === 'checkbox' ? false : '')])))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await onSubmit({ ...v, reason }) } catch (e) { toast.error(e.message) } finally { setBusy(false) } }
  return (
    <Modal title={title} onClose={onClose} footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Close</button><button type="button" className={`ad-btn ${danger ? 'ad-btn--danger' : 'ad-btn--primary'}`} disabled={busy || reason.trim().length < 2} onClick={go}>{Icon && <Icon aria-hidden="true" />}{busy ? 'Saving…' : confirm}</button></>}>
      <div className="ad-form">
        {intro && <Alert kind={danger ? 'warning' : 'info'}>{intro}</Alert>}
        {fields.map(f => f.type === 'checkbox'
          ? <label key={f.key} className="ad-check"><input type="checkbox" checked={!!v[f.key]} onChange={e => setV(x => ({ ...x, [f.key]: e.target.checked }))} />{f.label}</label>
          : f.type === 'select' ? <div key={f.key} className="ad-field"><label className="ad-label" htmlFor={`rm-${f.key}`}>{f.label}</label><select id={`rm-${f.key}`} className="ad-select" value={v[f.key]} onChange={e => setV(x => ({ ...x, [f.key]: e.target.value }))}>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
          : <div key={f.key} className="ad-field"><label className="ad-label" htmlFor={`rm-${f.key}`}>{f.label}</label><input id={`rm-${f.key}`} className="ad-input" type={f.type || 'text'} min={f.min} max={f.max} value={v[f.key]} onChange={e => setV(x => ({ ...x, [f.key]: e.target.value }))} /></div>)}
        <div className="ad-field"><label className="ad-label" htmlFor="rm-reason">Reason</label><input id="rm-reason" className="ad-input" value={reason} onChange={e => setReason(e.target.value)} maxLength={300} placeholder="Recorded in the audit log" /></div>
      </div>
    </Modal>
  )
}
