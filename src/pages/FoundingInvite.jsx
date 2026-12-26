import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { billingApi, auth } from '../lib/api'
import { toast } from '../components/feedback/feedback'
import './Pricing.css'

export const PENDING_INVITE_KEY = 'cip_founding_invite'

/* Landing page for the link in a Founding Agency invitation email.
   - signed in as an agency: link the invitation to this account, then go to Membership to activate
   - otherwise: register (the token travels with the registration) or sign in (claimed after sign-in) */
export default function FoundingInvite() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const user = auth.getUser()

  useEffect(() => {
    billingApi.invite(token).then(setInfo).catch(e => setError(e.message || 'This invitation is not valid.'))
    try { sessionStorage.setItem(PENDING_INVITE_KEY, token) } catch { /* private mode */ }
  }, [token])

  async function claim() {
    setBusy(true)
    try {
      await billingApi.claim(token)
      sessionStorage.removeItem(PENDING_INVITE_KEY)
      toast.success('Invitation added to your account. Activate it whenever you are ready.')
      navigate('/agency/dashboard?tab=membership')
    } catch (e) { toast.error(e.message || 'Could not add the invitation.') } finally { setBusy(false) }
  }

  const registerLink = `/agency/register?invite=${encodeURIComponent(token)}${info?.email ? `&email=${encodeURIComponent(info.email)}` : ''}`
  return (
    <main className="pr-page">
      <section className="pr-hero">
        <p className="pr-eyebrow">Founding Agency invitation</p>
        {error ? (
          <>
            <h1 className="pr-title">This invitation can't be used</h1>
            <p className="pr-sub">{error} If you think this is a mistake, contact us at Contact@thecareintegrityproject.com.</p>
          </>
        ) : !info ? <p className="pr-loading">Loading…</p> : (
          <>
            <h1 className="pr-title">{info.orgName ? `${info.orgName}, you're invited` : "You're invited"} to become a Founding Agency</h1>
            <p className="pr-sub">
              Founding Agency Membership gives you <strong>{info.days} days of complimentary access</strong> to professional search, profile viewing
              and interview requests. Your {info.days} days start only when you activate it. No payment details are needed and nothing is charged automatically.
            </p>
            <p className="pr-note" style={{ marginTop: 12 }}>Sent to {info.emailHint}</p>
            <div className="fi-actions">
              {user?.role === 'agency' ? (
                <button type="button" className="btn btn-blue" disabled={busy} onClick={claim}>{busy ? 'Adding…' : 'Add to my agency account'}</button>
              ) : user ? (
                <p className="pr-sub">You are signed in as a {user.role}. Sign out, then sign in with your agency account to use this invitation.</p>
              ) : (
                <>
                  {info.status === 'sent' && <Link to={registerLink} className="btn btn-blue">Create our agency account</Link>}
                  <Link to="/agency/login" className="btn btn-blue-outline">I already have an account: sign in</Link>
                </>
              )}
            </div>
            {!user && <p className="pr-note" style={{ marginTop: 14 }}>After signing in, open Membership in your dashboard to activate it.</p>}
          </>
        )}
      </section>
    </main>
  )
}
