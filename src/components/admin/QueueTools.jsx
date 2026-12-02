import { useEffect, useState } from 'react'
import { FiClock, FiUser, FiAlertTriangle } from 'react-icons/fi'
import { queuesApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import { useAdmin } from '../../admin/AdminLayout'
import './QueueTools.css'

/* Assignment and overdue mark on a review queue item (Phase 4a). One shared load per queue page:
   assignments, assignable staff and the hours before an item is overdue. Renders nothing outside the admin shell. */
const cache = {}
const listeners = new Set()
const notify = () => listeners.forEach(fn => fn())
function load(queue, force) {
  const c = cache[queue]
  if (c && !force && Date.now() - c.at < 30000) return c.promise
  const promise = Promise.all([queuesApi.assignments(queue), queuesApi.staff(queue), queuesApi.settings()])
    .then(([a, s, st]) => { cache[queue] = { ...cache[queue], promise, at: Date.now(), assignments: a.assignments, staff: s.staff, hours: st.sla?.[queue] || 48 }; notify() })
    .catch(() => { cache[queue] = { ...cache[queue], promise: null, at: 0, failed: true } })
  cache[queue] = { ...(cache[queue] || {}), promise, at: Date.now() }
  return promise
}
const ageText = h => (h < 1 ? 'under an hour' : h < 48 ? `${h} hour${h === 1 ? '' : 's'}` : `${Math.floor(h / 24)} days`)

export default function QueueTools({ queue, itemId, since, active = true, onChange }) {
  const ctx = useAdmin()
  const [, setV] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!ctx || !active) return
    const fn = () => setV(v => v + 1)
    listeners.add(fn); load(queue)
    return () => listeners.delete(fn)
  }, [ctx, queue, active])
  if (!ctx || !active || !itemId) return null
  const c = cache[queue] || {}
  const hours = c.hours || 48
  const ageH = since ? Math.floor((Date.now() - new Date(since).getTime()) / 3600000) : null
  const overdue = ageH !== null && ageH > hours
  const a = c.assignments?.[String(itemId)]
  const meId = ctx.me?.id ? String(ctx.me.id) : ''
  async function assign(userId) {
    setBusy(true)
    try {
      const r = await queuesApi.assign(queue, String(itemId), userId)
      cache[queue] = { ...cache[queue], assignments: { ...(cache[queue]?.assignments || {}), [String(itemId)]: r.assignment || undefined } }
      if (!r.assignment) delete cache[queue].assignments[String(itemId)]
      notify(); onChange?.(); toast.success(r.assignment ? `Assigned to ${r.assignment.name}.` : 'Unassigned.')
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  const canMe = (c.staff || []).some(s => s.id === meId)
  return (
    <div className="qt" data-ui="admin.queueTools">
      {ageH !== null && (
        <span className={`qt-age${overdue ? ' is-overdue' : ''}`} title={`Overdue after ${hours} hours`}>
          {overdue ? <FiAlertTriangle aria-hidden="true" /> : <FiClock aria-hidden="true" />} Waiting {ageText(ageH)}{overdue ? ' · overdue' : ''}
        </span>
      )}
      <span className={`qt-who${a ? '' : ' is-none'}`}><FiUser aria-hidden="true" /> {a ? (a.userId === meId ? 'Assigned to you' : `Assigned to ${a.name}`) : 'Not assigned'}</span>
      {!a && canMe && <button type="button" className="qt-btn" disabled={busy} onClick={() => assign(meId)}>Assign to me</button>}
      {(c.staff || []).length > 0 && (
        <select className="qt-select" aria-label="Assign to a staff member" disabled={busy} value={a?.userId || ''} onChange={e => assign(e.target.value || null)}>
          <option value="">{a ? 'Unassign' : 'Assign to…'}</option>
          {c.staff.map(s => <option key={s.id} value={s.id}>{s.name}{s.id === meId ? ' (you)' : ''}</option>)}
        </select>
      )}
    </div>
  )
}
