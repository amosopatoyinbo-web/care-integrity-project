import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  FiGrid, FiTrendingUp, FiUsers, FiUser, FiBriefcase, FiShield, FiUserCheck, FiFileText, FiAward, FiCreditCard, FiGift,
  FiBookOpen, FiToggleRight, FiSliders, FiList, FiLock, FiMenu, FiSearch, FiMoon, FiSun, FiBell, FiLogOut, FiChevronRight,
  FiExternalLink, FiAlertTriangle, FiInbox, FiPackage, FiMessageSquare, FiFlag, FiRadio, FiMail, FiEdit3, FiSend,
  FiActivity, FiLink, FiDownload, FiCheckSquare, FiSettings, FiStar, FiCheckCircle, FiMapPin, FiLayout,
} from 'react-icons/fi'
import { auth, authApi, adminAuthApi, analyticsApi, adminUsersApi } from '../lib/api'
import { Avatar, Modal, useDebounced } from './ui'
import './admin.css'

/* Admin shell: sidebar (grouped, permission-aware, live badges), top bar (search, theme, notifications,
   profile menu), mobile drawer. Pages render inside <Outlet /> and use <PageHeader />. */
const AdminCtx = createContext(null)
export const useAdmin = () => useContext(AdminCtx)

export const NAV = [
  { section: 'Main', items: [
    { to: '/admin/dashboard', label: 'Overview', icon: FiGrid, perm: 'overview.view' },
    { to: '/admin/insights', label: 'Sales Insights', icon: FiTrendingUp, perm: 'analytics.view' },
  ] },
  { section: 'Users', items: [
    { label: 'User Management', icon: FiUsers, perm: 'users.view', children: [
      { to: '/admin/users/professionals', label: 'Healthcare Professionals', icon: FiUser },
      { to: '/admin/users/employers', label: 'Employers', icon: FiBriefcase },
    ] },
    { to: '/admin/staff', label: 'Staff & Roles', icon: FiShield, perm: 'staff.manage' },
  ] },
  { section: 'Review queues', items: [
    { to: '/admin/queues', label: 'Queue Overview', icon: FiInbox, perm: ['reviews.accounts', 'reviews.credentials', 'reviews.employment', 'reviews.documents', 'reviews.hiring'], badge: 'overdue' },
    { to: '/admin/approvals', label: 'Account Approvals', icon: FiUserCheck, perm: 'reviews.accounts', badge: 'accounts' },
    { to: '/admin/verification', label: 'Verification & Documents', icon: FiFileText, perm: ['reviews.credentials', 'reviews.employment', 'reviews.documents'], badge: ['credentials', 'employment'] },
    { to: '/admin/hiring', label: 'Hiring Approvals', icon: FiAward, perm: 'reviews.hiring', badge: 'hiring' },
  ] },
  { section: 'Operations', items: [
    { to: '/admin/requests', label: 'Interview Requests', icon: FiMessageSquare, perm: ['requests.view', 'requests.manage'] },
    { to: '/admin/moderation', label: 'Reports & Moderation', icon: FiFlag, perm: 'moderation.manage', badge: 'reports' },
    { to: '/admin/announcements', label: 'Announcements', icon: FiRadio, perm: 'comms.announcements' },
  ] },
  { section: 'Communication', items: [
    { to: '/admin/broadcasts', label: 'Email Broadcasts', icon: FiSend, perm: 'comms.broadcast' },
    { to: '/admin/email-templates', label: 'Email Templates', icon: FiEdit3, perm: 'comms.templates' },
    { to: '/admin/email-log', label: 'Email Log', icon: FiMail, perm: 'comms.log' },
  ] },
  { section: 'Billing', items: [
    { to: '/admin/billing', label: 'Billing & Memberships', icon: FiCreditCard, perm: ['billing.view', 'billing.settings', 'billing.manage', 'billing.refund'] },
    { to: '/admin/plans', label: 'Plans & Pricing', icon: FiPackage, perm: ['billing.pricing', 'billing.view'] },
    { to: '/admin/founding-invites', label: 'Founding Invitations', icon: FiGift, perm: 'billing.founding' },
  ] },
  { section: 'Content', items: [
    { to: '/admin/legal', label: 'Legal Pages', icon: FiBookOpen, perm: 'content.legal' },
    { to: '/admin/website-pages', label: 'Website Pages', icon: FiLayout, perm: 'content.pages' },
    { to: '/admin/standards', label: 'The 10 Standards', icon: FiStar, perm: 'content.pages' },
    { to: '/admin/choice-lists', label: 'Categories & Choice Lists', icon: FiList, perm: 'content.lists' },
    { to: '/admin/training', label: 'Training Lessons', icon: FiAward, perm: 'content.training' },
  ] },
  { section: 'System', items: [
    { to: '/admin/system-health', label: 'System Health', icon: FiActivity, perm: 'system.view' },
    { to: '/admin/integrations', label: 'Integrations', icon: FiLink, perm: 'system.view' },
    { to: '/admin/reports', label: 'Reports & Exports', icon: FiDownload, perm: ['users.export', 'billing.view', 'analytics.view'] },
    { to: '/admin/consents', label: 'Consent Records', icon: FiCheckSquare, perm: ['content.legal', 'billing.view'] },
  ] },
  { section: 'Settings', items: [
    { to: '/admin/platform-settings', label: 'Platform Settings', icon: FiSettings, perm: 'settings.platform' },
    { to: '/admin/security-settings', label: 'Security Settings', icon: FiShield, perm: 'system.view' },
    { to: '/admin/profile-rules', label: 'Profile Completion Rules', icon: FiCheckCircle, perm: 'settings.profile' },
    { to: '/admin/location-tools', label: 'Location Tools', icon: FiMapPin, perm: 'settings.location' },
    { to: '/admin/features', label: 'Feature Switches', icon: FiToggleRight, perm: 'settings.features' },
    { to: '/admin/ui-settings', label: 'UI Settings', icon: FiSliders, perm: 'settings.ui' },
    { to: '/admin/audit', label: 'Audit Log', icon: FiList, perm: 'audit.view' },
    { to: '/admin/security', label: 'My Security', icon: FiLock },
  ] },
]
const flat = NAV.flatMap(s => s.items.flatMap(i => i.children ? i.children.map(c => ({ ...c, perm: i.perm })) : [i]))

function Sidebar({ can, counts, onNavigate }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(() => ({ 'User Management': pathname.startsWith('/admin/users') }))
  useEffect(() => { if (pathname.startsWith('/admin/users')) setOpen(o => ({ ...o, 'User Management': true })) }, [pathname])
  const badge = b => (Array.isArray(b) ? b.reduce((s, k) => s + (counts?.[k] || 0), 0) : counts?.[b] || 0)
  return (
    <nav className="ad-nav" aria-label="Admin">
      {NAV.map(sec => {
        const items = sec.items.filter(i => can(i.perm))
        if (!items.length) return null
        return (
          <div key={sec.section}>
            <div className="ad-nav__label">{sec.section}</div>
            {items.map(i => i.children ? (
              <div key={i.label} className={`ad-nav__group${open[i.label] ? ' is-open' : ''}`}>
                <button type="button" aria-expanded={!!open[i.label]} onClick={() => setOpen(o => ({ ...o, [i.label]: !o[i.label] }))} title={i.label}>
                  <i.icon aria-hidden="true" /><span className="ad-nav__text">{i.label}</span><FiChevronRight className="ad-nav__chev" aria-hidden="true" />
                </button>
                <div className="ad-nav__sub">
                  {i.children.map(c => <NavLink key={c.to} to={c.to} onClick={onNavigate} className={({ isActive }) => `ad-nav__item${isActive || pathname.startsWith(c.to) ? ' is-active' : ''}`}><c.icon aria-hidden="true" /><span className="ad-nav__text">{c.label}</span></NavLink>)}
                </div>
              </div>
            ) : (
              <NavLink key={i.to} to={i.to} onClick={onNavigate} title={i.label} className={({ isActive }) => `ad-nav__item${isActive ? ' is-active' : ''}`}>
                <i.icon aria-hidden="true" /><span className="ad-nav__text">{i.label}</span>
                {i.badge && badge(i.badge) > 0 && <span className="ad-badge" aria-label={`${badge(i.badge)} waiting`}>{badge(i.badge)}</span>}
              </NavLink>
            ))}
          </div>
        )
      })}
    </nav>
  )
}

function useClickAway(open, setOpen) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const h = e => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const k = e => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open, setOpen])
  return ref
}

function GlobalSearch({ can }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [users, setUsers] = useState([])
  const [hl, setHl] = useState(0)
  const ref = useClickAway(open, setOpen)
  const dq = useDebounced(q, 300)
  useEffect(() => {
    if (dq.trim().length < 2 || !can('users.view')) { setUsers([]); return }
    let live = true
    Promise.all([adminUsersApi.list({ type: 'caregiver', q: dq, limit: 5 }), adminUsersApi.list({ type: 'agency', q: dq, limit: 5 })])
      .then(([a, b]) => live && setUsers([...a.data.map(x => ({ ...x, kind: 'Professional' })), ...b.data.map(x => ({ ...x, kind: 'Employer' }))]))
      .catch(() => {})
    return () => { live = false }
  }, [dq, can])
  const pages = q.trim() ? flat.filter(p => can(p.perm) && p.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : []
  const results = [...pages.map(p => ({ to: p.to, label: p.label, kind: 'Page' })), ...users.map(u => ({ to: `/admin/users/${u.userId}`, label: u.name || u.email, sub: u.email, kind: u.kind }))]
  const go = r => { setOpen(false); setQ(''); navigate(r.to) }
  return (
    <div className="ad-search" ref={ref}>
      <input type="search" value={q} placeholder="Search users, pages…" aria-label="Search users and pages"
        onChange={e => { setQ(e.target.value); setOpen(true); setHl(0) }} onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(results.length - 1, h + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(0, h - 1)) }
          if (e.key === 'Enter' && results[hl]) go(results[hl])
        }} />
      <FiSearch aria-hidden="true" />
      {open && q.trim().length >= 1 && (
        <div className="ad-search__results" role="listbox">
          {results.length ? results.map((r, i) => (
            <a key={r.to + i} href={r.to} className={i === hl ? 'is-hl' : ''} role="option" aria-selected={i === hl} onClick={e => { e.preventDefault(); go(r) }}>
              <span>{r.label}{r.sub && <span className="ad-sub">{r.sub}</span>}</span><small>{r.kind}</small>
            </a>
          )) : <p>No matches yet.</p>}
        </div>
      )}
    </div>
  )
}

export default function AdminLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [me, setMe] = useState(null)
  const [overview, setOverview] = useState(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('cip_admin_theme') || 'light')
  const [mini, setMini] = useState(() => localStorage.getItem('cip_admin_mini') === '1')
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState(false)
  const [notes, setNotes] = useState(false)
  const menuRef = useClickAway(menu, setMenu)
  const [expiring, setExpiring] = useState(null)   // { reason: 'idle' | 'max', at }
  const lastActive = useRef(Date.now())
  const notesRef = useClickAway(notes, setNotes)

  const signOut = useCallback(async (reason) => {
    await authApi.logout().catch(() => {})
    auth.clearSession()
    navigate('/admin/login', { replace: true, state: reason ? { reason } : undefined })
  }, [navigate])

  const loadMe = useCallback(async () => {
    try { setMe(await adminAuthApi.me()) } catch (e) { if ([401, 403].includes(e.status)) { auth.clearSession(); navigate('/admin/login', { replace: true }) } }
  }, [navigate])
  useEffect(() => {
    const u = auth.getUser()
    if (!u || u.role !== 'admin' || !auth.getAccess()) { navigate('/admin/login', { replace: true }); return }
    loadMe()
  }, [loadMe, navigate])

  const can = useCallback(p => {
    if (!me) return false
    if (!p) return true
    const list = Array.isArray(p) ? p : [p]
    return list.some(x => me.permissions.includes(x))
  }, [me])

  const loadOverview = useCallback(() => { if (can('overview.view')) analyticsApi.overview().then(setOverview).catch(() => {}) }, [can])
  useEffect(() => { if (!me) return; loadOverview(); const t = setInterval(loadOverview, 120000); return () => clearInterval(t) }, [me, loadOverview])
  useEffect(() => { setDrawer(false); setMenu(false); setNotes(false) }, [pathname])
  useEffect(() => { localStorage.setItem('cip_admin_theme', theme) }, [theme])
  // Session expiry: sign out after the idle time (warning 60 s before) and at the end of the maximum session.
  useEffect(() => {
    if (!me?.session) return
    const idleMs = (me.session.idleMinutes || 30) * 60000
    const endAt = me.session.expiresAt ? new Date(me.session.expiresAt).getTime() : null
    const bump = () => { lastActive.current = Date.now(); localStorage.setItem('cip_admin_active', String(lastActive.current)) }
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'pointermove']
    let last = 0
    const onAct = () => { if (Date.now() - last > 5000) { last = Date.now(); bump() } }
    events.forEach(e => window.addEventListener(e, onAct, { passive: true }))
    bump()
    const t = setInterval(() => {
      // Activity in another admin tab counts too.
      const shared = Number(localStorage.getItem('cip_admin_active')) || 0
      const lastAct = Math.max(lastActive.current, shared)
      const now = Date.now()
      if (endAt && now >= endAt) { signOut('expired'); return }
      if (now - lastAct >= idleMs) { signOut('idle'); return }
      if (endAt && endAt - now <= 5 * 60000) setExpiring(x => (x?.reason === 'max' ? x : { reason: 'max', at: endAt }))
      else if (idleMs - (now - lastAct) <= 60000) setExpiring(x => (x?.reason === 'idle' ? x : { reason: 'idle', at: lastAct + idleMs }))
      else setExpiring(null)
    }, 1000)
    return () => { clearInterval(t); events.forEach(e => window.removeEventListener(e, onAct)) }
  }, [me?.session, signOut])
  useEffect(() => { document.body.classList.add('cip-admin'); return () => document.body.classList.remove('cip-admin') }, [])
  useEffect(() => { localStorage.setItem('cip_admin_mini', mini ? '1' : '0') }, [mini])

  const ctx = useMemo(() => ({ me, can, reloadMe: loadMe, overview, reloadOverview: loadOverview, signOut }), [me, can, loadMe, overview, loadOverview, signOut])
  const counts = overview?.queues
  const notifications = useMemo(() => {
    const out = []
    const q = overview?.queues || {}
    if (q.accounts && can('reviews.accounts')) out.push({ to: '/admin/approvals', text: `${q.accounts} account${q.accounts === 1 ? '' : 's'} waiting for approval`, icon: FiUserCheck })
    if (q.credentials && can('reviews.credentials')) out.push({ to: '/admin/verification', text: `${q.credentials} credential document${q.credentials === 1 ? '' : 's'} to review`, icon: FiFileText })
    if (q.employment && can('reviews.employment')) out.push({ to: '/admin/verification', text: `${q.employment} employment verification${q.employment === 1 ? '' : 's'} waiting`, icon: FiBriefcase })
    if (q.hiring && can('reviews.hiring')) out.push({ to: '/admin/hiring', text: `${q.hiring} offer${q.hiring === 1 ? '' : 's'} or hire${q.hiring === 1 ? '' : 's'} to approve`, icon: FiAward })
    if (q.overdue && ['reviews.accounts', 'reviews.credentials', 'reviews.employment', 'reviews.documents', 'reviews.hiring'].some(p => can(p))) out.push({ to: '/admin/queues', text: `${q.overdue} review item${q.overdue === 1 ? ' is' : 's are'} overdue`, icon: FiAlertTriangle })
    if (q.reports && can('moderation.manage')) out.push({ to: '/admin/moderation', text: `${q.reports} profile report${q.reports === 1 ? '' : 's'} to review`, icon: FiFlag })
    for (const a of overview?.alerts || []) out.push({ to: a.to, text: a.text, icon: FiAlertTriangle })
    return out
  }, [overview, can])

  if (!me) return <div className="ad-app" data-ad-theme={theme}><div className="ad-content"><div className="ad-skel" style={{ height: 70, marginBottom: 20 }} /><div className="ad-skel" style={{ height: 300 }} /></div></div>

  const toggleSide = () => (window.matchMedia('(max-width: 1080px)').matches ? setDrawer(d => !d) : setMini(m => !m))
  return (
    <AdminCtx.Provider value={ctx}>
      <div className={`ad-app${mini ? ' is-mini' : ''}${drawer ? ' is-drawer' : ''}`} data-ad-theme={theme}>
        <aside className="ad-sidebar" aria-label="Admin navigation">
          <Link to="/admin/dashboard" className="ad-brand" style={{ textDecoration: 'none' }}>
            <img src="/Main Logo.png" alt="The Care Integrity Project" />
            <span className="ad-brand__text">Admin<small>Care Integrity</small></span>
          </Link>
          <Sidebar can={can} counts={counts} onNavigate={() => setDrawer(false)} />
          <div className="ad-side-foot">Signed in as {me.role}</div>
        </aside>
        {drawer && <div className="ad-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />}
        <div className="ad-main">
          <header className="ad-topbar">
            <button type="button" className="ad-iconbtn" onClick={toggleSide} aria-label="Toggle navigation"><FiMenu /></button>
            <GlobalSearch can={can} />
            <div className="ad-topbar__right">
              <a className="ad-iconbtn ad-hide-sm" href="/" target="_blank" rel="noopener noreferrer" aria-label="Open the website" title="Open the website"><FiExternalLink /></a>
              <button type="button" className="ad-iconbtn" onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title="Light / dark mode">{theme === 'dark' ? <FiSun /> : <FiMoon />}</button>
              <div style={{ position: 'relative' }} ref={notesRef}>
                <button type="button" className="ad-iconbtn" onClick={() => setNotes(n => !n)} aria-label={`Notifications (${notifications.length})`} aria-expanded={notes}><FiBell />{notifications.length > 0 && <span className="ad-dot">{notifications.length}</span>}</button>
                {notes && (
                  <div className="ad-menu ad-notes" role="menu">
                    <div className="ad-notes__head">Notifications</div>
                    {notifications.length ? notifications.map((n, i) => <Link key={i} to={n.to} role="menuitem"><n.icon aria-hidden="true" style={{ marginTop: 2, color: 'var(--ad-primary)' }} /><span>{n.text}</span></Link>) : <div className="ad-notes__empty"><FiInbox aria-hidden="true" /> You are all caught up.</div>}
                  </div>
                )}
              </div>
              <div style={{ position: 'relative' }} ref={menuRef}>
                <button type="button" className="ad-me" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label="Account menu">
                  <Avatar name={me.name || me.email} />
                  <span className="ad-me__text"><strong>{me.name || me.email.split('@')[0]}</strong><span>{me.role}</span></span>
                </button>
                {menu && (
                  <div className="ad-menu" role="menu">
                    <div className="ad-menu__head"><strong>{me.name || me.email}</strong><span>{me.email}</span></div>
                    <Link to="/admin/security" role="menuitem"><FiLock aria-hidden="true" />Security &amp; two-factor</Link>
                    {can('audit.view') && <Link to="/admin/audit" role="menuitem"><FiList aria-hidden="true" />Audit log</Link>}
                    <button type="button" role="menuitem" className="is-danger" onClick={() => signOut()}><FiLogOut aria-hidden="true" />Sign out</button>
                  </div>
                )}
              </div>
            </div>
          </header>
          <main className="ad-content" id="admin-main"><Outlet /></main>
          {expiring && <SessionWarning w={expiring} onStay={() => { lastActive.current = Date.now(); localStorage.setItem('cip_admin_active', String(Date.now())); setExpiring(null) }} onSignOut={() => signOut()} />}
        </div>
      </div>
    </AdminCtx.Provider>
  )
}

function SessionWarning({ w, onStay, onSignOut }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.round((w.at - now) / 1000))
  const left = s >= 60 ? `${Math.ceil(s / 60)} minute${Math.ceil(s / 60) === 1 ? '' : 's'}` : `${s} second${s === 1 ? '' : 's'}`
  return w.reason === 'idle' ? (
    <Modal title="Are you still there?" subtitle="For security, admin sessions end after a period without activity." onClose={onStay}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onSignOut}>Sign out now</button><button type="button" className="ad-btn ad-btn--primary" onClick={onStay}>Stay signed in</button></>}>
      <p style={{ margin: 0 }}>You will be signed out in <strong>{left}</strong>.</p>
    </Modal>
  ) : (
    <Modal title="Your session ends soon" subtitle="Admin sessions have a maximum length. Save your work." onClose={onStay}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onSignOut}>Sign out now</button><button type="button" className="ad-btn ad-btn--primary" onClick={onStay}>OK</button></>}>
      <p style={{ margin: 0 }}>You will be signed out in <strong>{left}</strong> and can sign in again straight away.</p>
    </Modal>
  )
}

/* Page guard: shows a friendly message when the signed-in staff member lacks the permission. */
export function RequirePerm({ perm, children }) {
  const { can } = useAdmin()
  if (!can(perm)) return <div className="ad-card"><div className="ad-card__body"><div className="ad-empty"><FiLock aria-hidden="true" />You do not have access to this page. Ask a Super Admin if you need it.</div></div></div>
  return children
}
