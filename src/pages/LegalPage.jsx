import { useEffect, useState } from 'react'
import DOMPurify from 'dompurify'
import { legalApi } from '../lib/api'
import './Legal.css'

/* Public legal page (Terms, Privacy, Refund Policy, Legal Notice).
   Content is managed by admins at /admin/legal and arrives as sanitized HTML from the API.
   If the API cannot be reached, the built-in `Fallback` page is shown when one exists.
   MED-1: DOMPurify provides a client-side safety net on top of the server-side sanitize-html. */
const cache = {}

/* A leading "*Effective Date: ...*" line is shown in the hero, like the original pages. */
function splitDate(html = '') {
  const m = html.match(/^\s*<p><em>((?:Effective|Last updated)[^<]{0,80})<\/em><\/p>\s*/i)
  return m ? { date: m[1], body: html.slice(m[0].length) } : { date: '', body: html }
}

export default function LegalPage({ slug, title, Fallback }) {
  const [page, setPage] = useState(cache[slug] || null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setFailed(false)
    if (cache[slug]) setPage(cache[slug])
    else setPage(null)
    legalApi.page(slug)
      .then(p => { cache[slug] = p; if (live) setPage(p) })
      .catch(() => { if (live && !cache[slug]) setFailed(true) })
    return () => { live = false }
  }, [slug, attempt])

  if (failed && Fallback) return <Fallback />
  const { date, body } = splitDate(page?.html)

  return (
    <div className="legal">
      <section className="legal__hero">
        <div className="legal__hero-inner">
          <h1 className="legal__hero-title">{page?.title || title}</h1>
          {date && <p className="legal__hero-date">{date}</p>}
        </div>
      </section>
      <section className="legal__content section-pad">
        <div className="legal__content-inner">
          {page ? (
            <>
              {page.pdfUrl && (
                <p className="legal__download">
                  <a className="legal__link" href={page.pdfUrl} target="_blank" rel="noopener noreferrer">Download this page as a PDF</a>
                </p>
              )}
              <div className="legal__rendered" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(body) }} />
            </>
          ) : failed ? (
            <div className="legal__state" role="alert">
              <p>This page could not be loaded right now.</p>
              <button type="button" className="btn btn-blue" onClick={() => setAttempt(a => a + 1)}>Try again</button>
            </div>
          ) : (
            <p className="legal__state" aria-live="polite">Loading…</p>
          )}
        </div>
      </section>
    </div>
  )
}
