import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiInfo, FiAlertTriangle, FiX } from 'react-icons/fi'
import { announcementsApi } from '../lib/api'
import './AnnouncementBanner.css'

/* Announcements from the platform team (Phase 4a), on the professional and employer dashboards.
   A dismissed announcement stays hidden on this device until the team edits it. */
const KEY = 'cip_dismissed_announcements'
const dismissedSet = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() } }
const idOf = a => `${a._id}:${a.updatedAt}`

export default function AnnouncementBanner() {
  const [list, setList] = useState([])
  const [hidden, setHidden] = useState(dismissedSet)
  useEffect(() => { announcementsApi.active().then(r => setList(r.announcements || [])).catch(() => setList([])) }, [])
  const dismiss = a => {
    const next = new Set(hidden); next.add(idOf(a))
    setHidden(next)
    try { localStorage.setItem(KEY, JSON.stringify([...next].slice(-30))) } catch { /* private mode */ }
  }
  const shown = list.filter(a => !hidden.has(idOf(a)))
  if (!shown.length) return null
  return (
    <div className="anb-wrap" data-ui="announcements.banner">
      {shown.map(a => (
        <div key={a._id} className={`anb anb--${a.style}`} role={a.style === 'warning' ? 'alert' : 'status'}>
          {a.style === 'warning' ? <FiAlertTriangle aria-hidden="true" className="anb__icon" /> : <FiInfo aria-hidden="true" className="anb__icon" />}
          <span className="anb__text">{a.message}</span>
          {a.linkUrl && (a.linkUrl.startsWith('/')
            ? <Link className="anb__link" to={a.linkUrl}>{a.linkText || 'Learn more'}</Link>
            : <a className="anb__link" href={a.linkUrl} target="_blank" rel="noopener noreferrer">{a.linkText || 'Learn more'}</a>)}
          <button type="button" className="anb__x" aria-label="Dismiss announcement" onClick={() => dismiss(a)}><FiX aria-hidden="true" /></button>
        </div>
      ))}
    </div>
  )
}
