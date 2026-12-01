import { FiAward, FiStar } from 'react-icons/fi'
import './ProBadge.css'

/* Package marks on a professional (Phase 3b): the profile badge (text set by the admin) and "Featured".
   Renders nothing when neither applies. */
export default function ProBadge({ badge, featured, size = 'sm' }) {
  if (!badge && !featured) return null
  return (
    <span className={`pb-marks pb-marks--${size}`}>
      {badge && <span className="pb-mark pb-mark--badge"><FiAward aria-hidden="true" /> {badge}</span>}
      {featured && <span className="pb-mark pb-mark--featured"><FiStar aria-hidden="true" /> Featured</span>}
    </span>
  )
}
