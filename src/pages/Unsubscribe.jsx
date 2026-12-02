import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FiMail, FiCheckCircle } from 'react-icons/fi'
import { unsubscribeApi } from '../lib/api'
import './Unsubscribe.css'

/* Unsubscribe from email announcements (Phase 4b). The link in each broadcast carries a signed token.
   Account, payment and service emails are not affected. */
export default function Unsubscribe() {
  const [params] = useSearchParams()
  const u = params.get('u'), t = params.get('t')
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!u || !t) { setError('This unsubscribe link is not complete. Please use the link in the email.'); return }
    unsubscribeApi.status(u, t).then(setS).catch(e => setError(e.message || 'This unsubscribe link is not valid.'))
  }, [u, t])
  async function change(subscribe) {
    setBusy(true)
    try { setS(await unsubscribeApi.set(u, t, subscribe)) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return (
    <main className="uns-page">
      <section className="uns-card" aria-live="polite">
        <FiMail aria-hidden="true" className="uns-icon" />
        <h1>Email announcements</h1>
        {error ? <p className="uns-error" role="alert">{error}</p> : !s ? <p>Loading…</p> : s.subscribed ? (
          <>
            <p>You receive announcements from The Care Integrity Project at <strong>{s.email}</strong>.</p>
            <button type="button" className="btn btn-blue" disabled={busy} onClick={() => change(false)}>{busy ? 'Saving…' : 'Unsubscribe from announcements'}</button>
          </>
        ) : (
          <>
            <p className="uns-done"><FiCheckCircle aria-hidden="true" /> You are unsubscribed. We will not send announcements to <strong>{s.email}</strong>.</p>
            <p className="uns-note">You will still get emails about your account, interview requests, payments and security.</p>
            <button type="button" className="btn btn-blue-outline" disabled={busy} onClick={() => change(true)}>{busy ? 'Saving…' : 'Subscribe again'}</button>
          </>
        )}
        <p className="uns-home"><Link to="/">Go to The Care Integrity Project</Link></p>
      </section>
    </main>
  )
}
