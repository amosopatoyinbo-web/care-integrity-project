import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiCreditCard, FiAlertTriangle, FiCheck, FiTag, FiArrowUp, FiArrowDown, FiClock, FiDownload, FiStar } from 'react-icons/fi'
import { billingApi } from '../../lib/api'
import { getStripe } from '../../lib/stripe'
import { toast, confirmDialog } from '../feedback/feedback'
import CheckoutConsent from './CheckoutConsent'
import StripeCardForm from './StripeCardForm'
import { money } from './money'

/* Employer membership: choose a package (card, PayPal, free trial or free package), discount codes,
   pay a due renewal, change package (upgrade now / downgrade at renewal), usage of package limits,
   card for renewals, cancel / keep, invoices with PDF. Only payment methods the admin switched on are shown. */
const fmt = d => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '')
const SUBSCRIBED = ['active', 'grace', 'canceled_until_period_end']
const STATUS = { open: 'Due', paid: 'Paid', uncollectible: 'Unpaid', refunded: 'Refunded', partially_refunded: 'Partly refunded' }
const MONTHS = { month: 1, quarter: 3, year: 12 }
const PER = { month: '/ month', quarter: '/ 3 months', year: '/ year' }
// Works on the employer and the professional dashboard (Phase 3b).
const here = () => `${window.location.origin}${window.location.pathname}?tab=membership`
const portal = () => (window.location.pathname.startsWith('/caregiver') ? '/caregiver' : '/agency')
const monthly = (cents, intervalKey) => (intervalKey === 'free' ? 0 : Math.round((cents || 0) / (MONTHS[intervalKey] || 1)))
const priceText = p => (p.kind === 'free' ? 'Free' : `${money(p.priceCents)} ${PER[p.intervalKey] || ''}`)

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

function limitLine(l) {
  if (!l.included) return null
  if (!l.countable || l.perMonth === null || l.perMonth === undefined) return l.label
  return `${l.label}: ${l.perMonth} ${l.unit}`
}
function PackageCard({ p, selected, onSelect, current, sole }) {
  const lines = (p.features?.length ? p.features : (p.limits || []).map(limitLine).filter(Boolean)).slice(0, 6)
  const excluded = (p.limits || []).filter(l => !l.included)
  return (
    <label className={`mb-pkg${selected ? ' is-on' : ''}${current ? ' is-current' : ''}`}>
      <input type="radio" name="mb-package" checked={!!selected} onChange={onSelect} disabled={current} />
      <span className="mb-pkg__head">
        <strong>{p.name}</strong>
        {p.popular && !sole && <span className="mb-pkg__badge"><FiStar aria-hidden="true" /> Most popular</span>}
        {current && <span className="mb-pkg__badge mb-pkg__badge--current">Your package</span>}
      </span>
      <span className="mb-pkg__price">{priceText(p)}</span>
      {p.trialDays > 0 && <span className="mb-pkg__trial">{p.trialDays}-day free trial</span>}
      {p.description && <span className="mb-pkg__desc">{p.description}</span>}
      <ul className="mb-pkg__list">
        {lines.map(x => <li key={x}><FiCheck aria-hidden="true" /> {x}</li>)}
        {excluded.length > 0 && !p.features?.length && <li className="mb-pkg__no">Not included: {excluded.map(l => l.label.toLowerCase()).join(', ')}</li>}
      </ul>
    </label>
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
  const props = { s, methods, stripeKey, busy, setBusy, finish, onChange, reload, invoices }
  return subscribed ? <Manage {...props} /> : <Subscribe {...props} />
}

/* Package price, code, method, consent, pay: used by Subscribe and by an upgrade. */
function Checkout({ s, plan, methods, stripeKey, busy, setBusy, finish, onChange, mode = 'subscribe', onCancel }) {
  const [q, setQ] = useState(null)
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState('')
  const [codeError, setCodeError] = useState('')
  const [method, setMethod] = useState(methods[0]?.key || '')
  const [agreed, setAgreed] = useState(false)
  const [savedCard, setSavedCard] = useState(mode === 'upgrade' && !!s.membership?.card)
  const consentRef = useRef(null)
  const cardRef = useRef(null)
  const trial = mode === 'subscribe' && plan.trialDays > 0 && !(s.trialsUsed || []).includes(String(plan.id))
  const free = plan.kind === 'free'
  const loadQuote = useCallback(c => billingApi.quote(plan.id, c).then(r => { setQ(r); setCodeError('') }).catch(e => { if (c) { setCodeError(e.message); setApplied('') } else toast.error(e.message) }), [plan.id])
  useEffect(() => { setQ(null); setApplied(''); setCode(''); loadQuote() }, [loadQuote])
  useEffect(() => {
    const refresh = () => loadQuote(applied || undefined)
    window.addEventListener('cip:billing-details-saved', refresh)
    return () => window.removeEventListener('cip:billing-details-saved', refresh)
  }, [loadQuote, applied])
  useEffect(() => { if (!methods.find(m => m.key === method)) setMethod(methods[0]?.key || '') }, [methods, method])

  async function applyCode(e) {
    e.preventDefault()
    if (!code.trim()) return
    await loadQuote(code.trim())
    setApplied(code.trim().toUpperCase())
  }
  async function pay() {
    setBusy('pay')
    try {
      const needsCard = !free && !trial && method === 'stripe' && !(mode === 'upgrade' && savedCard)
      if (needsCard) await cardRef.current.validate()
      const consentId = await consentRef.current.record()
      const body = { planId: plan.id, consentId, code: applied || undefined, ...(free || trial ? {} : { method }) }
      const r = mode === 'upgrade' ? await billingApi.changePlan({ ...body, useSavedCard: method === 'stripe' && savedCard }) : await billingApi.checkout(body)
      if (r.free || r.trial) {
        toast.success(r.trial ? `Your free trial has started. It ends on ${fmt(r.trialEndsAt)}.` : `You are now on the ${plan.name}.`)
        onChange(await billingApi.me()); return
      }
      if (r.approveUrl) { window.location.assign(r.approveUrl); return }
      if (!r.paid) {
        if (r.savedCard) {
          const stripe = await getStripe(r.publishableKey)
          const { error } = await stripe.handleNextAction({ clientSecret: r.clientSecret })
          if (error) throw new Error(error.message)
        } else await cardRef.current.confirmPayment(r.clientSecret, `${here()}&invoice=${r.invoiceId}`)
      }
      await finish(r.invoiceId, mode === 'upgrade' ? `You are now on the ${plan.name}.` : `Welcome to the ${plan.name}!`)
    } catch (e) {
      toast.error(e.message || 'The payment could not be completed.')
    } finally { setBusy('') }
  }

  if (!q) return <p className="mb-muted">Calculating your price…</p>
  if (!free && !q.hasDetails) return <p className="mb-warn">Please fill in your <a href="#billing-details">billing details</a> below first. They are needed for tax and your invoice.</p>
  const label = free ? `Choose the ${plan.name}` : trial ? `Start ${plan.trialDays}-day free trial` : method === 'paypal' ? `Continue to PayPal · ${money(q.totalCents)}` : `Pay ${money(q.totalCents)}`
  return (
    <div className="mb-checkout">
      {!free && (
        <dl className="mb-total">
          <div><dt>{plan.name} ({{ month: '1 month', quarter: '3 months', year: '1 year' }[plan.intervalKey]})</dt><dd>{money(q.listPriceCents)}</dd></div>
          {q.discount && <div><dt>Discount {q.discount.code} ({q.discount.text})</dt><dd>−{money(q.discount.discountCents)}</dd></div>}
          {(q.lines || []).map(l => <div key={l.ruleId || l.name}><dt>{l.name} ({l.rate}%){q.inclusive ? ' included' : ''}</dt><dd>{money(l.amountCents)}</dd></div>)}
          {(q.exemptions || []).map(e => <div key={e.ruleId || e.name} className="mb-total__note"><dt>{e.name}</dt><dd>{e.reason}</dd></div>)}
          <div className="mb-total__sum"><dt>{trial ? `Due on ${fmt(new Date(Date.now() + plan.trialDays * 86400000))}, after the free trial` : mode === 'upgrade' ? 'Total today (your new period starts today)' : `Total today, then ${PER[plan.intervalKey]?.replace('/ ', 'every ') || 'every month'}`}</dt><dd>{money(q.totalCents)}</dd></div>
        </dl>
      )}
      {!free && (
        <form className="mb-code" onSubmit={applyCode}>
          <label className="mb-code__field"><FiTag aria-hidden="true" /><input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Discount code" aria-label="Discount code" maxLength={40} /></label>
          <button type="submit" className="btn btn-blue-outline btn-sm" disabled={!code.trim() || !!busy}>Apply</button>
          {applied && !codeError && <span className="mb-code__ok"><FiCheck aria-hidden="true" /> {applied} applied</span>}
          {codeError && <span className="mb-consent--error" role="alert">{codeError}</span>}
        </form>
      )}
      {!free && !trial && (
        <>
          <MethodPicker methods={methods} value={method} onChange={setMethod} name={`${mode}-method`} />
          {mode === 'upgrade' && method === 'stripe' && s.membership?.card && (
            <label className="abl-check mb-check"><input type="checkbox" checked={savedCard} onChange={e => setSavedCard(e.target.checked)} /> Use my saved card ({s.membership.card.brand} •••• {s.membership.card.last4})</label>
          )}
          {stripeKey && <div hidden={!(method === 'stripe' && !(mode === 'upgrade' && savedCard))}><StripeCardForm ref={cardRef} publishableKey={stripeKey} mode="payment" amountCents={q.totalCents} /></div>}
          {method === 'paypal' && <p className="mb-muted">You'll be taken to PayPal to approve this payment. Your PayPal account is not saved: before each renewal we email you a link to pay.</p>}
        </>
      )}
      {trial && <p className="mb-muted">No payment today. We'll email you before the trial ends; you can pay by card or PayPal, or cancel and nothing is charged.</p>}
      <CheckoutConsent ref={consentRef} planId={plan.id} onChange={setAgreed} disabled={!!busy} />
      <div className="mb-row">
        <button type="button" className="btn btn-green" disabled={!agreed || !!busy} onClick={pay}>{busy === 'pay' ? 'Processing…' : label}</button>
        {onCancel && <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={onCancel}>Cancel</button>}
      </div>
    </div>
  )
}

/* ── Not subscribed: choose a package ── */
function Subscribe(props) {
  const { s, methods, busy, invoices } = props
  const a = s.access || {}
  // Professionals are already on the free membership: only paid packages are offered until they subscribe.
  const pkgs = (s.packages || []).filter(p => !(s.audience === 'professional' && p.kind === 'free'))
  const [selected, setSelected] = useState(() => (pkgs.find(p => p.popular) || pkgs.find(p => p.kind === 'paid') || pkgs[0])?.id || null)
  const [open, setOpen] = useState(false)
  const plan = pkgs.find(p => String(p.id) === String(selected))
  const paidReady = s.membershipsOpen && methods.length > 0
  const canBuy = plan && (plan.kind === 'free' || (s.membershipsOpen && (paidReady || plan.trialDays > 0)))
  return (
    <section className="mb-card" aria-label="Choose a membership">
      <h3>Choose your membership</h3>
      {a.state === 'founding' && <p className="mb-muted">You are on complimentary Founding access until {fmt(a.endsAt)}. If you choose a paid package now, your paid period starts today and the Founding period ends.</p>}
      {!s.membershipsOpen && <p className="mb-muted">Paid memberships are opening soon. We'll let you know as soon as you can subscribe.</p>}
      {s.membershipsOpen && !methods.length && <p className="mb-muted">Online payment is being set up and will be available here shortly.</p>}
      {pkgs.length > 0 && (
        <div className="mb-pkgs" role="radiogroup" aria-label="Packages">
          {pkgs.map(p => <PackageCard key={p.id} p={p} selected={String(p.id) === String(selected)} onSelect={() => { setSelected(p.id); setOpen(false) }} sole={pkgs.length === 1} />)}
        </div>
      )}
      <p className="mb-muted">Subscribing is subject to our <Link to="/terms">Terms of Service</Link> and <Link to="/refund-policy">Refund Policy</Link>.</p>
      {canBuy && !open && <button type="button" className="btn btn-blue" onClick={() => setOpen(true)} disabled={busy === 'confirm'}>{busy === 'confirm' ? 'Checking payment…' : plan.kind === 'free' ? `Continue with ${plan.name}` : `Continue with ${plan.name}`}</button>}
      {canBuy && open && <><h4 className="mb-h4">Checkout</h4><Checkout {...props} plan={plan} onCancel={() => setOpen(false)} /></>}
      <InvoiceList invoices={invoices} />
    </section>
  )
}

/* ── Subscribed: package, usage, due payment, change package, card, cancel / keep, invoices ── */
function Manage(props) {
  const { s, methods, stripeKey, busy, setBusy, finish, onChange, reload, invoices } = props
  const a = s.access || {}
  const m = s.membership || {}
  const plan = s.plan
  const due = s.dueInvoice
  const canceled = a.state === 'canceled_until_period_end'
  const hasStripe = methods.some(x => x.key === 'stripe')
  const hasPayPal = methods.some(x => x.key === 'paypal')
  const [payMethod, setPayMethod] = useState(m.provider === 'paypal' || !hasStripe ? 'paypal' : 'stripe')
  const [newCard, setNewCard] = useState(!m.card)
  const [cardSetup, setCardSetup] = useState(null)
  const [changing, setChanging] = useState(null)
  const payRef = useRef(null)
  const setupRef = useRef(null)
  const isFree = plan?.kind === 'free'
  const curMonthly = monthly(plan?.memberPriceCents ?? plan?.priceCents, plan?.intervalKey)
  // Close the change form once a change is saved (package or scheduled change differs).
  useEffect(() => { setChanging(null) }, [plan?.id, s.pendingPlan?.id])
  const others = useMemo(() => (s.packages || []).filter(p => String(p.id) !== String(plan?.id)), [s.packages, plan?.id])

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
    try { onChange(await billingApi.renewalMethod(provider)); toast.success(provider === 'paypal' ? 'Renewals will be paid with PayPal. We will email you a payment link each time.' : 'Renewals will be charged to your saved card.') }
    catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function cancel() {
    const ok = await confirmDialog({
      title: 'Cancel your membership?',
      message: isFree ? 'Your free package ends now.' : `You will not be charged again. Your access continues until ${fmt(m.currentPeriodEnd)}. You can change your mind before then.`,
      confirmText: 'Cancel membership', cancelText: 'Keep membership',
    })
    if (!ok) return
    setBusy('cancel')
    try { onChange(await billingApi.cancel()); toast.success(isFree ? 'Your package has ended.' : 'Membership cancelled. Access continues until the end of the paid period.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function resume() {
    setBusy('cancel')
    try { onChange(await billingApi.resume()); toast.success('Your membership will continue.') } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function keepCurrent() {
    setBusy('pending')
    try { onChange(await billingApi.cancelChange()); toast.success(`You stay on the ${plan?.name}.`) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }

  return (
    <section className="mb-card" aria-label="Your membership">
      <h3>{plan?.name || 'Standard Employer Membership'}</h3>
      <dl className="mb-facts">
        <div><dt>Price</dt><dd>{isFree ? 'Free' : <>{money(s.customPrice?.priceCents ?? plan?.memberPriceCents ?? s.priceCents)} {PER[plan?.intervalKey] || '/ month'}, plus applicable tax{s.customPrice ? ' (your agreed price)' : ''}</>}</dd></div>
        {!isFree && <div><dt>{canceled ? 'Access until' : s.trialEndsAt ? 'Free trial ends' : due ? 'Paid until' : 'Next renewal'}</dt><dd>{fmt(s.trialEndsAt || m.currentPeriodEnd)}</dd></div>}
        {!isFree && <div><dt>Renews with</dt><dd>{canceled ? 'Not renewing' : s.trialEndsAt && !m.provider ? 'You pay when the trial ends (card or PayPal)' : m.provider === 'paypal' ? 'PayPal (we email you a payment link each time)' : m.card ? `${m.card.brand?.replace(/^\w/, c => c.toUpperCase())} •••• ${m.card.last4} (automatic)` : 'Card'}</dd></div>}
        {s.discount && <div><dt>Discount</dt><dd>{s.discount.code}: {s.discount.text}{s.discount.periodsLeft ? ` (${s.discount.periodsLeft} more payment${s.discount.periodsLeft === 1 ? '' : 's'})` : ''}</dd></div>}
      </dl>

      {s.pendingPlan && (
        <div className="mb-due mb-due--info" role="status">
          <p><FiClock aria-hidden="true" /> Your package changes to <strong>{s.pendingPlan.name}</strong> on {fmt(s.pendingPlan.on)}.</p>
          <button type="button" className="btn btn-blue-outline btn-sm" disabled={!!busy} onClick={keepCurrent}>Keep the {plan?.name}</button>
        </div>
      )}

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

      {s.usage && <Usage usage={s.usage} applies={s.limitsApply} />}

      {!canceled && others.length > 0 && (
        <div className="mb-sub">
          <h4 className="mb-h4">Change package</h4>
          {!changing ? (
            <div className="mb-pkgs">
              {others.map(p => {
                const up = p.kind === 'paid' && monthly(p.priceCents, p.intervalKey) > curMonthly
                return (
                  <div key={p.id} className="mb-pkg mb-pkg--row">
                    <span className="mb-pkg__head"><strong>{p.name}</strong>{p.popular && <span className="mb-pkg__badge"><FiStar aria-hidden="true" /> Most popular</span>}</span>
                    <span className="mb-pkg__price">{priceText(p)}</span>
                    {p.description && <span className="mb-pkg__desc">{p.description}</span>}
                    <button type="button" className="btn btn-blue-outline btn-sm" disabled={!!busy || (up && !methods.length) || !!due && !up} onClick={() => setChanging({ plan: p, up })}>
                      {up ? <><FiArrowUp aria-hidden="true" /> Upgrade now</> : <><FiArrowDown aria-hidden="true" /> Switch at renewal</>}
                    </button>
                  </div>
                )
              })}
            </div>
          ) : changing.up ? (
            <>
              <p className="mb-muted">Upgrading to the <strong>{changing.plan.name}</strong> starts a new paid period today. The time left on your current package is not refunded.</p>
              <Checkout {...props} plan={changing.plan} mode="upgrade" onCancel={() => setChanging(null)} />
            </>
          ) : (
            <Downgrade plan={changing.plan} current={plan} on={m.currentPeriodEnd} busy={busy} setBusy={setBusy} onChange={onChange} onCancel={() => setChanging(null)} />
          )}
        </div>
      )}

      {!canceled && !isFree && hasStripe && (
        <div className="mb-sub">
          <h4 className="mb-h4">Card for renewals</h4>
          {!cardSetup ? (
            <div className="mb-row">
              <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={startCardUpdate}>{busy === 'card' ? 'Loading…' : m.card ? 'Replace card' : 'Add a card'}</button>
              {m.card && m.provider === 'paypal' && <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('stripe')}>Renew automatically with my card</button>}
              {hasPayPal && m.provider === 'stripe' && <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('paypal')}>Pay with PayPal each time instead</button>}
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
      {!canceled && !isFree && !hasStripe && hasPayPal && m.provider === 'stripe' && (
        <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={() => renewWith('paypal')}>Pay with PayPal each time instead</button>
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

function Downgrade({ plan, current, on, busy, setBusy, onChange, onCancel }) {
  const [agreed, setAgreed] = useState(false)
  const consentRef = useRef(null)
  async function go() {
    setBusy('change')
    try {
      const consentId = await consentRef.current.record()
      const r = await billingApi.changePlan({ planId: plan.id, consentId })
      toast.success(`Your package changes to the ${r.plan} on ${fmt(r.on)}.`)
      onChange(await billingApi.me())
    } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  return (
    <div className="mb-checkout">
      <p className="mb-muted">You keep the <strong>{current?.name}</strong> until <strong>{fmt(on)}</strong>. Then the <strong>{plan.name}</strong> starts{plan.kind === 'free' ? ' and nothing more is charged.' : ` at ${priceText(plan)}.`}</p>
      <CheckoutConsent ref={consentRef} planId={plan.id} onChange={setAgreed} disabled={!!busy} />
      <div className="mb-row">
        <button type="button" className="btn btn-green" disabled={!agreed || !!busy} onClick={go}>{busy === 'change' ? 'Saving…' : `Switch on ${fmt(on)}`}</button>
        <button type="button" className="btn btn-blue-outline" disabled={!!busy} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}

function Usage({ usage, applies }) {
  const items = usage.items || []
  return (
    <div className="mb-sub">
      <h4 className="mb-h4">Your package this month</h4>
      <ul className="mb-usage">
        {items.map(u => {
          const limited = u.included && u.countable && u.perMonth !== null && u.perMonth !== undefined
          const pct = limited ? Math.min(100, Math.round((u.used / Math.max(1, u.perMonth)) * 100)) : 0
          return (
            <li key={u.key}>
              <span className="mb-usage__label">{u.label}</span>
              <span className="mb-usage__value">{!u.included ? 'Not included' : !u.countable ? 'Included' : limited ? `${u.used} of ${u.perMonth}` : `${u.used} · unlimited`}</span>
              {limited && <span className="mb-usage__bar" aria-hidden="true"><span style={{ width: `${pct}%` }} className={pct >= 100 ? 'is-full' : pct >= 80 ? 'is-high' : ''} /></span>}
            </li>
          )
        })}
      </ul>
      <p className="mb-muted">{applies ? `Monthly limits reset on ${fmt(usage.resetsOn)}.` : 'Limits are not in force at the moment: every feature is open to all employers.'}</p>
    </div>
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
            <span><strong>{i.number}</strong> · {fmt(i.paidAt || i.createdAt)}{i.planName ? <span className="mb-muted"> · {i.planName}</span> : null}</span>
            <span>{money(i.totalCents)}</span>
            <span className={`mb-inv mb-inv--${i.status}`}>{STATUS[i.status] || i.status}</span>
            <span className="mb-row" style={{ gap: 8 }}>
              <Link to={`${portal()}/invoices/${i._id}`}>{i.status === 'paid' || i.status.includes('refund') ? 'Receipt' : 'View'}</Link>
              <button type="button" className="mb-linkbtn" onClick={() => billingApi.invoicePdf(i._id, i.number).catch(e => toast.error(e.message))} aria-label={`Download ${i.number} as PDF`}><FiDownload aria-hidden="true" /> PDF</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
