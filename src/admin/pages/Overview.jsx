import { Link } from 'react-router-dom'
import { FiUsers, FiBriefcase, FiDollarSign, FiTrendingUp, FiUserCheck, FiFileText, FiAward, FiFolder, FiAlertTriangle, FiCalendar, FiCheckCircle, FiGift, FiCreditCard, FiBookOpen, FiShield, FiSliders } from 'react-icons/fi'
import { useAdmin } from '../AdminLayout'
import { PageHeader, Kpi, Card, BarLineChart, StackBar, BarList, Alert, money, num, Empty } from '../ui'

export default function Overview() {
  const { overview: o, can, me } = useAdmin()
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  if (!can('overview.view')) return <><PageHeader title="Overview" /><Card><Empty>Your role does not include the overview. Use the menu to open your pages.</Empty></Card></>
  if (!o) return <><PageHeader title="Overview" /><div className="ad-grid ad-grid--kpi">{[0, 1, 2, 3].map(i => <div key={i} className="ad-card ad-skel" style={{ height: 150 }} />)}</div></>
  const q = o.queues
  const todo = [
    { to: '/admin/approvals', label: 'Account approvals', n: q.accounts, icon: FiUserCheck, color: 'blue', perm: 'reviews.accounts' },
    { to: '/admin/verification', label: 'Credential documents', n: q.credentials, icon: FiFileText, color: 'purple', perm: 'reviews.credentials' },
    { to: '/admin/verification', label: 'Employment verifications', n: q.employment, icon: FiBriefcase, color: 'orange', perm: 'reviews.employment' },
    { to: '/admin/hiring', label: 'Offers and hires to approve', n: q.hiring, icon: FiAward, color: 'pink', perm: 'reviews.hiring' },
    { to: '/admin/verification', label: 'Document requests pending', n: q.documents, icon: FiFolder, color: 'aqua', perm: 'reviews.documents' },
  ].filter(t => can(t.perm))
  const chart = o.charts.map(c => ({ label: c.month, revenue: c.revenueCents, professionals: c.professionals, employers: c.employers, hires: c.hires }))
  const quick = [
    { to: '/admin/users/professionals', label: 'Professionals', icon: FiUsers, perm: 'users.view' },
    { to: '/admin/users/employers', label: 'Employers', icon: FiBriefcase, perm: 'users.view' },
    { to: '/admin/billing', label: 'Billing & Memberships', icon: FiCreditCard, perm: 'billing.view' },
    { to: '/admin/founding-invites', label: 'Founding Invitations', icon: FiGift, perm: 'billing.founding' },
    { to: '/admin/legal', label: 'Legal Pages', icon: FiBookOpen, perm: 'content.legal' },
    { to: '/admin/staff', label: 'Staff & Roles', icon: FiShield, perm: 'staff.manage' },
    { to: '/admin/ui-settings', label: 'UI Settings', icon: FiSliders, perm: 'settings.ui' },
  ].filter(x => can(x.perm))
  return (
    <>
      <PageHeader title="Overview" subtitle={`${hello}, ${me.name || me.email.split('@')[0]}. Here is what is happening on the platform.`} crumbs={[{ label: 'Overview' }]} />

      {o.alerts.length > 0 && <div className="ad-grid" style={{ marginBottom: 20 }}>{o.alerts.map((a, i) => <Alert key={i} kind={a.level === 'danger' ? 'danger' : a.level === 'info' ? 'info' : 'warning'}>{a.text} <Link to={a.to}>Open</Link></Alert>)}</div>}

      <div className="ad-grid ad-grid--main">
        <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', alignContent: 'start' }}>
          <Kpi icon={FiUsers} color="blue" label="Healthcare professionals" value={num(o.users.professionals)} sub={`${num(o.users.new7)} new sign-ups this week (all users)`} to={can('users.view') ? '/admin/users/professionals' : undefined} />
          <Kpi icon={FiBriefcase} color="pink" label="Employers" value={num(o.users.employers)} sub={`${num(o.users.new30)} new sign-ups in 30 days`} to={can('users.view') ? '/admin/users/employers' : undefined} />
          <Kpi icon={FiTrendingUp} color="green" label="Monthly recurring revenue" value={money(o.revenue.mrrCents, { whole: true })} sub={`${num(o.memberships.standard)} Standard · ${num(o.memberships.founding)} Founding`} to={can('analytics.view') ? '/admin/insights' : undefined} />
          <Kpi icon={FiDollarSign} color="orange" label="Collected this month" value={money(o.revenue.monthCents)} sub={`${money(o.revenue.refundsCents)} refunded · ${money(o.revenue.taxCents)} tax`} to={can('analytics.view') ? '/admin/insights' : undefined} />
        </div>
        <Card title="Earnings" subtitle="Payments collected per month (last 12 months)">
          <BarLineChart data={chart} bars={[{ key: 'revenue', label: 'Revenue', color: '#0F4C81' }]} format={(v, axis) => money(v, { whole: true }).replace(axis ? '.00' : '', '')} />
        </Card>
      </div>

      <div className="ad-grid ad-grid--3 ad-mt">
        <Card title="To do" subtitle="Items waiting for the team">
          {todo.length ? (
            <ul className="ad-list">
              {todo.map(t => (
                <li key={t.label}>
                  <span className={`ad-kpi__icon ad-c-${t.color}`} style={{ width: 36, height: 36, fontSize: '0.95rem' }} aria-hidden="true"><t.icon /></span>
                  <span className="ad-list__main"><strong>{t.label}</strong></span>
                  {t.n ? <Link className="ad-btn ad-btn--outline ad-btn--sm" to={t.to}>{t.n} to review</Link> : <span className="ad-pill ad-pill--soft-green"><FiCheckCircle aria-hidden="true" /> Clear</span>}
                </li>
              ))}
            </ul>
          ) : <Empty>No review queues in your role.</Empty>}
        </Card>
        <Card title="Memberships" subtitle={`Founding places: ${o.memberships.foundingActive} of ${o.memberships.foundingCap}`}>
          <StackBar items={[
            { label: 'Standard', value: o.memberships.standard, color: '#0F4C81' },
            { label: 'Founding', value: o.memberships.founding, color: '#2EAF8F' },
            { label: 'Payment due', value: o.memberships.grace, color: '#E8891A' },
          ]} />
          <div className="ad-mini" style={{ marginTop: 14 }}><div><div className="ad-mini__label">Failed payments waiting</div><div className="ad-mini__value">{num(o.revenue.failedOpen)}</div></div>{can('analytics.view') && <Link to="/admin/insights" className="ad-btn ad-btn--ghost ad-btn--sm">View</Link>}</div>
          <div className="ad-mini"><div><div className="ad-mini__label">Cancelled, still running</div><div className="ad-mini__value">{num(o.memberships.canceledRunning)}</div></div></div>
        </Card>
        <Card title="Hiring activity">
          <BarList items={[
            { label: 'Interview requests (7 days)', value: o.hiring.requests7 },
            { label: 'Interview requests (30 days)', value: o.hiring.requests30 },
            { label: 'Interviews in the next 7 days', value: o.hiring.scheduledNext7, color: '#6A4FC7' },
            { label: 'Offers (30 days)', value: o.hiring.offers30, color: '#E8891A' },
            { label: 'Hires (30 days)', value: o.hiring.hires30, color: '#2EAF8F' },
          ]} />
        </Card>
      </div>

      <div className="ad-grid ad-grid--2 ad-mt">
        <Card title="Sign-ups" subtitle="New accounts per month">
          <BarLineChart data={chart} bars={[{ key: 'professionals', label: 'Professionals', color: '#0F4C81' }, { key: 'employers', label: 'Employers', color: '#C2417A' }]} height={230} />
        </Card>
        <Card title="Quick links">
          <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
            {quick.map(x => <Link key={x.to} to={x.to} className="ad-btn ad-btn--outline" style={{ justifyContent: 'flex-start' }}><x.icon aria-hidden="true" />{x.label}</Link>)}
          </div>
          {o.users.suspended > 0 && <p className="ad-hint" style={{ marginTop: 14 }}><FiAlertTriangle aria-hidden="true" /> {o.users.suspended} suspended account{o.users.suspended === 1 ? '' : 's'}.</p>}
          <p className="ad-hint" style={{ marginTop: 8 }}><FiCalendar aria-hidden="true" /> Figures refresh every 2 minutes.</p>
        </Card>
      </div>
    </>
  )
}
