import { useCallback, useEffect, useState } from 'react'
import { adminAccountsApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../feedback/feedback'
import { DOC_INFO } from '../accountReview/verificationDocs'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'
import QueueTools from './QueueTools'

const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const STATE_LABEL = { submitted: 'Ready for review', pending: 'Not submitted yet', changes_requested: 'Changes requested', approved: 'Approved', rejected: 'Rejected' }

/* Official places to check what the documents claim. */
const LOOKUPS = {
  caregiver: [
    ['Kentucky Board of Nursing (SRNA / nurses)', 'https://kybn.boardsofnursing.org/licenseslookup'],
    ['Nursys (nurse licences, all states)', 'https://www.nursys.com/'],
  ],
  agency: [
    ['Kentucky Secretary of State business search', 'https://sosbes.sos.ky.gov/BusSearchNProfile/search.aspx'],
    ['Kentucky licensed health facilities (CHFS OIG)', 'https://www.chfs.ky.gov/agencies/os/oig/dhc/pages/hcf.aspx'],
    ['NPI Registry (NPPES)', 'https://npiregistry.cms.hhs.gov/'],
  ],
}

async function openDoc(id) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await adminAccountsApi.file(id)
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) { tab?.close(); toast.error(err.message || 'Could not open the document.') }
}

function Details({ type, p, review }) {
  const rows = type === 'agency'
    ? [['Email', p.email], ['Legal name', p.legalName], ['Identifier (EIN / licence)', p.orgIdentifier], ['Business address', p.businessAddress], ['Authorised representative', p.authorizedRep], ['Business email', p.businessEmail], ['Organisation type', p.orgType], ['Location', p.location], ['Website', p.website], ['NPI number', review.npiNumber]]
    : [['Email', p.email], ['Category', p.role], ['Service area', p.serviceArea], ['Licence / registry number', p.licenseNumber], ['Licensing state', p.licensingState], ['Licence expiry', p.licenseExpiry]]
  return (
    <dl className="aac-details">
      {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}

function Queue({ type }) {
  const [state, setState] = useState('submitted')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await adminAccountsApi.queue(type, state)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [type, state])
  useEffect(() => { load() }, [load])

  async function act(row, action) {
    const name = row.profile.fullName || row.profile.name
    let reason
    if (action === 'approve') {
      if (!(await confirmDialog({ title: `Approve ${name}?`, message: `Confirm you have checked the ID${type === 'agency' ? ', business registration and licence/EIN letter' : ' and confirmed identity'} against official records. The account gets full access${type === 'agency' ? ' and Account Review Completed status' : ' and the profile becomes visible to employers'}. Photo ID images are deleted in 30 days.`, confirmText: 'Approve account' }))) return
    } else {
      reason = await promptDialog(action === 'request-changes'
        ? { title: 'Request changes', label: 'What should they fix or upload? (sent by email)', required: true, confirmText: 'Send request' }
        : { title: `Reject ${name}?`, label: 'Reason (sent by email)', required: true, confirmText: 'Reject account', danger: true })
      if (!reason) return
    }
    setBusy(row.profile._id)
    try {
      const res = await adminAccountsApi.act(type, row.profile._id, action, reason)
      toast.success(res?.message || 'Done.')
      await load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {Object.keys(STATE_LABEL).map(s => (
          <button key={s} type="button" role="tab" aria-selected={state === s} className={`atq-filter${state === s ? ' is-active' : ''}`} onClick={() => setState(s)}>
            {STATE_LABEL[s]} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(row => {
        const { profile: p, review } = row
        const canAct = ['submitted', 'pending', 'changes_requested'].includes(review.state)
        return (
          <article key={p._id} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{p.fullName || p.name}{type === 'caregiver' && p.role ? ` · ${p.role}` : ''}</h4>
                <p className="atq-card__meta">
                  Registered {fmt(p.createdAt)}{review.submittedAt ? ` · submitted ${fmt(review.submittedAt)}` : ''}{review.reviewedAt ? ` · reviewed ${fmt(review.reviewedAt)}` : ''}
                </p>
                <QueueTools queue="accounts" itemId={`${type}:${p._id}`} since={review.submittedAt || p.createdAt} active={review.state === 'submitted'} />
              </div>
              <span className={`atq-pill atq-pill--${review.state === 'approved' ? 'approved' : review.state === 'rejected' ? 'declined' : 'pending'}`}>{STATE_LABEL[review.state] || review.state}</span>
            </header>
            <Details type={type} p={p} review={review} />
            <div className="aac-docs">
              <strong>Documents</strong>
              <ul className="atq-files">
                {review.documents.map(d => (
                  <li key={d._id}>
                    {d.deleted
                      ? <span className="atq-muted">{DOC_INFO[d.kind]?.label || d.kind}: deleted after review</span>
                      : <button type="button" className="atq-link" onClick={() => openDoc(d._id)}>{DOC_INFO[d.kind]?.label || d.kind}</button>}
                    {' '}<span className="atq-muted">{fmt(d.uploadedAt)}</span>
                  </li>
                ))}
                {!review.documents.length && <li className="atq-muted">No documents uploaded yet.</li>}
              </ul>
              {review.missing.length > 0 && <p className="atq-card__meta"><strong>Missing:</strong> {review.missing.map(m => m.label).join(', ')}</p>}
              {review.missingFields.includes('licenseNumber') && <p className="atq-card__meta"><strong>Missing:</strong> licence / registry number</p>}
              {review.idVerifiedAt && <p className="atq-card__meta">ID verified on {fmt(review.idVerifiedAt)}</p>}
              {review.note && <p className="atq-card__meta"><strong>Last message:</strong> {review.note}</p>}
            </div>
            <details className="ahr-terms">
              <summary>Check against official records</summary>
              <ul className="aac-lookups">
                {LOOKUPS[type].map(([label, href]) => <li key={href}><a href={href} target="_blank" rel="noreferrer">{label}</a></li>)}
              </ul>
            </details>
            {canAct && (
              <div className="atq-actions">
                {review.state === 'submitted' && <button type="button" className="btn btn-sm btn-green" disabled={busy === p._id} onClick={() => act(row, 'approve')}>Approve account</button>}
                {review.state !== 'changes_requested' && <button type="button" className="btn btn-sm btn-outline" disabled={busy === p._id} onClick={() => act(row, 'request-changes')}>Request changes</button>}
                <button type="button" className="btn btn-sm atq-danger" disabled={busy === p._id} onClick={() => act(row, 'reject')}>Reject</button>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

export default function AdminAccountApprovals() {
  const [settings, setSettings] = useState(null)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('caregiver')
  useEffect(() => { adminAccountsApi.settings().then(setSettings).catch(err => toast.error(err.message || 'Could not load the account setting.')) }, [])
  const on = !!settings?.accountReviewRequired

  async function toggle() {
    const next = !on
    const ok = await confirmDialog({
      title: next ? 'Require approval for new accounts?' : 'Stop requiring approval?',
      message: next
        ? 'New professionals and agencies must upload verification documents and wait for your approval before using the platform. Existing accounts are not affected.'
        : 'New accounts will be active immediately after registration. Accounts already waiting stay in the queue until you decide.',
      confirmText: next ? 'Turn on' : 'Turn off',
    })
    if (!ok) return
    setSaving(true)
    try {
      setSettings(await adminAccountsApi.updateSettings(next))
      toast.success(`Account approval ${next ? 'on' : 'off'}.`)
    } catch (err) { toast.error(err.message || 'Could not save the setting.') } finally { setSaving(false) }
  }

  return (
    <section className="atq" aria-label="Account approvals">
      <h2 className="atq-title">Account Approvals</h2>
      <p className="atq-sub">Professionals can create a private profile without submitting ID. Identity confirmation is required to share a profile with employers. Agencies need account approval and active access to view shared profiles.</p>
      <div className="ahr-switches">
        <div className={`ahr-switch${on ? ' is-on' : ''}`}>
          <div className="ahr-switch__text">
            <span className="ahr-switch__title" id="aac-switch">Approve new accounts before they become active</span>
            <span className="ahr-switch__desc">{on
              ? 'New accounts upload their ID and documents, then wait for your approval.'
              : 'New accounts are active as soon as they register (automatic).'}</span>
          </div>
          <button type="button" role="switch" aria-checked={on} aria-labelledby="aac-switch" disabled={saving || !settings} className="ahr-toggle" onClick={toggle}>
            <span className="ahr-toggle__knob" aria-hidden="true" />
            <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>
      <div className="atq-tabs" role="tablist">
        {[['caregiver', 'Professionals'], ['agency', 'Agencies']].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`atq-tab${tab === k ? ' is-active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      <Queue key={tab} type={tab} />
    </section>
  )
}
