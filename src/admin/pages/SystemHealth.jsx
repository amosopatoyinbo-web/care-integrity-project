import { useCallback, useEffect, useState } from 'react'
import { FiActivity, FiAlertTriangle, FiDatabase, FiMail, FiRefreshCw, FiHardDrive, FiGitCommit } from 'react-icons/fi'
import { adminSystemApi } from '../../lib/api'
import { toast } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, DataTable, Pill, fmtDateTime, ago, num } from '../ui'

/* Admin → System Health (Phase 5a): automatic jobs, webhooks, emails, storage, API and versions. */
const STATE = { ok: ['Working', 'active'], late: ['Late', 'pending'], failing: ['Failing', 'inactive'], waiting: ['Not run yet', 'soft'] }
/* global __WEB_COMMIT__, __WEB_BUILT_AT__ */
const WEB = { commit: typeof __WEB_COMMIT__ !== 'undefined' ? __WEB_COMMIT__ : '', builtAt: typeof __WEB_BUILT_AT__ !== 'undefined' ? __WEB_BUILT_AT__ : '' }
const uptime = s => (s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} days`)
const every = m => (m < 60 ? `every ${m} min` : m === 60 ? 'hourly' : m === 1440 ? 'daily' : `every ${m / 60} h`)

export default function SystemHealth() {
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { setBusy(true); return adminSystemApi.health().then(setD).catch(e => toast.error(e.message)).finally(() => setBusy(false)) }, [])
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t) }, [load])
  const problems = d ? d.jobs.filter(j => j.state === 'failing' || j.state === 'late').length : 0
  return (
    <>
      <PageHeader title="System Health" subtitle="Automatic jobs, webhooks, emails, storage and the API. Refreshes every minute." crumbs={[{ label: 'System' }, { label: 'System Health' }]}
        actions={<button type="button" className="ad-btn ad-btn--outline" disabled={busy} onClick={load}><FiRefreshCw aria-hidden="true" />Refresh</button>} />
      <RequirePerm perm="system.view">
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiActivity} color={problems ? 'orange' : 'green'} label="Automatic jobs" value={d ? (problems ? `${problems} need attention` : 'All working') : '—'} sub={d ? `${d.jobs.length} jobs` : ' '} />
          <Kpi icon={FiAlertTriangle} color={d?.api.errors24h ? 'red' : 'green'} label="Server errors (24 h)" value={d ? num(d.api.errors24h) : '—'} sub={d ? `${num(d.api.errorsLastHour)} in the last hour · since restart` : ' '} />
          <Kpi icon={FiDatabase} color={d?.database.connected ? 'blue' : 'red'} label="Database" value={d ? (d.database.connected ? `${d.database.pingMs ?? '—'} ms` : 'Not connected') : '—'} sub="response time" />
          <Kpi icon={FiMail} color={d?.emails.failedToday ? 'orange' : 'purple'} label="Emails today" value={d ? num(d.emails.sentToday) : '—'} sub={d ? `${num(d.emails.failedToday)} failed or bounced` : ' '} />
        </div>
        <Card title="Automatic jobs" subtitle="Last run and result of each scheduled job." flush>
          <DataTable rows={d?.jobs || []} loading={!d} rowKey={j => j.name} empty="No jobs."
            columns={[
              { key: 'label', label: 'Job', main: true, render: j => <><strong>{j.label}</strong><span className="ad-sub">Runs {every(j.everyMinutes)}</span></> },
              { key: 'state', label: 'Status', render: j => <Pill status={STATE[j.state][1]}>{STATE[j.state][0]}</Pill> },
              { key: 'lastRunAt', label: 'Last run', render: j => (j.lastRunAt ? <span title={fmtDateTime(j.lastRunAt)}>{ago(j.lastRunAt)}</span> : <span className="ad-sub">—</span>) },
              { key: 'result', label: 'Result', render: j => (j.state === 'failing' ? <span style={{ color: 'var(--ad-red)' }}>{j.lastError}</span> : <span className="ad-sub">{j.lastResult || '—'}{j.lastMs !== null ? ` · ${j.lastMs} ms` : ''}</span>) },
              { key: 'runs', label: 'Runs', render: j => <span className="ad-sub">{num(j.runs)}{j.failures ? ` · ${num(j.failures)} failed` : ''}</span> },
            ]} />
        </Card>
        <div className="ad-grid ad-grid--2" style={{ marginTop: 20 }}>
          <Card title="Webhooks" subtitle="Events received from the payment and email providers." flush>
            <DataTable rows={d?.webhooks || []} loading={!d} rowKey={w => w.name} empty="No webhooks."
              columns={[
                { key: 'label', label: 'Webhook', main: true, render: w => <><strong>{w.label}</strong><span className="ad-sub">{w.configured ? 'Secret set' : 'Not set up'}</span></> },
                { key: 'lastAt', label: 'Last received', render: w => (w.lastAt ? <span title={fmtDateTime(w.lastAt)}>{ago(w.lastAt)}</span> : <span className="ad-sub">Never</span>) },
                { key: 'total', label: 'Events', render: w => <span className="ad-sub">{num(w.total)}{w.failed ? ` · ${num(w.failed)} failed` : ''}</span> },
              ]} />
          </Card>
          <Card title="Storage and versions">
            <dl className="ad-dl">
              <dt><FiHardDrive aria-hidden="true" /> ID documents</dt><dd>{d ? num(d.storage.idDocuments) : '—'} <span className="ad-sub">waiting for deletion after review</span></dd>
              <dt>Credential documents</dt><dd>{d ? num(d.storage.credentialDocuments) : '—'}</dd>
              <dt>Profile photos · logos</dt><dd>{d ? `${num(d.storage.profilePhotos)} · ${num(d.storage.agencyLogos)}` : '—'}</dd>
              <dt>Legal PDFs</dt><dd>{d ? num(d.storage.legalPdfs) : '—'}</dd>
              <dt>Google Meet links</dt><dd>{!d ? '—' : !d.google?.connected ? <span className="ad-sub">Google not connected</span> : d.google.failing
                ? <span style={{ color: 'var(--ad-red)' }}>Failing: {d.google.lastError}<span className="ad-sub">{ago(d.google.lastErrorAt)}</span></span>
                : d.google.lastAt ? <>Working <span className="ad-sub">{d.google.lastResult} · {ago(d.google.lastOkAt)}{d.google.failures ? ` · ${num(d.google.failures)} failed since setup` : ''}</span></> : <span className="ad-sub">Connected, not used yet</span>}</dd>
              <dt><FiGitCommit aria-hidden="true" /> API version</dt><dd>{d ? `${d.api.version || '—'}${d.api.commit ? ` · ${d.api.commit}` : ''} · ${d.api.environment}` : '—'}</dd>
              <dt>Website version</dt><dd>{WEB.commit || 'local build'}{WEB.builtAt ? ` · built ${fmtDateTime(WEB.builtAt)}` : ''}</dd>
              <dt>API running for</dt><dd>{d ? `${uptime(d.api.uptimeSeconds)} · ${d.api.memoryMb} MB memory · Node ${d.api.node}` : '—'}</dd>
            </dl>
          </Card>
        </div>
      </RequirePerm>
    </>
  )
}
