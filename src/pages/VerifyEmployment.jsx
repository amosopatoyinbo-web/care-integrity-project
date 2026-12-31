import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { hrVerificationApi } from '../lib/api'
import './VerifyEmployment.css'

function fmtYearMonth(ym) {
  if (!ym) return ''
  const [year, month] = ym.split('-')
  if (!year || !month) return ym
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/* Public page opened from the one-time link emailed to an employer's HR contact.
   Shows only what the caregiver claimed; no documents. The answer is evidence for our
   verification/confirmation team, which makes the final decision. */
export default function VerifyEmployment() {
  const { token } = useParams()
  const [info, setInfo] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [answer, setAnswer] = useState('')
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [authorized, setAuthorized] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    hrVerificationApi.get(token).then(setInfo).catch(err => setLoadError(err.message || 'This link is not valid.'))
  }, [token])

  async function submit(e) {
    e.preventDefault()
    if (!answer) { setError('Choose whether you can confirm this position.'); return }
    if (name.trim().length < 2) { setError('Enter your name.'); return }
    if (title.trim().length < 2) { setError('Enter your job title.'); return }
    if (!authorized) { setError('You must confirm that you are authorized to respond on behalf of this employer.'); return }
    setError('')
    setSending(true)
    try {
      await hrVerificationApi.respond(token, { response: answer, responderName: name.trim(), responderTitle: title.trim() || undefined })
      setDone(true)
    } catch (err) {
      setError(err.message || 'Could not send your response. Please try again.')
      setSending(false)
    }
  }

  const closedMessage = info && (info.responded
    ? 'A response to this request has already been recorded. Thank you.'
    : info.expired ? 'This link has expired.' : info.closed ? 'This request has already been closed. No action is needed.' : '')

  return (
    <div className="ve-page">
      <header className="ve-header">
        <Link to="/" aria-label="The Care Integrity Project home"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
      </header>
      <main className="ve-card">
        {!info && !loadError && <p className="ve-muted">Loading…</p>}
        {loadError && (<><h1 className="ve-title">Link not valid</h1><p className="ve-muted">{loadError}</p></>)}

        {info && done && (
          <>
            <h1 className="ve-title">Thank you</h1>
            <p>Your response has been recorded and passed to our confirmation team. You can close this page.</p>
          </>
        )}

        {info && !done && closedMessage && (<><h1 className="ve-title">Employment Confirmation</h1><p>{closedMessage}</p></>)}

        {info && !done && !closedMessage && (
          <form onSubmit={submit} noValidate>
            <h1 className="ve-title">Employment Confirmation</h1>
            <p className="ve-muted">You were named as the contact who can confirm this position.</p>
            <div className="ve-claim">
              <span className="ve-claim__who">{info.caregiverName}</span>
              <span><strong>{info.role}</strong> at <strong>{info.orgName}</strong></span>
              <span className="ve-muted">{fmtYearMonth(info.startDate) || '?'} – {info.endDate ? fmtYearMonth(info.endDate) : 'present'}</span>
            </div>

            <fieldset className="ve-choices">
              <legend>Can you confirm this person held this position during these dates?</legend>
              <label className={`ve-choice${answer === 'confirmed' ? ' is-selected' : ''}`}>
                <input type="radio" name="answer" value="confirmed" checked={answer === 'confirmed'} onChange={() => setAnswer('confirmed')} />
                Yes, I can confirm this information.
              </label>
              <label className={`ve-choice${answer === 'denied' ? ' is-selected' : ''}`}>
                <input type="radio" name="answer" value="denied" checked={answer === 'denied'} onChange={() => setAnswer('denied')} />
                No, this information is inaccurate.
              </label>
              <label className={`ve-choice${answer === 'unable' ? ' is-selected' : ''}`}>
                <input type="radio" name="answer" value="unable" checked={answer === 'unable'} onChange={() => setAnswer('unable')} />
                I am unable to confirm this information.
              </label>
            </fieldset>

            <div className="ve-row">
              <label className="ve-field">Your name *<input value={name} onChange={e => setName(e.target.value)} maxLength={120} autoComplete="name" /></label>
              <label className="ve-field">Your job title *<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} autoComplete="organization-title" /></label>
            </div>

            <label className="ve-auth-check">
              <input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} />
              <span>I am authorized to confirm employment information on behalf of this employer.</span>
            </label>

            {error && <p className="ve-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-green ve-submit" disabled={sending}>{sending ? 'Sending…' : 'Send response'}</button>
            <p className="ve-fine">This link can be used once. Your answer is reviewed by The Care Integrity Project's confirmation team; it does not by itself mark the position as confirmed.</p>
          </form>
        )}
      </main>
    </div>
  )
}
