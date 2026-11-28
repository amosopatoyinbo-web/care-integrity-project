import { useEffect, useRef, useState } from 'react'
import { authApi } from '../../lib/api'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/* Checks the sign-up email as the user types (debounced).
   status: 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'error'
   'error' (network/limit) never blocks the form; the server re-checks at registration. */
export default function useEmailAvailability(email, delay = 500) {
  const [status, setStatus] = useState('idle')
  const seq = useRef(0)

  useEffect(() => {
    const value = (email || '').trim().toLowerCase()
    const id = ++seq.current
    if (!value) { setStatus('idle'); return }
    if (!EMAIL_RE.test(value)) { setStatus('invalid'); return }
    setStatus('checking')
    const t = setTimeout(async () => {
      try {
        const res = await authApi.checkEmail(value)
        if (id !== seq.current) return // a newer keystroke won
        setStatus(res?.available === false ? 'taken' : 'available')
      } catch {
        if (id === seq.current) setStatus('error')
      }
    }, delay)
    return () => clearTimeout(t)
  }, [email, delay])

  return status
}

/* Inline message under the email field. */
export function EmailStatusNote({ status, loginPath }) {
  if (status === 'checking') return <p className="ob-email-status ob-email-status--checking" role="status">Checking availability…</p>
  if (status === 'available') return <p className="ob-email-status ob-email-status--ok" role="status">✓ This email is available.</p>
  if (status === 'taken') {
    return (
      <p className="ob-email-status ob-email-status--taken" role="alert">
        This email is already registered. <a href={loginPath}>Sign in instead</a> or use a different email.
      </p>
    )
  }
  return null
}
