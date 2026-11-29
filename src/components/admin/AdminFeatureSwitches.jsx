import { useEffect, useState } from 'react'
import api from '../../lib/api'
import { setFeatureFlags } from '../../lib/features'
import { toast, confirmDialog } from '../feedback/feedback'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'

const SWITCHES = [
  { key: 'recognition', title: 'Professional recognition',
    on: 'Employers can give recognition (including performance feedback) and it shows on professional profiles.',
    off: 'Hidden for everyone. No new recognition can be given; existing records are kept but not shown.' },
  { key: 'accountability', title: 'Accountability reporting',
    on: 'Employers can submit accountability reports and professionals can respond.',
    off: 'Hidden for everyone. No reports can be submitted or answered; existing records are kept but not shown.' },
]

/* Admin on/off switches for optional features (off until attorney review and approval). */
export default function AdminFeatureSwitches() {
  const [flags, setFlags] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { api.get('/features').then(setFlags).catch(err => toast.error(err.message || 'Could not load feature settings.')) }, [])

  async function change(sw, next) {
    const ok = await confirmDialog({
      title: `Turn ${next ? 'on' : 'off'} ${sw.title.toLowerCase()}?`,
      message: next ? `${sw.on}\n\nOnly turn this on after attorney review.` : sw.off,
      confirmText: next ? 'Turn on' : 'Turn off',
    })
    if (!ok) return
    setSaving(true)
    try {
      const saved = await api.put('/features', { [sw.key]: next })
      setFlags(saved); setFeatureFlags(saved)
      toast.success(`${sw.title}: ${next ? 'on' : 'off'}.`)
    } catch (err) { toast.error(err.message || 'Could not save the setting.') } finally { setSaving(false) }
  }

  return (
    <section className="atq" aria-label="Platform features">
      <h2 className="atq-title">Platform Features</h2>
      <p className="atq-sub">Optional features stay off until attorney review and your approval.</p>
      <div className="ahr-switches">
        {SWITCHES.map(s => {
          const on = !!flags?.[s.key]
          return (
            <div key={s.key} className={`ahr-switch${on ? ' is-on' : ''}`}>
              <div className="ahr-switch__text">
                <span className="ahr-switch__title" id={`feat-${s.key}`}>{s.title}</span>
                <span className="ahr-switch__desc">{on ? s.on : s.off}</span>
              </div>
              <button type="button" role="switch" aria-checked={on} aria-labelledby={`feat-${s.key}`} disabled={saving || !flags}
                className="ahr-toggle" onClick={() => change(s, !on)}>
                <span className="ahr-toggle__knob" aria-hidden="true" />
                <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
