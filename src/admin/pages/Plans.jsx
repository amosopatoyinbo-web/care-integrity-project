import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiPlus, FiEdit2, FiDollarSign, FiArchive, FiRotateCcw, FiTrash2, FiUsers, FiTrendingUp, FiStar, FiTag, FiBriefcase, FiUser, FiClock, FiCheckCircle, FiXCircle, FiSend, FiEye, FiEyeOff, FiLock, FiInfo } from 'react-icons/fi'
import { plansApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, Modal, Steps, Switch, Pill, Alert, DataTable, Empty, money, fmtDate, num } from '../ui'

/* Admin → Plans & Pricing: packages for professionals and employers, price changes with notice, discount codes. */
const INTERVAL_LABEL = { free: 'Free', month: 'Monthly', quarter: 'Every 3 months', year: 'Yearly' }
const PER = { month: '/ month', quarter: '/ 3 months', year: '/ year' }
const STATUS = { draft: ['Draft', 'pending'], active: ['Live', 'active'], archived: ['Archived', 'inactive'] }
const VIS = { public: ['Public', FiEye], hidden: ['Hidden', FiEyeOff], invite: ['Invite only', FiLock] }
const cents = v => Math.round(Number(String(v).replace(/[$,\s]/g, '')) * 100)
const dollars = c => (c / 100).toFixed(2)
const today = () => new Date().toISOString().slice(0, 10)

function limitSummary(plan, features) {
  const list = features[plan.audience] || []
  const parts = []
  let all = true
  for (const f of list) {
    const l = plan.limits?.find(x => x.key === f.key) || { included: true, perMonth: null }
    if (!l.included) { parts.push(`No ${f.label.toLowerCase()}`); all = false }
    else if (l.perMonth !== null && l.perMonth !== undefined && f.countable !== false) { parts.push(`${num(l.perMonth)} ${f.unit}`); all = false }
  }
  if (plan.audience === 'professional') {
    const inc = list.filter(f => plan.limits?.find(x => x.key === f.key)?.included)
    return inc.length ? `Includes: ${inc.map(f => f.label.toLowerCase()).join(', ')}` : 'Standard free profile'
  }
  return all ? 'Everything included, no limits' : parts.join(' · ')
}

export default function Plans() {
  const { can } = useAdmin()
  const canEdit = can('billing.pricing')
  const [data, setData] = useState(null)
  const [tab, setTab] = useState('employer')
  const [wizard, setWizard] = useState(false)
  const [editing, setEditing] = useState(null)
  const [pricing, setPricing] = useState(null)
  const load = useCallback(() => plansApi.list().then(setData).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const plans = data?.plans || []
  const shown = plans.filter(p => p.audience === tab)
  async function act(p, kind) {
    const msgs = {
      publish: [`Publish ${p.name}?`, p.visibility === 'public' ? 'It appears on the pricing page and in checkout straight away.' : 'It can be bought by direct link or assigned by an admin.', 'Publish'],
      archive: [`Archive ${p.name}?`, `It is no longer offered. ${p.members ? `The ${p.members} current member${p.members === 1 ? ' keeps' : 's keep'} it until they change or cancel.` : ''}`, 'Archive'],
      restore: [`Offer ${p.name} again?`, 'It goes back on sale.', 'Restore'],
      remove: [`Delete ${p.name}?`, 'The draft package is removed. This cannot be undone.', 'Delete'],
    }[kind]
    if (!(await confirmDialog({ title: msgs[0], message: msgs[1], confirmText: msgs[2] }))) return
    try { await plansApi[kind](p._id); toast.success(`${p.name}: ${kind === 'remove' ? 'deleted' : kind === 'publish' ? 'published' : kind === 'archive' ? 'archived' : 'restored'}.`); load() } catch (e) { toast.error(e.message) }
  }
  return (
    <>
      <PageHeader title="Plans & Pricing" subtitle="Packages for healthcare professionals and employers, prices and discount codes." crumbs={[{ label: 'Billing' }, { label: 'Plans & Pricing' }]}
        actions={canEdit && tab !== 'codes' && <button type="button" className="ad-btn ad-btn--primary" onClick={() => setWizard(true)} disabled={!data}><FiPlus aria-hidden="true" />New package</button>} />
      <RequirePerm perm={['billing.pricing', 'billing.view']}>
        <div className="ad-card" style={{ marginBottom: 20 }}>
          <Tabs value={tab} onChange={setTab} tabs={[
            { key: 'employer', label: 'Employers', icon: FiBriefcase, count: plans.filter(p => p.audience === 'employer').length },
            { key: 'professional', label: 'Healthcare professionals', icon: FiUser, count: plans.filter(p => p.audience === 'professional').length },
            { key: 'codes', label: 'Discount codes', icon: FiTag },
          ]} />
        </div>
        {tab === 'codes' ? <Codes plans={plans} canEdit={canEdit} /> : !data ? <div className="ad-grid ad-grid--3">{[0, 1, 2].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 260 }} />)}</div> : (
          <>
            {tab === 'professional' && <div style={{ marginBottom: 16 }}><Alert kind="info">Healthcare professionals join free. Paid professional packages can add featured placement (listed first in the "Best match" order of employer search), a profile badge (one badge for all packages; its text is set in Billing &amp; Memberships) and premium training lessons (marked below). Features apply while the professional's paid period lasts.</Alert></div>}
            {tab === 'employer' && <div style={{ marginBottom: 16 }}><Alert kind="info">Package limits apply while <strong>Membership required</strong> is on (Billing &amp; Memberships). Limits count per calendar month. Price increases reach current members from their first renewal after {data.noticeDays} days' notice; new subscribers pay the new price from the date you choose.</Alert></div>}
            {shown.length === 0 ? <Card><Empty>No packages yet.</Empty></Card> : (
              <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
                {shown.map(p => <PlanCard key={p._id} p={p} features={data.features} canEdit={canEdit} onEdit={() => setEditing(p)} onPrice={() => setPricing(p)} onAct={k => act(p, k)} />)}
              </div>
            )}
            {tab === 'professional' && <PremiumLessons canEdit={canEdit} />}
          </>
        )}
      </RequirePerm>
      {wizard && data && <PlanWizard audience={tab === 'professional' ? 'professional' : 'employer'} features={data.features} onClose={() => setWizard(false)} onSaved={() => { setWizard(false); load() }} />}
      {editing && data && <EditPlan plan={editing} features={data.features} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} onPrice={() => { setPricing(editing); setEditing(null) }} reload={load} />}
      {pricing && <PriceChange plan={pricing} noticeDays={data?.noticeDays || 30} onClose={() => setPricing(null)} onSaved={() => { setPricing(null); load() }} />}
    </>
  )
}

function PlanCard({ p, features, canEdit, onEdit, onPrice, onAct }) {
  const [label, pill] = STATUS[p.status] || [p.status, 'soft']
  const [vis, VisIcon] = VIS[p.visibility] || ['', FiEye]
  const next = (p.scheduled || []).find(c => new Date(c.effectiveAt) > new Date() || new Date(c.existingFrom) > new Date())
  return (
    <div className="ad-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontSize: '1rem', fontFamily: 'var(--font-heading)' }}>{p.name}</strong>
          <div className="ad-actions" style={{ marginTop: 6 }}>
            <Pill status={pill}>{label}</Pill>
            <Pill status="soft"><VisIcon aria-hidden="true" /> {vis}</Pill>
            {p.popular && <Pill status="soft-green"><FiStar aria-hidden="true" /> Most popular</Pill>}
            {p.system && <Pill status="soft">Built-in</Pill>}
          </div>
        </div>
      </div>
      <div>
        {p.kind === 'founding'
          ? <span className="ad-kpi__value" style={{ fontSize: '1.4rem' }}>{p.foundingDays || 30} days <span className="ad-sub" style={{ display: 'inline' }}>complimentary</span></span>
          : p.kind === 'free' ? <span className="ad-kpi__value" style={{ fontSize: '1.4rem' }}>Free</span>
            : <span className="ad-kpi__value" style={{ fontSize: '1.4rem' }}>{money(p.currentPriceCents)} <span className="ad-sub" style={{ display: 'inline' }}>{PER[p.interval]}</span></span>}
        {p.trialDays > 0 && <span className="ad-sub">{p.trialDays}-day free trial</span>}
        {next && <span className="ad-sub" style={{ color: 'var(--ad-orange)' }}><FiClock aria-hidden="true" /> {money(next.newPriceCents)} for new subscribers from {fmtDate(next.effectiveAt)}, members from {fmtDate(next.existingFrom)}</span>}
      </div>
      {p.description && <p className="ad-hint" style={{ margin: 0 }}>{p.description}</p>}
      <p className="ad-hint" style={{ margin: 0 }}><FiInfo aria-hidden="true" /> {limitSummary(p, features)}</p>
      <div className="ad-actions" style={{ fontSize: '0.82rem', color: 'var(--ad-muted)' }}>
        <span><FiUsers aria-hidden="true" /> {num(p.members)} member{p.members === 1 ? '' : 's'}</span>
        {p.kind === 'paid' && <span><FiTrendingUp aria-hidden="true" /> {money(p.mrrCents, { whole: true })} a month</span>}
      </div>
      {canEdit && (
        <div className="ad-actions" style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--ad-border)' }}>
          <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={onEdit}><FiEdit2 aria-hidden="true" />Edit</button>
          {p.kind === 'paid' && p.status !== 'draft' && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={onPrice}><FiDollarSign aria-hidden="true" />Change price</button>}
          {p.status === 'draft' && <button type="button" className="ad-btn ad-btn--green ad-btn--sm" onClick={() => onAct('publish')}><FiSend aria-hidden="true" />Publish</button>}
          {p.status === 'active' && !(p.system && ['professional', 'standard'].includes(p.key)) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => onAct('archive')}><FiArchive aria-hidden="true" />Archive</button>}
          {p.status === 'archived' && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => onAct('restore')}><FiRotateCcw aria-hidden="true" />Restore</button>}
          {!p.system && !p.members && p.status !== 'active' && <button type="button" className="ad-btn ad-btn--icon is-danger" onClick={() => onAct('remove')} aria-label={`Delete ${p.name}`}><FiTrash2 /></button>}
        </div>
      )}
    </div>
  )
}

/* Shared form sections */
function DetailsFields({ f, set, lockAudience }) {
  return (
    <div className="ad-form">
      {!lockAudience && (
        <div className="ad-field"><span className="ad-label">Who is it for?</span>
          <div className="ad-tabs ad-tabs--pills" role="radiogroup">
            {[['employer', 'Employers', FiBriefcase], ['professional', 'Healthcare professionals', FiUser]].map(([v, l, I]) => (
              <button key={v} type="button" role="radio" aria-checked={f.audience === v} className={`ad-tab${f.audience === v ? ' is-active' : ''}`} onClick={() => set({ audience: v })}><I aria-hidden="true" />{l}</button>
            ))}
          </div>
        </div>
      )}
      <div className="ad-field"><label className="ad-label" htmlFor="pl-n">Package name</label><input id="pl-n" className="ad-input" value={f.name} maxLength={80} onChange={e => set({ name: e.target.value })} placeholder="e.g. Starter" /></div>
      <div className="ad-field"><label className="ad-label" htmlFor="pl-d">Short description</label><input id="pl-d" className="ad-input" value={f.description} maxLength={300} onChange={e => set({ description: e.target.value })} placeholder="Shown under the name on the pricing page" /></div>
      <div className="ad-field"><label className="ad-label" htmlFor="pl-f">Feature list</label><textarea id="pl-f" className="ad-textarea" value={f.featuresText} onChange={e => set({ featuresText: e.target.value })} placeholder={'One line per feature, e.g.\nSearch healthcare professionals\nUp to 10 interview requests a month'} /><span className="ad-hint">Shown as a checklist on the pricing page and at checkout. Up to 15 lines.</span></div>
    </div>
  )
}
function PriceFields({ f, set, lockPrice, lockInterval }) {
  return (
    <div className="ad-form">
      <div className="ad-form-row">
        <div className="ad-field"><label className="ad-label" htmlFor="pl-i">Billing</label>
          <select id="pl-i" className="ad-select" value={f.interval} disabled={lockInterval} onChange={e => set({ interval: e.target.value, ...(e.target.value === 'free' ? { price: '0', trialDays: 0 } : {}) })}>
            {Object.entries(INTERVAL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {lockInterval && <span className="ad-hint">Can't change while the package has members.</span>}
        </div>
        {f.interval !== 'free' && <div className="ad-field"><label className="ad-label" htmlFor="pl-p">Price (USD)</label><input id="pl-p" className="ad-input" inputMode="decimal" value={f.price} disabled={lockPrice} onChange={e => set({ price: e.target.value })} placeholder="49.00" /><span className="ad-hint">{lockPrice ? 'Live package: use "Change price" so members get notice.' : `Per ${INTERVAL_LABEL[f.interval].toLowerCase().replace('every ', '').replace('ly', '')}. Tax is added (or included) by the Tax & VAT settings.`}</span></div>}
      </div>
      {f.interval !== 'free' && <div className="ad-field"><label className="ad-label" htmlFor="pl-t">Free trial (days)</label><input id="pl-t" type="number" min={0} max={90} className="ad-input" value={f.trialDays} onChange={e => set({ trialDays: e.target.value })} /><span className="ad-hint">0 for no trial. One trial per employer per package. The first payment is due when the trial ends.</span></div>}
      {f.kind === 'founding' && <div className="ad-field"><label className="ad-label" htmlFor="pl-fd">Complimentary days</label><input id="pl-fd" type="number" min={1} max={365} className="ad-input" value={f.foundingDays} onChange={e => set({ foundingDays: e.target.value })} /><span className="ad-hint">Applies to Founding activations from now on.</span></div>}
      {f.kind !== 'founding' && (
        <div className="ad-field"><span className="ad-label">Visibility</span>
          <div className="ad-tabs ad-tabs--pills" role="radiogroup">
            {[['public', 'Public: on the pricing page'], ['hidden', 'Hidden: direct link or assigned by an admin']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.visibility === v} disabled={f.system} className={`ad-tab${f.visibility === v ? ' is-active' : ''}`} onClick={() => set({ visibility: v })}>{l}</button>)}
          </div>
        </div>
      )}
      <div className="ad-form-row">
        <div className="ad-field"><label className="ad-label" htmlFor="pl-o">Display order</label><input id="pl-o" type="number" min={0} max={1000} className="ad-input" value={f.order} onChange={e => set({ order: e.target.value })} /><span className="ad-hint">Lower numbers come first.</span></div>
        <label className="ad-check" style={{ alignSelf: 'center' }}><input type="checkbox" checked={!!f.popular} onChange={e => set({ popular: e.target.checked })} />Show a "Most popular" label</label>
      </div>
    </div>
  )
}
function LimitFields({ f, set, features }) {
  const list = features[f.audience] || []
  const get = key => f.limits.find(l => l.key === key) || { key, included: true, perMonth: null }
  const put = (key, patch) => set({ limits: list.map(x => (x.key === key ? { ...get(x.key), ...patch } : get(x.key))) })
  return (
    <div>
      {list.map(feat => {
        const l = get(feat.key)
        const limited = l.perMonth !== null && l.perMonth !== undefined
        return (
          <div key={feat.key} className="ad-ui-row">
            <div className="ad-ui-row__text">
              <strong id={`lim-${feat.key}`}>{feat.label}{feat.comingSoon && <Pill status="info">Next release</Pill>}</strong>
              {feat.note && <span>{feat.note}</span>}
            </div>
            <div className="ad-ui-row__side" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {l.included && feat.countable !== false && (
                <>
                  <label className="ad-check" style={{ fontSize: '0.8rem' }}><input type="checkbox" checked={!limited} onChange={e => put(feat.key, { perMonth: e.target.checked ? null : 10 })} />Unlimited</label>
                  {limited && <input type="number" min={0} max={100000} className="ad-input" style={{ width: 90, minHeight: 34 }} aria-label={`${feat.label} per month`} value={l.perMonth} onChange={e => put(feat.key, { perMonth: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) })} />}
                  {limited && <span className="ad-sub" style={{ minWidth: 0 }}>{feat.unit}</span>}
                </>
              )}
              <span className="ad-sub" style={{ minWidth: 60, textAlign: 'right' }}>{l.included ? 'Included' : 'Not included'}</span>
              <Switch on={l.included} label={`${feat.label}: ${l.included ? 'included' : 'not included'}`} onChange={v => put(feat.key, { included: v })} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
const toForm = p => ({
  audience: p.audience, kind: p.kind, system: !!p.system, name: p.name || '', description: p.description || '', featuresText: (p.features || []).join('\n'),
  interval: p.interval || 'month', price: p.kind === 'paid' ? dollars(p.currentPriceCents ?? p.priceCents) : '0', trialDays: p.trialDays || 0,
  visibility: p.visibility || 'public', order: p.order ?? 100, popular: !!p.popular, limits: p.limits || [], foundingDays: p.foundingDays || 30,
})
const toBody = f => ({
  name: f.name.trim(), description: f.description.trim(), features: f.featuresText.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 15),
  interval: f.interval, trialDays: Number(f.trialDays) || 0, visibility: f.visibility, order: Number(f.order) || 0, popular: !!f.popular,
  limits: f.limits.map(l => ({ key: l.key, included: !!l.included, perMonth: l.perMonth === null || l.perMonth === undefined ? null : Number(l.perMonth) })),
})

function PlanWizard({ audience, features, onClose, onSaved }) {
  const [step, setStep] = useState(0)
  const [f, setF] = useState(() => ({ ...toForm({ audience, interval: 'month', kind: 'paid', limits: (features[audience] || []).map(x => ({ key: x.key, included: true, perMonth: null })) }), price: '' }))
  const [busy, setBusy] = useState(false)
  const set = patch => setF(x => {
    const n = { ...x, ...patch }
    if (patch.audience && patch.audience !== x.audience) n.limits = (features[patch.audience] || []).map(k => ({ key: k.key, included: true, perMonth: null }))
    return n
  })
  const priceOk = f.interval === 'free' || cents(f.price) >= 100
  const ok = [f.name.trim().length >= 2, priceOk, true, true][step]
  async function save(status) {
    setBusy(true)
    try { await plansApi.create({ ...toBody(f), audience: f.audience, priceCents: f.interval === 'free' ? 0 : cents(f.price), status }); toast.success(status === 'active' ? `${f.name} is live.` : `${f.name} saved as a draft.`); onSaved() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  const sum = limitSummary({ audience: f.audience, limits: f.limits }, features)
  return (
    <Modal size="lg" title="New package" onClose={onClose}>
      <Steps steps={['Details', 'Price & billing', 'What it unlocks', 'Review']} current={step} />
      {step === 0 && <DetailsFields f={f} set={set} />}
      {step === 1 && <PriceFields f={f} set={set} />}
      {step === 2 && <LimitFields f={f} set={set} features={features} />}
      {step === 3 && (
        <div className="ad-form">
          <dl className="ad-dl">
            <dt>For</dt><dd>{f.audience === 'professional' ? 'Healthcare professionals' : 'Employers'}</dd>
            <dt>Name</dt><dd>{f.name}</dd>
            <dt>Price</dt><dd>{f.interval === 'free' ? 'Free' : `${money(cents(f.price))} ${PER[f.interval]}`}{Number(f.trialDays) > 0 ? ` · ${f.trialDays}-day free trial` : ''}</dd>
            <dt>Visibility</dt><dd>{f.visibility === 'public' ? 'Public (pricing page)' : 'Hidden (direct link or admin)'}</dd>
            <dt>Unlocks</dt><dd>{sum}</dd>
            <dt>Feature list</dt><dd>{toBody(f).features.join(' · ') || '—'}</dd>
          </dl>
          <Alert kind="info">Save as a draft to check it first, or publish it now.</Alert>
        </div>
      )}
      <div className="ad-wizard__foot">
        <button type="button" className="ad-btn ad-btn--outline" onClick={() => (step ? setStep(step - 1) : onClose())}>{step ? 'Back' : 'Cancel'}</button>
        {step < 3 ? <button type="button" className="ad-btn ad-btn--primary" disabled={!ok} onClick={() => setStep(step + 1)}>Next</button> : (
          <div className="ad-actions">
            <button type="button" className="ad-btn ad-btn--outline" disabled={busy} onClick={() => save('draft')}>Save as draft</button>
            <button type="button" className="ad-btn ad-btn--green" disabled={busy} onClick={() => save('active')}><FiSend aria-hidden="true" />Publish now</button>
          </div>
        )}
      </div>
    </Modal>
  )
}

function EditPlan({ plan, features, onClose, onSaved, onPrice }) {
  const [tab, setTab] = useState('details')
  const [f, setF] = useState(() => toForm(plan))
  const [busy, setBusy] = useState(false)
  const set = patch => setF(x => ({ ...x, ...patch }))
  const draft = plan.status === 'draft'
  async function save() {
    setBusy(true)
    try {
      const body = toBody(f)
      if (draft && f.interval !== 'free') body.priceCents = cents(f.price)
      if (plan.kind === 'founding') body.foundingDays = Number(f.foundingDays)
      if (plan.members || plan.system) delete body.interval
      await plansApi.update(plan._id, body)
      toast.success('Package saved.'); onSaved()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal size="lg" title={`Edit: ${plan.name}`} subtitle={`${plan.members} member${plan.members === 1 ? '' : 's'}. Text and limit changes apply straight away.`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button>{plan.kind === 'paid' && !draft && <button type="button" className="ad-btn ad-btn--outline" onClick={onPrice}><FiDollarSign aria-hidden="true" />Change price</button>}<button type="button" className="ad-btn ad-btn--primary" disabled={busy || f.name.trim().length < 2} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button></>}>
      <div style={{ margin: '-8px -22px 16px' }}><Tabs value={tab} onChange={setTab} tabs={[{ key: 'details', label: 'Details' }, { key: 'price', label: 'Price & settings' }, { key: 'limits', label: 'What it unlocks' }, plan.kind === 'paid' && { key: 'history', label: 'Price history', count: plan.history?.length }]} /></div>
      {tab === 'details' && <DetailsFields f={f} set={set} lockAudience />}
      {tab === 'price' && <PriceFields f={f} set={set} lockPrice={!draft} lockInterval={!!plan.members || plan.system} />}
      {tab === 'limits' && <LimitFields f={f} set={set} features={features} />}
      {tab === 'history' && (
        (plan.history || []).length ? (
          <ul className="ad-timeline">{plan.history.slice().reverse().map(c => (
            <li key={c._id}><strong>{money(c.oldPriceCents)} → {money(c.newPriceCents)}</strong>
              <span className="ad-sub">New subscribers from {fmtDate(c.effectiveAt)} · members from {fmtDate(c.existingFrom)} · {c.notified} notified{c.reason ? ` · ${c.reason}` : ''}</span>
              <time>{fmtDate(c.createdAt)} by {c.createdBy}</time>
              {(new Date(c.effectiveAt) > new Date() || new Date(c.existingFrom) > new Date()) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={async () => { if (await confirmDialog({ title: 'Cancel this price change?', message: 'Prices stay as they are. Members who were notified are not emailed again.', confirmText: 'Cancel change' })) plansApi.cancelChange(plan._id, c._id).then(() => { toast.success('Price change cancelled.'); onSaved() }).catch(e => toast.error(e.message)) }}><FiXCircle aria-hidden="true" />Cancel this change</button>}
            </li>
          ))}</ul>
        ) : <Empty>No price changes yet. The price has been {money(plan.priceCents)} since the package was created.</Empty>
      )}
    </Modal>
  )
}

function PriceChange({ plan, noticeDays, onClose, onSaved }) {
  const [price, setPrice] = useState(dollars(plan.currentPriceCents))
  const [date, setDate] = useState(today())
  const [reason, setReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [pv, setPv] = useState(null)
  const [busy, setBusy] = useState(false)
  const c = cents(price)
  useEffect(() => {
    if (!(c >= 100) || c === plan.currentPriceCents) { setPv(null); return }
    const t = setTimeout(() => plansApi.previewPrice(plan._id, c, date).then(setPv).catch(() => setPv(null)), 300)
    return () => clearTimeout(t)
  }, [c, date, plan._id, plan.currentPriceCents])
  async function save() {
    setBusy(true)
    try { const r = await plansApi.changePrice(plan._id, { priceCents: c, effectiveAt: date, reason, notify }); toast.success(`Price change saved. ${r.members} member${r.members === 1 ? '' : 's'} affected${notify ? `, ${r.notified} emailed` : ''}.`); onSaved() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title={`Change the price of ${plan.name}`} subtitle={`Now ${money(plan.currentPriceCents)} ${PER[plan.interval]}`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || !pv} onClick={save}>{busy ? 'Saving…' : 'Save price change'}</button></>}>
      <div className="ad-form">
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="pc-p">New price (USD)</label><input id="pc-p" className="ad-input" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="pc-d">New subscribers pay it from</label><input id="pc-d" type="date" className="ad-input" min={today()} value={date} onChange={e => setDate(e.target.value)} /></div>
        </div>
        {pv && (
          <Alert kind={pv.increase ? 'warning' : 'success'}>
            <strong>{money(pv.oldPriceCents)} → {money(pv.newPriceCents)}</strong>{' '}
            New subscribers pay it from <strong>{fmtDate(pv.effectiveAt)}</strong>.{' '}
            {pv.members ? <>The {pv.members} current member{pv.members === 1 ? '' : 's'} pay it from their first renewal on or after <strong>{fmtDate(pv.existingFrom)}</strong>{pv.increase ? ` (${noticeDays} days' notice)` : ''}{pv.firstMemberRenewal ? `; the first is on ${fmtDate(pv.firstMemberRenewal)}` : ''}.</> : 'There are no current members to notify.'}
            {' '}Employers with a custom price are not affected.
          </Alert>
        )}
        <div className="ad-field"><label className="ad-label" htmlFor="pc-r">Reason (optional)</label><input id="pc-r" className="ad-input" value={reason} maxLength={300} onChange={e => setReason(e.target.value)} placeholder="Recorded in the price history and audit log" /></div>
        <label className="ad-check"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Email current members now with the new price and the date it applies to them</label>
      </div>
    </Modal>
  )
}

function Codes({ plans, canEdit }) {
  const [codes, setCodes] = useState(null)
  const [adding, setAdding] = useState(false)
  const load = useCallback(() => plansApi.codes().then(setCodes).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const names = useMemo(() => Object.fromEntries(plans.map(p => [p._id, p.name])), [plans])
  const toggle = async c => { try { await plansApi.updateCode(c._id, { active: !c.active }); toast.success(c.active ? `${c.code} switched off.` : `${c.code} switched on.`); load() } catch (e) { toast.error(e.message) } }
  const remove = async c => { if (await confirmDialog({ title: `Delete ${c.code}?`, message: 'Only codes that were never used can be deleted.', confirmText: 'Delete' })) plansApi.removeCode(c._id).then(() => { toast.success('Code deleted.'); load() }).catch(e => toast.error(e.message)) }
  return (
    <Card title="Discount codes" subtitle="Employers enter a code at checkout. The discount comes off the package price before tax." flush actions={canEdit && <button type="button" className="ad-btn ad-btn--primary ad-btn--sm" onClick={() => setAdding(true)}><FiPlus aria-hidden="true" />New code</button>}>
      <DataTable rows={codes || []} loading={!codes} rowKey={c => c._id} empty="No discount codes yet." columns={[
        { key: 'code', label: 'Code', main: true, render: c => <><strong className="ad-mono">{c.code}</strong>{c.description && <span className="ad-sub">{c.description}</span>}</> },
        { key: 'off', label: 'Discount', render: c => c.text },
        { key: 'for', label: 'Applies to', render: c => (c.planIds?.length ? c.planIds.map(id => names[id] || 'Removed package').join(', ') : 'All paid packages') },
        { key: 'used', label: 'Used', render: c => `${num(c.redemptions)}${c.maxRedemptions ? ` of ${num(c.maxRedemptions)}` : ''}` },
        { key: 'exp', label: 'Expires', render: c => (c.expiresAt ? fmtDate(c.expiresAt) : 'Never') },
        { key: 'st', label: 'Status', render: c => <Pill status={c.active && !(c.expiresAt && new Date(c.expiresAt) < new Date()) ? 'active' : 'inactive'}>{!c.active ? 'Off' : c.expiresAt && new Date(c.expiresAt) < new Date() ? 'Expired' : 'Active'}</Pill> },
        { key: 'a', label: '', render: c => canEdit && <div className="ad-actions" style={{ flexWrap: 'nowrap' }}><Switch on={c.active} label={`${c.code}: ${c.active ? 'on' : 'off'}`} onChange={() => toggle(c)} />{!c.redemptions && <button type="button" className="ad-btn ad-btn--icon is-danger" onClick={() => remove(c)} aria-label={`Delete ${c.code}`}><FiTrash2 /></button>}</div> },
      ]} />
      {adding && <NewCode plans={plans.filter(p => p.kind === 'paid' && p.audience === 'employer' && p.status !== 'archived')} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load() }} />}
    </Card>
  )
}

function NewCode({ plans, onClose, onSaved }) {
  const [f, setF] = useState({ code: '', description: '', kind: 'percent', value: '20', duration: 'once', periods: 3, planIds: [], max: '', expires: '' })
  const [busy, setBusy] = useState(false)
  const set = patch => setF(x => ({ ...x, ...patch }))
  const value = f.kind === 'percent' ? Number(f.value) : cents(f.value)
  const valid = /^[A-Za-z0-9_-]{3,30}$/.test(f.code) && value >= 1 && (f.kind !== 'percent' || value <= 100)
  async function save() {
    setBusy(true)
    try {
      await plansApi.createCode({ code: f.code, description: f.description, kind: f.kind, value, duration: f.duration, periods: f.duration === 'repeating' ? Number(f.periods) : undefined, planIds: f.planIds, maxRedemptions: f.max ? Number(f.max) : null, expiresAt: f.expires || null })
      toast.success(`Code ${f.code.toUpperCase()} created.`); onSaved()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title="New discount code" onClose={onClose} footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || !valid} onClick={save}>{busy ? 'Saving…' : 'Create code'}</button></>}>
      <div className="ad-form">
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="dc-c">Code</label><input id="dc-c" className="ad-input ad-mono" value={f.code} maxLength={30} onChange={e => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} placeholder="WELCOME20" /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="dc-d">Note (optional)</label><input id="dc-d" className="ad-input" value={f.description} maxLength={200} onChange={e => set({ description: e.target.value })} /></div>
        </div>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="dc-k">Discount type</label><select id="dc-k" className="ad-select" value={f.kind} onChange={e => set({ kind: e.target.value })}><option value="percent">Percentage off</option><option value="amount">Amount off (USD)</option></select></div>
          <div className="ad-field"><label className="ad-label" htmlFor="dc-v">{f.kind === 'percent' ? 'Percent' : 'Amount (USD)'}</label><input id="dc-v" className="ad-input" inputMode="decimal" value={f.value} onChange={e => set({ value: e.target.value })} /></div>
        </div>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="dc-du">How long</label><select id="dc-du" className="ad-select" value={f.duration} onChange={e => set({ duration: e.target.value })}><option value="once">First payment only</option><option value="repeating">First few payments</option><option value="forever">Every payment</option></select></div>
          {f.duration === 'repeating' && <div className="ad-field"><label className="ad-label" htmlFor="dc-p">Number of payments</label><input id="dc-p" type="number" min={1} max={36} className="ad-input" value={f.periods} onChange={e => set({ periods: e.target.value })} /></div>}
        </div>
        <div className="ad-field"><span className="ad-label">Applies to</span>
          <div className="ad-perm-grid" style={{ paddingTop: 0 }}>
            {plans.map(p => <label key={p._id} className="ad-perm"><input type="checkbox" checked={f.planIds.includes(p._id)} onChange={e => set({ planIds: e.target.checked ? [...f.planIds, p._id] : f.planIds.filter(x => x !== p._id) })} /><span>{p.name}</span></label>)}
          </div>
          <span className="ad-hint">Check none for every paid employer package.</span>
        </div>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="dc-m">Usage limit (optional)</label><input id="dc-m" type="number" min={1} className="ad-input" value={f.max} onChange={e => set({ max: e.target.value })} placeholder="No limit" /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="dc-e">Expires (optional)</label><input id="dc-e" type="date" min={today()} className="ad-input" value={f.expires} onChange={e => set({ expires: e.target.value })} /></div>
        </div>
        {valid && <Alert kind="info"><FiCheckCircle aria-hidden="true" /> {f.code.toUpperCase()}: {f.kind === 'percent' ? `${value}% off` : `${money(value)} off`} {f.duration === 'forever' ? 'every payment' : f.duration === 'repeating' ? `the first ${f.periods} payments` : 'the first payment'}.</Alert>}
      </div>
    </Modal>
  )
}

/* Premium training lessons (Phase 3b): only professionals whose package includes "Premium training" open them. */
function PremiumLessons({ canEdit }) {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => plansApi.lessons().then(r => setList(r.lessons)).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  async function toggle(l, premium) {
    setBusy(l._id)
    try { await plansApi.setPremium(l._id, premium); toast.success(`"${l.title}" is ${premium ? 'now premium' : 'open to everyone'}.`); setList(x => x.map(y => (y._id === l._id ? { ...y, premium } : y))) } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  const premiumCount = (list || []).filter(l => l.premium).length
  return (
    <div style={{ marginTop: 20 }}>
      <Card title="Premium training lessons" subtitle={list ? `${premiumCount} of ${list.length} lessons are premium. Others stay free for every professional. Completed lessons and certificates are always kept.` : 'Loading lessons…'} flush>
        <DataTable rows={list || []} loading={!list} rowKey={l => l._id} empty="No training lessons yet." columns={[
          { key: 'title', label: 'Lesson', main: true, render: l => <><strong>{l.title}</strong><span className="ad-sub">{l.category} · {l.difficulty} · {l.duration} min{l.isActive === false ? ' · hidden' : ''}</span></> },
          { key: 'premium', label: 'Premium', render: l => <Switch on={!!l.premium} disabled={!canEdit || busy === l._id} label={`${l.title}: ${l.premium ? 'premium' : 'free'}`} onChange={v => toggle(l, v)} /> },
        ]} />
      </Card>
    </div>
  )
}
