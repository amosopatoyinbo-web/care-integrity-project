import { useCallback, useEffect, useState } from 'react'
import AdminPageShell from '../../components/admin/AdminPageShell'
import { adminBillingApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../../components/feedback/feedback'
import './AdminBilling.css'

const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const STATUS = { sent: 'Invited', registered: 'Account linked · not activated', activated: 'Active', ended: 'Ended', revoked: 'Revoked' }

/* Admin: invite agencies to the Founding Agency membership and follow each invitation. */
export default function AdminFoundingInvites() {
  const [data, setData] = useState(null)
  const [form, setForm] = useState({ email: '', orgName: '', note: '' })
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    try { setData(await adminBillingApi.invites()) } catch (e) { toast.error(e.message || 'Could not load invitations.') }
  }, [])
  useEffect(() => { load() }, [load])

  async function send(e) {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) { toast.error('Enter a valid email address.'); return }
    setBusy('new')
    try {
      const r = await adminBillingApi.invite({ email: form.email.trim(), ...(form.orgName.trim() ? { orgName: form.orgName.trim() } : {}), ...(form.note.trim() ? { note: form.note.trim() } : {}) })
      toast.success(r.message || 'Invitation sent.')
      setForm({ email: '', orgName: '', note: '' })
      load()
    } catch (err) { toast.error(err.message || 'Could not send the invitation.') } finally { setBusy(null) }
  }

  async function act(inv, kind) {
    let days
    if (kind === 'revoke' && !(await confirmDialog({ title: 'Revoke this invitation?', message: inv.status === 'activated' ? `${inv.agency?.name || inv.email}'s Founding access ends immediately.` : 'The invitation link stops working.', confirmText: 'Revoke', danger: true }))) return
    if (kind === 'activate') {
      const ok = await confirmDialog({
        title: `Activate Founding pilot for ${inv.agency?.name || inv.email}?`,
        message: 'This starts their 30-day complimentary period immediately. Only activate after the agency is approved and has accepted the Employer Membership Agreement.',
        confirmText: 'Activate pilot',
      })
      if (!ok) return
    }
    if (kind === 'extend') {
      const v = await promptDialog({ title: 'Extend Founding access', label: 'Number of days to add (1–90)', required: true, confirmText: 'Extend', defaultValue: '7' })
      if (v === null) return
      days = Number(v)
      if (!Number.isInteger(days) || days < 1 || days > 90) { toast.error('Enter a whole number from 1 to 90.'); return }
    }
    setBusy(inv._id)
    try {
      const r = kind === 'resend' ? await adminBillingApi.resend(inv._id)
        : kind === 'revoke' ? await adminBillingApi.revoke(inv._id)
        : kind === 'activate' ? await adminBillingApi.activate(inv._id)
        : await adminBillingApi.extend(inv._id, days)
      toast.success(r.message || 'Done.')
      load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <AdminPageShell title="Founding Invitations">
      <section className="atq" aria-label="Send a Founding invitation">
        <h2 className="atq-title">Invite an agency</h2>
        <p className="atq-sub">
          The agency receives an email with a personal link. New agencies are recognised when they register with that link or email;
          agencies that already have an account just sign in. Their {data?.days || 30} complimentary days start when an administrator
          activates the pilot after the agency is approved and has accepted the Employer Membership Agreement.
          {data && <> <strong>{data.activeCount} of {data.cap}</strong> Founding places are in use.</>}
        </p>
        <form className="abl-form" onSubmit={send} noValidate>
          <label className="abl-field" style={{ padding: 0, border: 'none', background: 'none' }}>
            <span className="abl-field__label">Agency email *</span>
            <input className="abl-input abl-input--wide" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="director@agency.com" required />
          </label>
          <label className="abl-field" style={{ padding: 0, border: 'none', background: 'none' }}>
            <span className="abl-field__label">Organization name</span>
            <input className="abl-input abl-input--wide" value={form.orgName} onChange={e => setForm(f => ({ ...f, orgName: e.target.value }))} placeholder="Optional" maxLength={150} />
          </label>
          <label className="abl-field" style={{ padding: 0, border: 'none', background: 'none' }}>
            <span className="abl-field__label">Private note</span>
            <input className="abl-input abl-input--wide" value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} placeholder="Only admins see this" maxLength={500} />
          </label>
          <button type="submit" className="btn btn-blue" disabled={busy === 'new'}>{busy === 'new' ? 'Sending…' : 'Send invitation'}</button>
        </form>
      </section>

      <section className="atq" aria-label="Founding invitations">
        <h2 className="atq-title">Invitations</h2>
        {!data ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">No invitations yet.</p> : (
          <div className="abl-table-wrap">
            <table className="abl-table">
              <thead><tr><th>Invited</th><th>Status</th><th>Founding access</th><th>Sent</th><th>Actions</th></tr></thead>
              <tbody>
                {data.data.map(inv => (
                  <tr key={inv._id}>
                    <td><strong>{inv.agency?.name || inv.orgName || inv.email}</strong><span className="abl-sub">{inv.email}</span>{inv.note && <span className="abl-sub">Note: {inv.note}</span>}</td>
                    <td><span className={`abl-pill abl-pill--${inv.status === 'activated' ? 'on' : 'off'}`}>{STATUS[inv.status] || inv.status}</span></td>
                    <td>{inv.status === 'activated' ? <>Until {fmt(inv.foundingEndsAt)}<span className="abl-sub">{inv.daysLeft} day{inv.daysLeft === 1 ? '' : 's'} left</span></> : inv.status === 'ended' ? `Ended ${fmt(inv.endedAt)}` : '—'}</td>
                    <td>{fmt(inv.lastSentAt)}{inv.sendCount > 1 && <span className="abl-sub">sent {inv.sendCount}×</span>}</td>
                    <td>
                      <div className="abl-actions">
                        {['sent', 'registered'].includes(inv.status) && <button type="button" className="btn btn-sm btn-outline" disabled={busy === inv._id} onClick={() => act(inv, 'resend')}>Resend</button>}
                        {inv.status === 'registered' && <button type="button" className="btn btn-sm btn-green" disabled={busy === inv._id} onClick={() => act(inv, 'activate')}>Activate Pilot</button>}
                        {['activated', 'ended'].includes(inv.status) && <button type="button" className="btn btn-sm btn-outline" disabled={busy === inv._id} onClick={() => act(inv, 'extend')}>Extend</button>}
                        {['sent', 'registered', 'activated'].includes(inv.status) && <button type="button" className="btn btn-sm atq-danger" disabled={busy === inv._id} onClick={() => act(inv, 'revoke')}>Revoke</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminPageShell>
  )
}
