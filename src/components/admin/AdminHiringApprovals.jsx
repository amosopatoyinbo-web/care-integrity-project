import { useCallback, useEffect, useState } from 'react'
import { hiringReviewApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../feedback/feedback'
import OfferTerms from '../hiring/OfferTerms'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'
import QueueTools from './QueueTools'

const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

const SWITCHES = [
  { key: 'offerReviewRequired', title: 'Review job offers before they are sent',
    on: 'Offers wait in the queue below. The professional only sees an offer after you approve it.',
    off: 'Offers go straight to the professional (automatic).' },
  { key: 'hireReviewRequired', title: 'Approve hires before they become active',
    on: 'Confirmed hires wait for your approval before they are added to the professional’s employment history.',
    off: 'Hires become active as soon as the agency confirms (automatic).' },
]

function Switches({ settings, onChange, busy }) {
  return (
    <div className="ahr-switches">
      {SWITCHES.map(s => {
        const on = !!settings?.[s.key]
        return (
          <div key={s.key} className={`ahr-switch${on ? ' is-on' : ''}`}>
            <div className="ahr-switch__text">
              <span className="ahr-switch__title" id={`ahr-${s.key}`}>{s.title}</span>
              <span className="ahr-switch__desc">{on ? s.on : s.off}</span>
            </div>
            <button type="button" role="switch" aria-checked={on} aria-labelledby={`ahr-${s.key}`} disabled={busy || !settings}
              className="ahr-toggle" onClick={() => onChange(s, !on)}>
              <span className="ahr-toggle__knob" aria-hidden="true" />
              <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}

const STATE_LABEL = { pending: 'Pending review', approved: 'Approved', changes_requested: 'Changes requested', declined: 'Declined' }
const STAGE_FILTERS = { offer: ['pending', 'changes_requested', 'approved', 'declined'], hire: ['pending', 'approved', 'declined'] }

function Queue({ stage }) {
  const [status, setStatus] = useState('pending')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await hiringReviewApi.queue(stage, status)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [stage, status])
  useEffect(() => { load() }, [load])

  async function act(item, action) {
    const who = `${item.agencyId?.name || 'the agency'} → ${item.caregiverId?.fullName || 'the caregiver'}`
    let reason
    if (action === 'approve') {
      const ok = await confirmDialog(stage === 'offer'
        ? { title: 'Approve this offer?', message: `The offer (${item.offer?.role || 'role'}) from ${who} will be sent to the professional now.`, confirmText: 'Approve and send' }
        : { title: 'Approve this hire?', message: `The hire ${who} becomes active and is added to the professional’s employment history.`, confirmText: 'Approve hire' })
      if (!ok) return
    } else {
      reason = await promptDialog(action === 'request-changes'
        ? { title: 'Request changes', label: 'What should the agency change? (sent to the agency)', required: true, confirmText: 'Send to agency' }
        : { title: stage === 'offer' ? 'Decline this offer' : 'Decline this hire', label: stage === 'offer' ? 'Reason (sent to the agency)' : 'Reason (sent to the agency and the professional)', required: true, confirmText: 'Decline', danger: true })
      if (!reason) return
    }
    setBusy(item._id)
    try {
      const res = await hiringReviewApi.act(item._id, stage, action, reason)
      toast.success(res?.message || 'Done.')
      await load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  const review = item => item.platformReview?.[stage] || {}
  return (
    <div>
      <div className="atq-filters" role="tablist">
        {STAGE_FILTERS[stage].map(s => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`atq-filter${status === s ? ' is-active' : ''}`} onClick={() => setStatus(s)}>
            {STATE_LABEL[s]} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(item => {
        const r = review(item)
        const actionable = r.state === 'pending' && item.status === (stage === 'offer' ? 'offer_pending_review' : 'hire_pending_review')
        return (
          <article key={item._id} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{item.offer?.role || 'Position'} · {item.agencyId?.name || 'Agency'} → {item.caregiverId?.fullName || 'Caregiver'}</h4>
                <p className="atq-card__meta">
                  Submitted {fmt(r.submittedAt)}{r.reviewedAt ? ` · reviewed ${fmt(r.reviewedAt)}` : ''}
                  {item.agencyId?.verificationStatus && ` · agency ${item.agencyId.verificationStatus === 'verified' ? 'account approved' : 'pending approval'}`}
                  {item.caregiverId?._id && <> · <a href={`/caregiver/profile?view=agency&id=${item.caregiverId._id}`} target="_blank" rel="noreferrer">View professional</a></>}
                </p>
                <QueueTools queue="hiring" itemId={item._id} since={r.submittedAt} active={r.state === 'pending'} />
              </div>
              <span className={`atq-pill atq-pill--${r.state === 'approved' ? 'approved' : r.state === 'declined' ? 'declined' : 'pending'}`}>{STATE_LABEL[r.state] || r.state}</span>
            </header>
            <details className="ahr-terms" open={actionable}>
              <summary>Offer terms and description</summary>
              <OfferTerms offer={item.offer} />
            </details>
            {r.note && <p className="atq-card__meta"><strong>Your message:</strong> {r.note}</p>}
            {actionable && (
              <div className="atq-actions">
                <button type="button" className="btn btn-sm btn-green" disabled={busy === item._id} onClick={() => act(item, 'approve')}>{stage === 'offer' ? 'Approve and send' : 'Approve hire'}</button>
                {stage === 'offer' && <button type="button" className="btn btn-sm btn-outline" disabled={busy === item._id} onClick={() => act(item, 'request-changes')}>Request changes</button>}
                <button type="button" className="btn btn-sm atq-danger" disabled={busy === item._id} onClick={() => act(item, 'decline')}>Decline</button>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

export default function AdminHiringApprovals() {
  const [settings, setSettings] = useState(null)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('offer')
  useEffect(() => { hiringReviewApi.settings().then(setSettings).catch(err => toast.error(err.message || 'Could not load hiring settings.')) }, [])

  async function change(sw, next) {
    const ok = await confirmDialog({
      title: `Turn ${next ? 'on' : 'off'}: ${sw.title.toLowerCase()}?`,
      message: next ? sw.on : `${sw.off}${'\n\n'}Items already waiting in the queue stay there until you act on them.`,
      confirmText: next ? 'Turn on' : 'Turn off',
    })
    if (!ok) return
    setSaving(true)
    try {
      setSettings(await hiringReviewApi.updateSettings({ [sw.key]: next }))
      toast.success(`${sw.title}: ${next ? 'on' : 'off'}.`)
    } catch (err) { toast.error(err.message || 'Could not save the setting.') } finally { setSaving(false) }
  }

  return (
    <section className="atq" aria-label="Hiring approvals">
      <h2 className="atq-title">Hiring Approvals</h2>
      <p className="atq-sub">Choose whether job offers and hires need platform approval. With both switches off, hiring is fully automatic.</p>
      <Switches settings={settings} onChange={change} busy={saving} />
      <div className="atq-tabs" role="tablist">
        {[['offer', 'Offer reviews'], ['hire', 'Hire approvals']].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`atq-tab${tab === k ? ' is-active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      <Queue key={tab} stage={tab} />
    </section>
  )
}
