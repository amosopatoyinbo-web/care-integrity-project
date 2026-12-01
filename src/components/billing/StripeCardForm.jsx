import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { getStripe, STRIPE_APPEARANCE } from '../../lib/stripe'

/* Stripe Payment Element (card details are entered in Stripe's secure form; they never reach our server).
   mode 'payment': amount known up front, the PaymentIntent is created when the agency clicks Pay.
   mode 'setup':   replace the saved card (needs the SetupIntent clientSecret).
   Parent calls ref.current.validate() → creates the intent → ref.current.confirmPayment(secret, returnUrl). */
const StripeCardForm = forwardRef(function StripeCardForm({ publishableKey, mode = 'payment', amountCents, clientSecret }, ref) {
  const box = useRef(null)
  const api = useRef({})
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const amount = useRef(amountCents)
  amount.current = amountCents

  useEffect(() => {
    let dead = false
    let loaded = false
    let element
    setReady(false); setError('')
    getStripe(publishableKey).then(stripe => {
      if (dead) return
      if (!stripe) { setError('The card form could not be loaded.'); return }
      const elements = mode === 'setup'
        ? stripe.elements({ clientSecret, appearance: STRIPE_APPEARANCE })
        : stripe.elements({ mode: 'payment', amount: amount.current, currency: 'usd', setupFutureUsage: 'off_session', paymentMethodTypes: ['card'], appearance: STRIPE_APPEARANCE })
      element = elements.create('payment', { layout: 'tabs', fields: { billingDetails: { address: 'auto' } } })
      element.mount(box.current)
      element.on('ready', () => {
        loaded = true
        // Closed while Stripe was still loading: destroy it now (destroying earlier makes Stripe throw).
        if (dead) { try { element.destroy() } catch { /* already gone */ } return }
        setReady(true); setError('')
      })
      element.on('loaderror', () => !dead && setError('The card form could not be loaded. Please refresh the page.'))
      api.current = { stripe, elements }
    }).catch(() => !dead && setError('The card form could not be loaded. Check your connection and try again.'))
    // Stripe does not always report a bad key or a blocked script: give up after 20 seconds.
    const slow = setTimeout(() => { if (!dead) setError(e => e || 'The card form is taking too long to load. Please refresh the page, or choose another payment method.') }, 20000)
    return () => { dead = true; clearTimeout(slow); if (loaded) { try { element?.destroy() } catch { /* already gone */ } } }
  }, [publishableKey, mode, clientSecret])
  // A new amount (e.g. a discount code) updates the existing form instead of rebuilding it.
  useEffect(() => {
    if (mode === 'payment' && amountCents > 0) try { api.current.elements?.update({ amount: amountCents }) } catch { /* form not ready */ }
  }, [amountCents, mode])

  useImperativeHandle(ref, () => ({
    get ready() { return ready && !!api.current.elements },
    async validate() {
      const { error: e } = await api.current.elements.submit()
      if (e) throw new Error(e.message)
    },
    async confirmPayment(secret, returnUrl) {
      const { error: e, paymentIntent } = await api.current.stripe.confirmPayment({ elements: api.current.elements, clientSecret: secret, redirect: 'if_required', confirmParams: { return_url: returnUrl } })
      if (e) throw new Error(e.message)
      return paymentIntent
    },
    async confirmSetup(returnUrl) {
      const { error: e, setupIntent } = await api.current.stripe.confirmSetup({ elements: api.current.elements, redirect: 'if_required', confirmParams: { return_url: returnUrl } })
      if (e) throw new Error(e.message)
      return setupIntent
    },
  }), [ready])

  return (
    <div className="mb-cardform">
      <div ref={box} className="mb-cardform__element" />
      {!ready && !error && <p className="mb-muted" aria-live="polite">Loading secure card form…</p>}
      {error && <p className="mb-consent--error" role="alert">{error}</p>}
      <p className="mb-cardform__note">Card details are handled securely by Stripe. Your card is saved for monthly renewals; you can replace or stop it at any time.</p>
    </div>
  )
})

export default StripeCardForm
