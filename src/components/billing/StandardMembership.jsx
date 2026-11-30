import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiCreditCard, FiAlertTriangle } from 'react-icons/fi'
import { billingApi } from '../../lib/api'
import { getStripe } from '../../lib/stripe'
import { toast, confirmDialog } from '../feedback/feedback'
import CheckoutConsent from './CheckoutConsent'
import StripeCardForm from './StripeCardForm'
import { money } from './money'

/* Standard Employer Membership: subscribe (card or PayPal), pay a due renewal, manage card,
   cancel / keep, invoices. Only payment methods the admin switched on are shown. */
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '')
const SUBSCRIBED = ['active', 'grace', 'canceled_until_period_end']
const STATUS = { open: 'Due', paid: 'Paid', uncollectible: 'Unpaid', refunded: 'Refunded', partially_refunded: 'Partly refunded' }
const here = () => `${window.location.origin}/agency/dashboard?tab=membership`

function MethodPicker({ methods, value, onChange, name }) {
  if (methods.length < 2) return null
  return (
    <div className="mb-methods" role="radiogroup" aria-label="Payment method">
      {methods.map(m => (
        <label key={m.key} className={`mb-method${value === m.key ? ' is-on' : ''}`}>
          <input type="radio" name={name} value={m.key} checked={value === m.key} onChange={() => onChange(m.key)} />
          <span>{m.key === 'stripe' ? <><FiCreditCard aria-hidden="true" /> Card</> : <span className="mb-paypal">PayPal</span>}</span>
        </label>
      ))}
    </div>
  )
}

export default function StandardMembership({ s, onChange, reload }) {
  const a = s.access || {}
  const methods = s.paymentMethods || []
  const stripeKey = methods.find(m => m.key === 'stripe')?.publishableKey
  const subscribed = SUBSCRIBED.includes(a.state) && s.membership?.plan === 'standard'
  const [busy, setBusy] = useState('')
  const [invoices, setInvoices] = useState(null)
  const loadInvoices = useCallback(() => billingApi.invoices().then(setInvoices).catch(() => setInvoices([])), [])
  useEffect(() => { loadInvoices() }, [loadInvoices])

  // Back from PayPal (or a card bank check that redirected): confirm the payment, then tidy the URL.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const invoice = p.get('invoice')
    const back = p.get('paypal') || (p.get('redirect_status') ? 'stripe' : '')
    if (!invoice || !back) return
    const clean = () => window.history.replaceState(null, '', `${window.location.pathname}?tab=membership`)
    if (back === 'cancel') { toast.info('PayPal payment cancelled. Nothing was charged.'); clean(); return }
    setBusy('confirm')
    billingApi.confirmInvoice(invoice)
      .then(r => {
        if (r.paid) { toast.success('Payment received. Thank you!'); onChange(r.status); loadInvoices() }
        else toast.error('The payment was not completed. Please try again.')
      })
      .catch(e => toast.error(e.message))
      .finally(() => { setBusy(''); clean() })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (invoiceId, msg) => {
    const r = await billingApi.confirmInvoice(invoiceId)
    if (!r.paid) throw new Error('The payment is still being processed. Refresh in a minute to check.')
    onChange(r.status); loadInvoices(); toast.success(msg)
  }

  if (!subscribed) {
    return <Subscribe s={s} methods={methods} stripeKey={stripeKey} busy={busy} setBusy={setBusy} finish={finish} invoices={invoices} />
  }
  return <Manage s={s} methods={methods} stripeKey={stripeKey} busy={busy} setBusy={setBusy} finish={finish} onChange={onChange} reload={reload} invoices={invoices} />
}

/* ── Not subscribed: package + checkout ── */
function Subscribe({ s, methods, stripeKey, busy, setBusy, finish, invoices }) {
  const a = s.access || {}
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState(null)
  const [method, setMethod] = useState(methods[0]?.key || '')
  const [agreed, setAgreed] = useState(false)
  const consentRef = useRef(null)
  const cardRef = useRef(null)
  useEffect(() => { if (!methods.find(m => m.key === method)) setMethod(methods[0]?.key || '') }, [methods, method])
  useEffect(() => { if (open) billingApi.quote().then(setQ).catch(() => setQ(null)) }, [open])
  useEffect(() => {
    const refresh = () => open && billingApi.quote().then(setQ).catch(() => {})
    window.addEventListener('cip:billing-details-saved', refresh)
    return () => window.removeEventListener('cip:billing-details-saved', refresh)
  }, [open])

  async function pay() {
    setBusy('pay')
    try {
      if (method === 'stripe') await cardRef.current.validate()
      const consentId = await consentRef.current.record()
      const r = await billingApi.checkout({ method, consentId })
      if (r.approveUrl) { window.location.assign(r.approveUrl); return }
      if (!r.paid) await cardRef.current.confirmPayment(r.clientSecret, `${here()}&invoice=${r.invoiceId}`)
      await finish(r.invoiceId, 'Welcome to the Standard Employer Membership!')
    } catch (e) {
      toast.error(e.message || 'The payment could not be completed.')
    } finally { setBusy('') }
  }

  const ready = s.membershipsOpen && methods.length > 0
  return (
    <section className="mb-card" aria-label="Standard Employer Membership">
      <h3>Standard Employer Membership</h3>
      <p className="mb-price"><strong>{money(s.priceCents)}</strong> / month, plus applicable tax</p>
      <ul className="mb-list">
        <li>Search healthcare professionals</li>
        <li>View professional profiles</li>
        <li>Request interviews</li>
        <li>Cancel anytime; access continues until the end of the paid month</li>
      </ul>
      {a.state === 'founding' && <p className="mb-muted">You are on complimentary Founding access until {fmt(a.endsAt)}. If you subscribe now, your paid month starts today and the Founding period ends.</p>}
      {!s.membershipsOpen && <p className="mb-muted">Paid memberships are opening soon. We'll let you know as soon as you can subscribe.</p>}
      {s.membershipsOpen && !methods.length && <p className="mb-muted">Online payment is being set up and will be available here shortly.</p>}
      <p className="mb-muted">Subscribing is subject to our <Link to="/terms">Terms of Service</Link> and <Link to="/refund-policy">Refund Policy</Link>.</p>

      {ready && !open && <button type="button" className="btn btn-blue" onClick={() => setOpen(true)} disabled={busy === 'confirm'}>{busy === 'confirm' ? 'Checking payment…' : 'Subscribe'}</button>}
      {ready && open && (
        <div className="mb-checkout">
          <h4 className="mb-h4">Checkout</h4>
          {!q ? <p className="mb-muted">Calculating your price…</p> : !q.hasDetails ? (
            <p className="mb-warn">Please fill in your <a href="#billing-details">billing details</a> below first. They are needed for tax and your invoice.</p>
          ) : (
            <>
              <dl className="mb-total">
                <div><dt>Standard Employer Membership (1 month)</dt><dd>{money(q.subtotalCents)}</dd></div>
                {(q.lines || []).map(l => <div key={l.ruleId || l.name}><dt>{l.name} ({l.rate}%){q.inclusive ? ' included' : ''}</dt><dd>{money(l.amountCents)}</dd></div>)}
                {(q.exemptions || []).map(e => <div key={e.ruleId || e.name} className="mb-total__note"><dt>{e.name}</dt><dd>{e.reason}</dd></div>)}
                <div className="mb-total__sum"><dt>Total today, then every month</dt><dd>{money(q.totalCents)}</dd></div>
              </dl>
              <MethodPicker methods={methods} value={method} onChange={setMethod} name="checkout-method" />
              {stripeKey && <div hidden={method !== 'stripe'}><StripeCardForm ref={cardRef} publishableKey={stripeKey} mode="payment" amountCents={q.totalCents} /></div>}
              {method === 'paypal' && <p className="mb-muted">You'll be taken to PayPal to approve this month's payment. Your PayPal account is not saved: each month we email you a link to pay.</p>}
              <CheckoutConsent ref={consentRef} onChange={setAgreed} disabled={!!busy} />
              <div className="mb-row">
                <button type="button" className="btn btn-green" disabled={!agreed || !!busy} onClick={pay}>
                  {busy === 'pay' ? 'Processing…' : method === 'paypal' ? `Continue to PayPal · ${money(q.totalCents)}` : `Pay ${money(q.totalCents)}`}
                </button>
                <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => setOpen(false)}>Cancel</button>
              </div>
            </>
          )}
        </div>
      )}
      <InvoiceList invoices={invoices} />
    </section>
  )
}

/* ── Subscribed: status, due payment, card, cancel / keep, invoices ── */
function Manage({ s, methods, stripeKey, busy, setBusy, finish, onChange, reload, invoices }) {
  const a = s.access || {}
  const m = s.membership || {}
  const due = s.dueInvoice
  const canceled = a.state === 'canceled_until_period_end'
  const hasStripe = methods.some(x => x.key === 'stripe')
  const hasPayPal = methods.some(x => x.key === 'paypal')
  const [payMethod, setPayMethod] = useState(m.provider === 'paypal' || !hasStripe ? 'paypal' : 'stripe')
  const [newCard, setNewCard] = useState(!m.card)
  const [cardSetup, setCardSetup] = useState(null)
  const payRef = useRef(null)
  const setupRef = useRef(null)

  async function payDue() {
    setBusy('pay')
    try {
      if (payMethod === 'stripe' && newCard) await payRef.current.validate()
      const r = await billingApi.payInvoice(due._id, { method: payMethod, useSavedCard: payMethod === 'stripe' && !newCard })
      if (r.approveUrl) { window.location.assign(r.approveUrl); return }
      if (!r.paid) {
        if (r.savedCard) {
          const stripe = await getStripe(r.publishableKey)
          const { error } = await stripe.handleNextAction({ clientSecret: r.clientSecret })
          if (error) throw new Error(error.message)
        } else await payRef.current.confirmPayment(r.clientSecret, `${here()}&invoice=${due._id}`)
      }
      await finish(due._id, 'Payment received. Your membership continues.')
    } catch (e) { toast.error(e.message || 'The payment could not be completed.') } finally { setBusy('') }
  }

  async function startCardUpdate() {
    setBusy('card')
    try { setCardSetup(await billingApi.cardSetup()) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function saveCard() {
    setBusy('card')
    try {
      const si = await setupRef.current.confirmSetup(here())
      onChange(await billingApi.cardConfirm(si.id))
      setCardSetup(null)
      toast.success('Card saved. It will be used for your renewals.')
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function renewWith(provider) {
    setBusy('method')
    try { onChange(await billingApi.renewalMethod(provider)); toast.success(provider === 'paypal' ? 'Renewals will be paid with PayPal. We will email you a payment link each month.' : 'Renewals will be charged to your saved card.') }
    catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function cancel() {
    const ok = await confirmDialog({
      title: 'Cancel your membership?',
      message: `You will not be charged again. Your access continues until ${fmt(m.currentPeriodEnd)}. You can change your mind before then.`,
      confirmText: 'Cancel membership', cancelText: 'Keep membership',
    })
    if (!ok) return
    setBusy('cancel')
    try { onChange(await billingApi.cancel()); toast.success('Membership cancelled. Access continues until the end of the paid month.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function resume() {
    setBusy('cancel')
    try { onChange(await billingApi.resume()); toast.success('Your membership will continue.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  return (
    <section className="mb-card" aria-label="Standard Employer Membership">
      <h3>Standard Employer Membership</h3>
      <dl className="mb-facts">
        <div><dt>Price</dt><dd>{money(s.priceCents)} / month, plus applicable tax</dd></div>
        <div><dt>{canceled ? 'Access until' : due ? 'Paid until' : 'Next renewal'}</dt><dd>{fmt(m.currentPeriodEnd)}</dd></div>
        <div><dt>Renews with</dt><dd>{canceled ? 'Not renewing' : m.provider === 'paypal' ? 'PayPal (we email you a payment link each month)' : m.card ? `${m.card.brand?.replace(/^\w/, c => c.toUpperCase())} •••• ${m.card.last4} (automatic)` : 'Card'}</dd></div>
      </dl>

      {due && (
        <div className="mb-due" role="alert">
          <p><FiAlertTriangle aria-hidden="true" /> <strong>Payment due: {money(due.totalCents)}</strong> ({due.number}).{' '}
            {a.state === 'grace' ? `Access continues until ${fmt(a.endsAt)}.` : `Due on ${fmt(m.currentPeriodEnd)}.`}
            {m.lastPaymentError ? ` Last attempt: ${m.lastPaymentError}` : ''}</p>
          {!methods.length ? <p className="mb-muted">Online payment is temporarily unavailable. Please contact us.</p> : (
            <>
              <MethodPicker methods={methods} value={payMethod} onChange={setPayMethod} name="due-method" />
              {payMethod === 'stripe' && m.card && (
                <label className="abl-check mb-check"><input type="checkbox" checked={newCard} onChange={e => setNewCard(e.target.checked)} /> Use a different card</label>
              )}
              {stripeKey && <div hidden={!(payMethod === 'stripe' && newCard)}><StripeCardForm ref={payRef} publishableKey={stripeKey} mode="payment" amountCents={due.totalCents} /></div>}
              <button type="button" className="btn btn-green" disabled={!!busy} onClick={payDue}>
                {busy === 'pay' ? 'Processing…' : payMethod === 'paypal' ? `Pay ${money(due.totalCents)} with PayPal` : newCard ? `Pay ${money(due.totalCents)}` : `Pay ${money(due.totalCents)} with saved card`}
              </button>
            </>
          )}
        </div>
      )}

      {!canceled && hasStripe && (
        <div className="mb-sub">
          <h4 className="mb-h4">Card for renewals</h4>
          {!cardSetup ? (
            <div className="mb-row">
              <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={startCardUpdate}>{busy === 'card' ? 'Loading…' : m.card ? 'Replace card' : 'Add a card'}</button>
              {m.card && m.provider === 'paypal' && <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('stripe')}>Renew automatically with my card</button>}
              {hasPayPal && m.provider === 'stripe' && <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('paypal')}>Pay with PayPal each month instead</button>}
            </div>
          ) : (
            <>
              <StripeCardForm ref={setupRef} publishableKey={cardSetup.publishableKey} mode="setup" clientSecret={cardSetup.clientSecret} />
              <div className="mb-row">
                <button type="button" className="btn btn-blue" disabled={!!busy} onClick={saveCard}>{busy === 'card' ? 'Saving…' : 'Save card'}</button>
                <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => setCardSetup(null)}>Cancel</button>
              </div>
            </>
          )}
        </div>
      )}
      {!canceled && !hasStripe && hasPayPal && m.provider === 'stripe' && (
        <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('paypal')}>Pay with PayPal each month instead</button>
      )}

      <div className="mb-row">
        {canceled
          ? <button type="button" className="btn btn-blue" disabled={!!busy} onClick={resume}>Keep my membership</button>
          : <button type="button" className="btn btn-blue-outline mb-cancel" disabled={!!busy} onClick={cancel}>Cancel membership</button>}
        <button type="button" className="mb-linkbtn" onClick={reload}>Refresh</button>
      </div>
      <InvoiceList invoices={invoices} />
    </section>
  )
}

function InvoiceList({ invoices }) {
  if (!invoices?.length) return null
  return (
    <div className="mb-sub">
      <h4 className="mb-h4">Invoices</h4>
      <ul className="mb-invoices">
        {invoices.map(i => (
          <li key={i._id}>
            <span><strong>{i.number}</strong> · {fmt(i.paidAt || i.createdAt)}</span>
            <span>{money(i.totalCents)}</span>
            <span className={`mb-inv mb-inv--${i.status}`}>{STATUS[i.status] || i.status}</span>
            <Link to={`/agency/invoices/${i._id}`}>{i.status === 'paid' || i.status.includes('refund') ? 'Receipt' : 'View'}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
