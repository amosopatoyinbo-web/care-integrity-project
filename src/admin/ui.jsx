import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiX, FiChevronDown, FiSearch, FiChevronUp, FiCheck, FiInbox, FiArrowUp, FiArrowDown, FiChevronLeft, FiChevronRight, FiInfo, FiAlertTriangle, FiAlertCircle, FiCheckCircle } from 'react-icons/fi'

/* CIP admin component kit: cards, KPI, tabs, accordion, wizard, modal, drawer, switch, pills,
   filter bar, data table, pagination, charts (SVG). Styles: admin.css (ad- prefix). */

export const money = (cents, opts = {}) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: opts.whole ? 0 : 2, minimumFractionDigits: opts.whole ? 0 : 2 }).format((cents || 0) / 100)
export const num = n => new Intl.NumberFormat('en-US').format(n || 0)
export const fmtDate = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
export const fmtDateTime = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')
export function ago(d) {
  if (!d) return 'Never'
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'Just now'
  const m = Math.round(s / 60); if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`
  const h = Math.round(m / 60); if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const dd = Math.round(h / 24); if (dd < 31) return `${dd} day${dd === 1 ? '' : 's'} ago`
  const mo = Math.round(dd / 30); if (mo < 12) return `${mo} month${mo === 1 ? '' : 's'} ago`
  const y = Math.round(mo / 12); return `${y} year${y === 1 ? '' : 's'} ago`
}
export const initials = s => String(s || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')

export function PageHeader({ title, subtitle, crumbs = [], actions }) {
  return (
    <div className="ad-pagehead">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="ad-pagehead__actions">
        {actions}
        <nav className="ad-crumbs" aria-label="Breadcrumb">
          <Link to="/admin/dashboard">Home</Link>
          {crumbs.map((c, i) => (<span key={i} style={{ display: 'contents' }}><span aria-hidden="true">/</span>{c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}</span>))}
          {!crumbs.length && <><span aria-hidden="true">/</span><span>{title}</span></>}
        </nav>
      </div>
    </div>
  )
}

export function Card({ title, subtitle, actions, children, flush, footer, className = '', id }) {
  return (
    <section className={`ad-card ${className}`} id={id} aria-label={typeof title === 'string' ? title : undefined}>
      {(title || actions) && (
        <div className="ad-card__head">
          <div>{typeof title === 'string' ? <h2>{title}</h2> : title}{subtitle && <p>{subtitle}</p>}</div>
          {actions && <div className="ad-actions">{actions}</div>}
        </div>
      )}
      <div className={`ad-card__body${flush ? ' ad-card__body--flush' : ''}`}>{children}</div>
      {footer && <div className="ad-card__foot">{footer}</div>}
    </section>
  )
}

export function Kpi({ icon: Icon, color = 'blue', label, value, sub, delta, to, left }) {
  const body = (
    <>
      <span className={`ad-kpi__icon ad-c-${color}`} aria-hidden="true"><Icon /></span>
      <div style={left ? { minWidth: 0 } : undefined}>
        <div className="ad-kpi__label">{label}</div>
        <div className="ad-kpi__value">{value}</div>
        {delta !== undefined && delta !== null && (
          <span className={`ad-kpi__delta ${delta >= 0 ? 'is-up' : 'is-down'}`}>{delta >= 0 ? <FiArrowUp aria-hidden="true" /> : <FiArrowDown aria-hidden="true" />}{Math.abs(delta)}% vs previous period</span>
        )}
        {sub && <div className="ad-kpi__sub">{sub}</div>}
      </div>
    </>
  )
  const cls = `ad-card ad-kpi${left ? ' ad-kpi--left' : ''}`
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function Pill({ status, children }) {
  return <span className={`ad-pill ad-pill--${status}`}>{children || String(status || '').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())}</span>
}

export function Avatar({ src, name, size }) {
  const [bad, setBad] = useState(false)
  return <span className={`ad-avatar${size ? ` ad-avatar--${size}` : ''}`} aria-hidden="true">{src && !bad ? <img src={src} alt="" onError={() => setBad(true)} /> : initials(name)}</span>
}

export function Switch({ on, onChange, disabled, label, id }) {
  return <button type="button" role="switch" id={id} aria-checked={!!on} aria-label={label} disabled={disabled} className="ad-switch" onClick={() => onChange(!on)} />
}

export function Alert({ kind = 'info', children }) {
  const Icon = { info: FiInfo, warning: FiAlertTriangle, danger: FiAlertCircle, success: FiCheckCircle }[kind]
  return <div className={`ad-alert ad-alert--${kind}`} role={kind === 'danger' ? 'alert' : 'status'}><Icon aria-hidden="true" /><div>{children}</div></div>
}

export function Empty({ icon: Icon = FiInbox, children }) {
  return <div className="ad-empty"><Icon aria-hidden="true" />{children}</div>
}

/* ── Tabs ── */
export function Tabs({ tabs, value, onChange, pills }) {
  return (
    <div className={`ad-tabs${pills ? ' ad-tabs--pills' : ''}`} role="tablist">
      {tabs.filter(Boolean).map(t => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} className={`ad-tab${value === t.key ? ' is-active' : ''}`} onClick={() => onChange(t.key)}>
          {t.icon && <t.icon aria-hidden="true" />}{t.label}{t.count ? <span className="ad-badge">{t.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/* ── Accordion ── */
export function Accordion({ icon: Icon, title, subtitle, children, defaultOpen = false, right }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div className={`ad-acc${open ? ' is-open' : ''}`}>
      <div className="ad-acc__headwrap">
        <button type="button" className="ad-acc__head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
          {Icon && <span className="ad-acc__icon" aria-hidden="true"><Icon /></span>}
          <span className="ad-acc__title"><strong>{title}</strong>{subtitle && <span>{subtitle}</span>}</span>
          <FiChevronDown className="ad-acc__chev" aria-hidden="true" />
        </button>
        {right && <div className="ad-acc__right">{right}</div>}
      </div>
      {open && <div className="ad-acc__body" id={id}>{children}</div>}
    </div>
  )
}

/* ── Wizard steps indicator ── */
export function Steps({ steps, current }) {
  return (
    <ol className="ad-steps" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className={`ad-step${i < current ? ' is-done' : ''}${i === current ? ' is-current' : ''}`} aria-current={i === current ? 'step' : undefined}>
          <span className="ad-step__dot">{i < current ? <FiCheck aria-hidden="true" /> : i + 1}</span>{s}
        </li>
      ))}
    </ol>
  )
}

/* ── Modal and drawer ── */
function useEsc(onClose) {
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [onClose])
}
export function Modal({ title, subtitle, onClose, children, footer, size }) {
  useEsc(onClose)
  const ref = useRef(null)
  useEffect(() => { ref.current?.querySelector('input, select, textarea, button:not(.ad-btn--icon)')?.focus() }, [])
  return (
    <div className="ad-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className={`ad-modal${size ? ` ad-modal--${size}` : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="ad-modal__head">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button type="button" className="ad-btn ad-btn--icon" onClick={onClose} aria-label="Close"><FiX /></button>
        </div>
        <div className="ad-modal__body">{children}</div>
        {footer && <div className="ad-modal__foot">{footer}</div>}
      </div>
    </div>
  )
}
export function Drawer({ title, subtitle, onClose, children, footer }) {
  useEsc(onClose)
  return (
    <div className="ad-overlay ad-drawer-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="ad-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ad-modal__head">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button type="button" className="ad-btn ad-btn--icon" onClick={onClose} aria-label="Close"><FiX /></button>
        </div>
        <div className="ad-modal__body" style={{ flex: 1 }}>{children}</div>
        {footer && <div className="ad-modal__foot">{footer}</div>}
      </div>
    </div>
  )
}

/* ── Filter pill (dropdown) ── */
export function FilterPill({ icon: Icon, label, value, options, onChange, children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const h = e => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const current = options?.find(o => o.value === value)
  return (
    <div className="ad-fpill" ref={ref}>
      <button type="button" className={value ? 'is-set' : ''} aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {Icon && <Icon aria-hidden="true" />}{current && value ? current.label : label}<FiChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="ad-fpill__menu">
          {options ? options.map(o => (
            <button key={o.value || 'all'} type="button" className={o.value === value ? 'is-on' : ''} onClick={() => { onChange(o.value); setOpen(false) }}>{o.label}{o.value === value && <FiCheck aria-hidden="true" />}</button>
          )) : children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  const [v, setV] = useState(value || '')
  useEffect(() => setV(value || ''), [value])
  useEffect(() => { const t = setTimeout(() => { if (v !== (value || '')) onChange(v) }, 350); return () => clearTimeout(t) }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="ad-filters__search">
      <FiSearch aria-hidden="true" />
      <input type="search" value={v} placeholder={placeholder} aria-label={placeholder} onChange={e => setV(e.target.value)} />
    </label>
  )
}

/* ── Data table ── */
export function DataTable({ columns, rows, rowKey = r => r._id || r.id, sort, onSort, selectable, selected = [], onSelect, onRowClick, empty = 'Nothing to show.', loading }) {
  const allOn = selectable && rows.length > 0 && rows.every(r => selected.includes(rowKey(r)))
  const toggleAll = () => onSelect(allOn ? selected.filter(id => !rows.some(r => rowKey(r) === id)) : [...new Set([...selected, ...rows.map(rowKey)])])
  const toggle = id => onSelect(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id])
  return (
    <div className="ad-table-wrap">
      <table className="ad-table ad-table--cards">
        <thead>
          <tr>
            {selectable && <th className="ad-cb"><input type="checkbox" aria-label="Select all" checked={allOn} onChange={toggleAll} /></th>}
            {columns.map(c => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined} className={c.num ? 'ad-num' : ''}>
                {c.sort && onSort ? (
                  <button type="button" onClick={() => onSort(c.sort, sort?.key === c.sort && sort.dir === 'desc' ? 'asc' : 'desc')} aria-label={`Sort by ${c.label}`}>
                    {c.label}<span className={`ad-sort${sort?.key === c.sort ? ' is-on' : ''}`} aria-hidden="true">{sort?.key === c.sort && sort.dir === 'asc' ? <FiChevronUp /> : <FiChevronDown />}</span>
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? Array.from({ length: 5 }).map((_, i) => (
            <tr key={i}>{selectable && <td className="ad-cb" />}{columns.map(c => <td key={c.key}><div className="ad-skel" /></td>)}</tr>
          )) : rows.length === 0 ? (
            <tr><td colSpan={columns.length + (selectable ? 1 : 0)}><Empty>{empty}</Empty></td></tr>
          ) : rows.map(r => {
            const id = rowKey(r)
            return (
              <tr key={id} className={onRowClick ? 'is-click' : ''} onClick={onRowClick ? e => { if (!e.target.closest('button, a, input, label')) onRowClick(r) } : undefined}>
                {selectable && <td className="ad-cb"><input type="checkbox" aria-label="Select row" checked={selected.includes(id)} onChange={() => toggle(id)} /></td>}
                {columns.map(c => <td key={c.key} data-label={c.main ? undefined : c.label} className={`${c.num ? 'ad-num' : ''}${c.main ? ' ad-col-main' : ''}`}>{c.render ? c.render(r) : r[c.key]}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
export function Pager({ page, limit, total, onPage, onLimit }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  const from = total ? (page - 1) * limit + 1 : 0
  return (
    <div className="ad-pager">
      <span>Showing {num(from)}–{num(Math.min(total, page * limit))} of {num(total)}</span>
      <div className="ad-pager__btns">
        {onLimit && (
          <select className="ad-select" style={{ width: 'auto', minHeight: 34 }} value={limit} onChange={e => onLimit(Number(e.target.value))} aria-label="Rows per page">
            {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n} per page</option>)}
          </select>
        )}
        <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><FiChevronLeft /></button>
        <span>Page {page} of {pages}</span>
        <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><FiChevronRight /></button>
      </div>
    </div>
  )
}

/* ── Charts (SVG, responsive via viewBox) ── */
const PALETTE = ['#0F4C81', '#2EAF8F', '#C2417A', '#E8891A', '#6A4FC7', '#D4AF37', '#3AA69C']
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p) * p }

/* Grouped bars + optional line (like the "Earnings" chart in the reference). */
export function BarLineChart({ data, bars, line, height = 260, format = v => num(v), lineFormat = v => `${v}%` }) {
  const [tip, setTip] = useState(null)
  const W = 640, H = height, pad = { l: 46, r: line ? 40 : 12, t: 14, b: 30 }
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b
  const max = niceMax(Math.max(1, ...data.flatMap(d => bars.map(b => d[b.key] || 0))))
  const lvals = line ? data.map(d => d[line.key]).filter(v => v !== null && v !== undefined) : []
  const lmin = lvals.length ? Math.min(0, ...lvals) : 0, lmax = lvals.length ? Math.max(10, ...lvals) : 10
  const gw = iw / Math.max(1, data.length), bw = Math.min(26, (gw * 0.7) / bars.length)
  const y = v => pad.t + ih - (v / max) * ih
  const ly = v => pad.t + ih - ((v - lmin) / (lmax - lmin || 1)) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max)
  const pts = line ? data.map((d, i) => d[line.key] === null || d[line.key] === undefined ? null : [pad.l + gw * i + gw / 2, ly(d[line.key])]).filter(Boolean) : []
  const path = pts.length > 1 ? pts.map((p, i) => {
    if (!i) return `M${p[0]},${p[1]}`
    const q = pts[i - 1], cx = (q[0] + p[0]) / 2
    return `C${cx},${q[1]} ${cx},${p[1]} ${p[0]},${p[1]}`
  }).join(' ') : ''
  return (
    <div className="ad-chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} className="ad-chart" role="img" aria-label="Chart">
        {ticks.map((t, i) => <g key={i}><line className="ad-grid-line" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{format(t, true)}</text></g>)}
        {data.map((d, i) => (
          <g key={i} onMouseEnter={() => setTip({ i, x: ((pad.l + gw * i + gw / 2) / W) * 100, y: (y(Math.max(...bars.map(b => d[b.key] || 0))) / H) * 100 })} onMouseLeave={() => setTip(null)}>
            <rect x={pad.l + gw * i} y={pad.t} width={gw} height={ih} fill="transparent" />
            {bars.map((b, j) => {
              const v = d[b.key] || 0
              const x = pad.l + gw * i + (gw - bw * bars.length) / 2 + j * bw
              return <rect key={b.key} x={x + 1} y={y(v)} width={Math.max(2, bw - 2)} height={Math.max(0, pad.t + ih - y(v))} rx="3" fill={b.color || PALETTE[j]} opacity={tip && tip.i !== i ? 0.55 : 1} />
            })}
            <text x={pad.l + gw * i + gw / 2} y={H - 10} textAnchor="middle">{d.label}</text>
          </g>
        ))}
        {path && <path d={path} fill="none" stroke={line.color || '#2EAF8F'} strokeWidth="2.5" />}
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" stroke={line.color || '#2EAF8F'} strokeWidth="2" />)}
      </svg>
      {tip && (
        <div className="ad-tip" style={{ left: `${tip.x}%`, top: `${tip.y}%` }}>
          <strong>{data[tip.i].label}</strong>
          {bars.map(b => <div key={b.key}>{b.label}: {format(data[tip.i][b.key] || 0)}</div>)}
          {line && data[tip.i][line.key] !== null && data[tip.i][line.key] !== undefined && <div>{line.label}: {lineFormat(data[tip.i][line.key])}</div>}
        </div>
      )}
      <div className="ad-legend">
        {bars.map((b, j) => <span key={b.key}><i style={{ background: b.color || PALETTE[j] }} />{b.label}</span>)}
        {line && <span><i style={{ background: line.color || '#2EAF8F' }} />{line.label}</span>}
      </div>
    </div>
  )
}

export function Sparkline({ values, color = '#0F4C81', height = 44 }) {
  const W = 120, H = height
  const v = values.length ? values : [0, 0]
  const max = Math.max(1, ...v), min = Math.min(0, ...v)
  const pts = v.map((x, i) => [(i / Math.max(1, v.length - 1)) * W, H - 4 - ((x - min) / (max - min || 1)) * (H - 8)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const gid = useId().replace(/:/g, '')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ad-chart" aria-hidden="true" preserveAspectRatio="none" style={{ height }}>
      <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  )
}

export function Donut({ items, format = v => num(v), size = 170, label }) {
  const total = items.reduce((s, x) => s + x.value, 0)
  const r = 60, c = 2 * Math.PI * r
  let acc = 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
      <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={label || 'Chart'}>
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--ad-surface-2)" strokeWidth="22" />
        {total > 0 && items.map((x, i) => {
          const len = (x.value / total) * c
          const el = <circle key={i} cx="80" cy="80" r={r} fill="none" stroke={x.color || PALETTE[i]} strokeWidth="22" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)" />
          acc += len
          return el
        })}
        <text x="80" y="76" textAnchor="middle" style={{ fontSize: 13, fill: 'var(--ad-muted)' }}>Total</text>
        <text x="80" y="96" textAnchor="middle" style={{ fontSize: 16, fontWeight: 800, fill: 'var(--ad-text)' }}>{format(total)}</text>
      </svg>
      <div style={{ display: 'grid', gap: 8 }}>
        {items.map((x, i) => (
          <div key={i} style={{ fontSize: '0.83rem' }}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: x.color || PALETTE[i], marginRight: 8 }} />{x.label}: <strong>{format(x.value)}</strong>{total ? <span className="ad-sub" style={{ display: 'inline', marginLeft: 6 }}>{Math.round((x.value / total) * 100)}%</span> : null}</div>
        ))}
      </div>
    </div>
  )
}

/* Progress bars list (like "Browsing Status" in the reference). */
export function BarList({ items, format = v => num(v), max }) {
  const m = max || Math.max(1, ...items.map(x => x.value))
  return (
    <div className="ad-bars">
      {items.map((x, i) => (
        <div key={i} className="ad-bars__row">
          <div className="ad-bars__top"><span>{x.label}</span><span>{x.right ?? format(x.value)}</span></div>
          <div className="ad-progress" role="progressbar" aria-valuenow={x.value} aria-valuemin={0} aria-valuemax={m} aria-label={x.label}><span style={{ width: `${Math.max(2, (x.value / m) * 100)}%`, background: x.color || PALETTE[i % PALETTE.length] }} /></div>
        </div>
      ))}
    </div>
  )
}

/* Stacked bar with legend (like "Total Sales By Org Unit"). */
export function StackBar({ items, format = v => num(v) }) {
  const total = items.reduce((s, x) => s + x.value, 0) || 1
  return (
    <div>
      <div style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', background: 'var(--ad-surface-2)' }}>
        {items.map((x, i) => <span key={i} title={x.label} style={{ width: `${(x.value / total) * 100}%`, background: x.color || PALETTE[i] }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(items.length, 3)}, 1fr)`, gap: 10, marginTop: 14 }}>
        {items.map((x, i) => (
          <div key={i}><div className="ad-sub"><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: x.color || PALETTE[i], marginRight: 6 }} />{x.label}</div><strong style={{ fontSize: '1rem' }}>{format(x.value)}</strong></div>
        ))}
      </div>
    </div>
  )
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}
export const useStable = fn => useMemo(() => fn, []) // eslint-disable-line react-hooks/exhaustive-deps
