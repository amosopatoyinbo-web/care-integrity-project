import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiUser, FiBriefcase, FiMapPin, FiRefreshCw, FiNavigation, FiFilter, FiEdit2, FiSearch } from 'react-icons/fi'
import { adminLocationApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, DataTable, Pill, Modal, Alert, FilterPill, num } from '../ui'

/* Admin → Location Tools (Phase 5b): profiles without a map position do not appear in distance searches.
   Find them, look them up again, set a ZIP code or a position by hand, and check distances. */
const REASON = { zip_unknown: ['Unknown ZIP code', 'inactive'], not_looked_up: ['Can be placed', 'pending'], text_unknown: ['Location not recognised', 'inactive'], nothing: ['No ZIP or location', 'soft'] }
const TYPE_LABEL = { caregiver: 'Professional', agency: 'Employer' }

export default function LocationTools() {
  const [type, setType] = useState('')
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState('')
  const [fix, setFix] = useState(null)
  const load = useCallback(() => { setData(null); adminLocationApi.missing({ type }).then(setData).catch(e => toast.error(e.message)) }, [type])
  useEffect(() => { load() }, [load])
  async function lookup(r) {
    setBusy(r.id)
    try { await adminLocationApi.lookup(r.type, r.id); toast.success(`${r.name} is now on the map.`); load() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  async function lookupAll() {
    const n = (data?.totals.caregiver.fixable || 0) + (data?.totals.agency.fixable || 0)
    if (!(await confirmDialog({ title: 'Look up every missing position again?', message: `${n} profile${n === 1 ? '' : 's'} can be placed from their ZIP code or location. Profiles that cannot be placed are left as they are.`, confirmText: 'Look up all' }))) return
    setBusy('all')
    try { const r = await adminLocationApi.lookupAll(); toast.success(`Placed ${r.caregiver.placed} professional${r.caregiver.placed === 1 ? '' : 's'} and ${r.agency.placed} employer${r.agency.placed === 1 ? '' : 's'}.`); load() } catch (e) { toast.error(e.message) } finally { setBusy('') }
  }
  const t = data?.totals
  const pct = x => (x?.total ? Math.round((x.placed / x.total) * 100) : 100)
  return (
    <>
      <PageHeader title="Location Tools" subtitle="Profiles without a map position are left out of distance searches. Find and fix them here." crumbs={[{ label: 'Settings' }, { label: 'Location Tools' }]}
        actions={<button type="button" className="ad-btn ad-btn--primary" disabled={!t || busy === 'all' || !(t.caregiver.fixable + t.agency.fixable)} onClick={lookupAll}><FiRefreshCw aria-hidden="true" />{busy === 'all' ? 'Looking up…' : 'Look up all again'}</button>} />
      <RequirePerm perm="settings.location">
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiUser} color="green" label="Professionals on the map" value={t ? `${num(t.caregiver.placed)} of ${num(t.caregiver.total)}` : '—'} sub={t ? `${pct(t.caregiver)}% · ${num(t.caregiver.missing)} missing` : ' '} />
          <Kpi icon={FiBriefcase} color="blue" label="Employers on the map" value={t ? `${num(t.agency.placed)} of ${num(t.agency.total)}` : '—'} sub={t ? `${pct(t.agency)}% · ${num(t.agency.missing)} missing` : ' '} />
          <Kpi icon={FiMapPin} color="orange" label="Can be fixed automatically" value={t ? num(t.caregiver.fixable + t.agency.fixable) : '—'} sub="from their ZIP code or location" />
        </div>
        <div className="ad-grid ad-grid--main" style={{ alignItems: 'start' }}>
          <Card title="Profiles without a map position" flush>
            <div className="ad-filters">
              <FilterPill icon={FiFilter} label="Type" value={type} options={[{ value: '', label: 'All profiles' }, { value: 'caregiver', label: 'Professionals' }, { value: 'agency', label: 'Employers' }]} onChange={setType} />
            </div>
            <DataTable rows={data?.data || []} loading={!data} rowKey={r => `${r.type}-${r.id}`} empty="Every profile is on the map."
              columns={[
                { key: 'name', label: 'Profile', main: true, render: r => <><strong>{r.userId ? <Link to={`/admin/users/${r.userId}`}>{r.name}</Link> : r.name}</strong><span className="ad-sub">{TYPE_LABEL[r.type]}</span></> },
                { key: 'zip', label: 'ZIP · location', render: r => <><span>{r.zipCode || <span className="ad-sub">No ZIP</span>}</span><span className="ad-sub">{r.location || '—'}</span></> },
                { key: 'reason', label: 'Problem', render: r => <><Pill status={(REASON[r.reason] || [])[1] || 'soft'}>{(REASON[r.reason] || [r.reason])[0]}</Pill><span className="ad-sub">{r.message}</span></> },
                { key: 'act', label: '', render: r => (
                  <span className="ad-actions" style={{ flexWrap: 'wrap' }}>
                    {r.canLookUp && <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={busy === r.id} onClick={() => lookup(r)}><FiSearch aria-hidden="true" />Look up</button>}
                    <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setFix(r)}><FiEdit2 aria-hidden="true" />Fix</button>
                  </span>) },
              ]} />
          </Card>
          <Distance />
        </div>
        <p className="ad-hint" style={{ marginTop: 12 }}>Positions are the centre of the ZIP code area (or town), never a street address. They are looked up on our server from US Census data.</p>
      </RequirePerm>
      {fix && <FixModal r={fix} onClose={() => setFix(null)} onDone={() => { setFix(null); load() }} />}
    </>
  )
}

function Distance() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  async function go(e) {
    e.preventDefault()
    if (!/^\d{5}$/.test(from.trim()) || !/^\d{5}$/.test(to.trim())) { toast.error('Enter two 5-digit ZIP codes.'); return }
    setBusy(true)
    try { setR(await adminLocationApi.distance(from.trim(), to.trim())) } catch (err) { setR(null); toast.error(err.message) } finally { setBusy(false) }
  }
  return (
    <Card title={<h2><FiNavigation aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Distance check</h2>} subtitle="Straight-line distance between two ZIP codes, as distance search uses it.">
      <form onSubmit={go}>
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="lt-from">From ZIP</label><input id="lt-from" className="ad-input" inputMode="numeric" maxLength={5} value={from} onChange={e => setFrom(e.target.value.replace(/\D/g, ''))} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="lt-to">To ZIP</label><input id="lt-to" className="ad-input" inputMode="numeric" maxLength={5} value={to} onChange={e => setTo(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <button type="submit" className="ad-btn ad-btn--outline" disabled={busy}>{busy ? 'Checking…' : 'Check distance'}</button>
      </form>
      {r && <div style={{ marginTop: 14 }} role="status"><Alert kind="success"><strong>{r.miles} miles</strong> between {r.from.zip} and {r.to.zip}.</Alert></div>}
    </Card>
  )
}

function FixModal({ r, onClose, onDone }) {
  const [mode, setMode] = useState('zip')
  const [zip, setZip] = useState(r.zipCode || '')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      if (mode === 'zip') {
        if (!/^\d{5}$/.test(zip.trim())) { toast.error('Enter a 5-digit ZIP code.'); setBusy(false); return }
        await adminLocationApi.setZip(r.type, r.id, zip.trim())
      } else {
        const a = Number(lat), b = Number(lng)
        if (!Number.isFinite(a) || !Number.isFinite(b) || a < 17 || a > 72 || b < -180 || b > -64) { toast.error('Enter a latitude from 17 to 72 and a longitude from -180 to -64 (United States).'); setBusy(false); return }
        await adminLocationApi.setPoint(r.type, r.id, a, b)
      }
      toast.success(`${r.name} is now on the map.`); onDone()
    } catch (e) { toast.error(e.message); setBusy(false) }
  }
  return (
    <Modal title={`Fix the position of ${r.name}`} subtitle={`${TYPE_LABEL[r.type]} · ${r.message}`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="ad-field" role="radiogroup" aria-label="How to fix">
        <label className="ad-check"><input type="radio" name="lt-mode" checked={mode === 'zip'} onChange={() => setMode('zip')} /><span><strong>Set the ZIP code</strong><span className="ad-sub">Also changes the ZIP code shown on the profile. Use the one the member gave you.</span></span></label>
        <label className="ad-check" style={{ marginTop: 8 }}><input type="radio" name="lt-mode" checked={mode === 'point'} onChange={() => setMode('point')} /><span><strong>Set the position by hand</strong><span className="ad-sub">Only the map position changes; the profile text stays as it is.</span></span></label>
      </div>
      {mode === 'zip' ? (
        <div className="ad-field"><label className="ad-label" htmlFor="lt-zip">ZIP code</label><input id="lt-zip" className="ad-input" inputMode="numeric" maxLength={5} value={zip} onChange={e => setZip(e.target.value.replace(/\D/g, ''))} /></div>
      ) : (
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="lt-lat">Latitude</label><input id="lt-lat" className="ad-input" inputMode="decimal" value={lat} onChange={e => setLat(e.target.value)} placeholder="38.2527" /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="lt-lng">Longitude</label><input id="lt-lng" className="ad-input" inputMode="decimal" value={lng} onChange={e => setLng(e.target.value)} placeholder="-85.7585" /></div>
        </div>
      )}
    </Modal>
  )
}
