import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { hrVerificationApi } from '../lib/api'
import './VerifyEmployment.css'

/* Public page opened from the one-time link emailed to an employer's HR contact.
   Shows only what the caregiver claimed; no documents. The answer is evidence for our
   verification team, which makes the final decision. */
export default function VerifyEmployment() {
  const { token } = useParams()
  const [info, setInfo] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [answer, setAnswer] = useState('')
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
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
    setError('')
    setSending(true)
    try {
      await hrVerificationApi.respond(token, { response: answer, responderName: name.trim(), responderTitle: title.trim() || undefined, comment: comment.trim() || undefined })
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
            <p>Your response has been recorded and passed to our verification team. You can close this page.</p>
          </>
        )}

        {info && !done && closedMessage && (<><h1 className="ve-title">Employment verification</h1><p>{closedMessage}</p></>)}

        {info && !done && !closedMessage && (
          <form onSubmit={submit} noValidate>
            <h1 className="ve-title">Employment verification</h1>
            <p className="ve-muted">You were named as the contact who can confirm this position.</p>
            <div className="ve-claim">
              <span className="ve-claim__who">{info.caregiverName}</span>
              <span><strong>{info.role}</strong> at <strong>{info.orgName}</strong></span>
              <span className="ve-muted">{info.startDate || '?'} – {info.endDate || 'present'}</span>
            </div>

            <fieldset className="ve-choices">
              <legend>Can you confirm this person held this position during these dates?</legend>
              <label className={`ve-choice${answer === 'confirmed' ? ' is-selected' : ''}`}>
                <input type="radio" name="answer" value="confirmed" checked={answer === 'confirmed'} onChange={() => setAnswer('confirmed')} />
                Yes, I can confirm this
              </label>
              <label className={`ve-choice${answer === 'denied' ? ' is-selected' : ''}`}>
                <input type="radio" name="answer" value="denied" checked={answer === 'denied'} onChange={() => setAnswer('denied')} />
                No, this is not accurate
              </label>
            </fieldset>

            <div className="ve-row">
              <label className="ve-field">Your name *<input value={name} onChange={e => setName(e.target.value)} maxLength={120} autoComplete="name" /></label>
              <label className="ve-field">Your job title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} autoComplete="organization-title" /></label>
            </div>
            <label className="ve-field">Comment (optional)
              <textarea rows={3} value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} placeholder={answer === 'denied' ? 'For example: different dates or job title' : 'Anything our team should know'} />
            </label>

            {error && <p className="ve-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-green ve-submit" disabled={sending}>{sending ? 'Sending…' : 'Send response'}</button>
            <p className="ve-fine">This link can be used once. Your answer is reviewed by The Care Integrity Project's verification team; it does not by itself mark the position as verified.</p>
          </form>
        )}
      </main>
    </div>
  )
}
