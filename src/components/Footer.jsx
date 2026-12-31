import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { platformApi } from '../lib/api'
import './Footer.css'

const quickLinks = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/for-caregivers', label: 'For Healthcare Professionals' },
  { to: '/for-agencies', label: 'For Agencies & Employers' },
  { to: '/standards', label: 'Our Standards' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/founding-agency', label: 'Founding Agency Program' },
]

/* Support contact comes from Admin → Platform Settings; until it loads (or if it fails) the original text shows. */
const DEFAULT_EMAIL = 'Contact@thecareintegrityproject.com'
let contactRequest = null
const loadContact = () => (contactRequest ||= platformApi.public().catch(() => { contactRequest = null; return {} }))

export default function Footer() {
  const [contact, setContact] = useState({})
  useEffect(() => { let live = true; loadContact().then(r => { if (live && r) setContact(r) }); return () => { live = false } }, [])
  return (
    <footer className="footer">
      <div className="footer__main">
        <div className="footer__grid">
          {/* Column 1: About */}
          <div className="footer__col">
            <div className="footer__logo">
              <img src="/Footer Logo.png" alt="The Care Integrity Project" className="footer__logo-img" />
            </div>
            <p className="footer__blurb">
              We believe caregivers should be equipped before they are expected to perform-
              and recognized for the professionalism they demonstrate. Building a professional
              standard for caregiving across every setting.
            </p>
            <p className="footer__tagline">
              Equipping caregivers. Elevating Care.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="footer__col">
            <h3 className="footer__col-heading">Quick Links</h3>
            <ul className="footer__links">
              {quickLinks.map(({ to, label }) => (
                <li key={to}>
                  <Link to={to} className="footer__link">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact */}
          <div className="footer__col">
            <h3 className="footer__col-heading">Get In Touch</h3>
            <p className="footer__contact-note">
              Interested in joining as a Founding Agency or learning more about our mission?
            </p>
            <div className="footer__contact-items">
              <div className="footer__contact-item">
                <span className="footer__contact-icon">✉</span>
                <span>{contact.supportEmail || DEFAULT_EMAIL}</span>
              </div>
              {contact.supportPhone && (
                <div className="footer__contact-item">
                  <span className="footer__contact-icon">☎</span>
                  <span>{contact.supportPhone}</span>
                </div>
              )}
              <div className="footer__contact-item">
                <span className="footer__contact-icon">📍</span>
                <span>Serving healthcare professionals nationwide</span>
              </div>
            </div>
            <Link to="/founding-agency" className="btn btn-gold footer__cta">
              Become a Founding Agency
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="footer__bottom">
        <div className="footer__bottom-inner">
          <div className="footer__bottom-top-row">
            <p className="footer__mission">
              Trusted Care · Stronger Communities · A Brighter Future
            </p>
            <p className="footer__copyright">
              © 2026 The Care Integrity Project. All rights reserved.
            </p>
          </div>
          <nav className="footer__legal-links" aria-label="Legal">
            <Link to="/privacy" className="footer__legal-link">Privacy Policy</Link>
            <span className="footer__legal-separator" aria-hidden="true">•</span>
            <Link to="/terms" className="footer__legal-link">Terms of Service</Link>
            <span className="footer__legal-separator" aria-hidden="true">•</span>
            <Link to="/refund-policy" className="footer__legal-link">Refund Policy</Link>
            <span className="footer__legal-separator" aria-hidden="true">•</span>
            <Link to="/professional-agreement" className="footer__legal-link">Professional&nbsp;User&nbsp;Agreement</Link>
            <span className="footer__legal-separator" aria-hidden="true">•</span>
            <Link to="/code-of-conduct" className="footer__legal-link">Code&nbsp;of&nbsp;Conduct</Link>
            <span className="footer__legal-separator" aria-hidden="true">•</span>
            <Link to="/legal" className="footer__legal-link">Legal</Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
