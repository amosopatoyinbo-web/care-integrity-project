import { useEffect, useState } from 'react'
import { FiMail, FiHardDrive, FiCreditCard, FiDollarSign, FiMapPin, FiDatabase, FiVideo, FiPlay, FiLink } from 'react-icons/fi'
import { adminSystemApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Pill, Alert } from '../ui'

/* Admin → Integrations (Phase 5a): whether each connected service is set up, plus a read-only connection test.
   Secret values are never sent to the browser, only whether they are set. */
const ICONS = { email: FiMail, storage: FiHardDrive, stripe: FiCreditCard, paypal: FiDollarSign, location: FiMapPin, database: FiDatabase, google: FiVideo }
const LABELS = { sender: 'Sender', deliveryTracking: 'Delivery tracking', publicBucket: 'Public bucket', privateBucket: 'Private bucket', mode: 'Mode', webhook: 'Webhook', source: 'Data', state: 'Connection', method: 'Connected with', calendar: 'Calendar' }
const labelOf = k => LABELS[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())

export default function Integrations() {
  const [list, setList] = useState(null)
  const [tests, setTests] = useState({})
  const [busy, setBusy] = useState('')
  useEffect(() => { adminSystemApi.integrations().then(r => setList(r.integrations)).catch(e => toast.error(e.message)) }, [])
  async function test(key) {
    setBusy(key)
    try { const r = await adminSystemApi.test(key); setTests(t => ({ ...t, [key]: r })) } catch (e) { setTests(t => ({ ...t, [key]: { ok: false, message: e.message } })) } finally { setBusy('') }
  }
  const missing = list ? list.filter(i => !i.configured).length : 0
  return (
    <>
      <PageHeader title="Integrations" subtitle="The outside services the platform uses, whether each one is set up, and a safe connection test." crumbs={[{ label: 'System' }, { label: 'Integrations' }]} />
      <RequirePerm perm="system.view">
        <div className="ad-grid" style={{ marginBottom: 16 }}>
          <Alert kind="info">Keys and passwords are set on the API service in Railway and are never shown here. A test only reads from the service: it sends no email, moves no money and changes no files.</Alert>
          {list && missing > 0 && <p className="ad-hint" style={{ margin: 0 }}>{missing} service{missing === 1 ? ' is' : 's are'} not set up yet.</p>}
        </div>
        <div className="ad-grid ad-grid--2">
          {!list ? [1, 2, 3, 4].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 220 }} />) : list.map(i => {
            const Icon = ICONS[i.key] || FiLink
            const t = tests[i.key]
            return (
              <Card key={i.key} title={<h2><Icon aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />{i.name}</h2>} subtitle={i.purpose}
                actions={<Pill status={i.configured ? 'active' : 'inactive'}>{i.configured ? 'Set up' : 'Not set up'}</Pill>}
                footer={i.testable ? (
                  <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={busy === i.key || !i.configured} onClick={() => test(i.key)}><FiPlay aria-hidden="true" />{busy === i.key ? 'Testing…' : 'Test connection'}</button>
                ) : <span className="ad-sub">No connection test for this service.</span>}>
                <dl className="ad-dl">
                  {Object.entries(i.details || {}).map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{labelOf(k)}</dt><dd>{v}</dd></div>)}
                </dl>
                {!i.configured && <p className="ad-hint" style={{ marginTop: 12 }}>{i.fix}</p>}
                {t && (
                  <div style={{ marginTop: 12 }}>
                    <Alert kind={t.ok ? 'success' : 'danger'}>
                      {t.message}{typeof t.ms === 'number' ? ` (${t.ms} ms)` : ''}
                      {t.details && Object.keys(t.details).length > 0 && <span className="ad-sub" style={{ display: 'block', marginTop: 4 }}>{Object.entries(t.details).map(([k, v]) => `${labelOf(k)}: ${v}`).join(' · ')}</span>}
                    </Alert>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </RequirePerm>
    </>
  )
}
