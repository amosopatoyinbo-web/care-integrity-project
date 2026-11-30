import { toast, confirmDialog } from '../feedback/feedback'

/* Admin: Stripe / PayPal on-off switches. A method can be switched on only when its keys are set on the
   server (Railway). A method that is off is never shown to agencies. Webhook URLs to register are listed. */
const METHODS = [
  { key: 'stripe', field: 'stripeEnabled', title: 'Card payments (Stripe)',
    keys: 'STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET',
    on: 'Agencies can pay by card. The card is saved and charged automatically each month.',
    off: 'Card payments are hidden. Existing card members are asked to pay another way at renewal.' },
  { key: 'paypal', field: 'paypalEnabled', title: 'PayPal',
    keys: 'PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID, PAYPAL_ENV (sandbox or live)',
    on: 'Agencies can pay with PayPal. Nothing is saved at PayPal: each month they get an email link to pay.',
    off: 'PayPal is hidden from agencies.' },
]

function Toggle({ on, disabled, onClick, labelId }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelId} disabled={disabled} className="ahr-toggle" onClick={onClick}>
      <span className="ahr-toggle__knob" aria-hidden="true" />
      <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
    </button>
  )
}

// The API reports a full URL on Railway; locally it may only know the path, so use the API address the site talks to.
const fullUrl = u => (u && u.startsWith('/') ? (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/api\/?$/, '') + u : u)
const copy = text => navigator.clipboard?.writeText(text).then(() => toast.success('Copied.')).catch(() => toast.error('Could not copy.'))

export default function AdminPaymentMethods({ settings: s, saving, onSettings }) {
  if (!s) return null
  const prov = s.providers || {}
  async function toggle(m, next) {
    const p = prov[m.key] || {}
    if (next && !p.configured) { toast.error(`Add the ${m.title} keys on the server first.`); return }
    const msg = next ? m.on + (p.webhookConfigured ? '' : '\n\nThe webhook secret is not set yet. Payments still work (they are confirmed when the agency returns), but set it so late or background events are received.') : m.off
    if (!(await confirmDialog({ title: `Turn ${next ? 'on' : 'off'}: ${m.title}?`, message: msg, confirmText: next ? 'Turn on' : 'Turn off' }))) return
    onSettings({ [m.field]: next }, `${m.title}: ${next ? 'on' : 'off'}.`)
  }
  const anyOn = METHODS.some(m => s[m.field] && prov[m.key]?.configured)
  return (
    <section className="atq" aria-label="Payment methods">
      <h2 className="atq-title">Payment methods</h2>
      <p className="atq-sub">Each method can be switched on once its keys are added on the server. Methods that are off are not shown to agencies.</p>
      {s.membershipsOpen && !anyOn && <p className="mb-warn abl-warn">Paid memberships are open, but no payment method is on, so agencies see "Online payment is being set up".</p>}
      <div className="ahr-switches">
        {METHODS.map(m => {
          const p = prov[m.key] || {}
          const on = !!s[m.field] && p.configured
          const hook = s.webhooks?.[m.key]
          return (
            <div key={m.key} className={`ahr-switch${on ? ' is-on' : ''}`}>
              <div className="ahr-switch__text">
                <span className="ahr-switch__title" id={`apm-${m.key}`}>{m.title}
                  <span className={`abl-pill abl-pill--${p.configured ? 'on' : 'off'} apm-pill`}>{p.configured ? `Keys set · ${p.mode === 'live' ? 'LIVE' : p.mode === 'test' ? 'test mode' : 'sandbox'}` : 'Keys not set'}</span>
                  {p.configured && <span className={`abl-pill abl-pill--${p.webhookConfigured ? 'on' : 'off'} apm-pill`}>{p.webhookConfigured ? 'Webhook set' : 'Webhook not set'}</span>}
                </span>
                <span className="ahr-switch__desc">{on ? m.on : p.configured ? m.off : `Add on Railway (care-integrity-api): ${m.keys}.`}</span>
                {hook && (
                  <span className="apm-hook">
                    Webhook URL: <code>{fullUrl(hook.url)}</code> <button type="button" className="mb-linkbtn" onClick={() => copy(fullUrl(hook.url))}>Copy</button>
                    <br />Events: {hook.events.join(', ')}
                  </span>
                )}
              </div>
              <Toggle on={on} disabled={saving || !p.configured} onClick={() => toggle(m, !on)} labelId={`apm-${m.key}`} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
