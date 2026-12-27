import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DOMPurify from 'dompurify'
import AdminPageShell from '../../components/admin/AdminPageShell'
import { adminLegalApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import './AdminBilling.css'
import './AdminLegal.css'
import '../Legal.css'

/* Admin editor for the legal pages: Terms of Service, Privacy Policy, Refund Policy, Legal Notice,
   Professional User Agreement, Code of Conduct.
   Edit Markdown (or import a Word/Markdown/HTML/text file), preview, save a draft, publish.
   Every published version is kept and can be restored into a new draft. */
const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')
const STATUS = { draft: 'Draft', published: 'Published', archived: 'Earlier version' }
const IMPORT_TYPES = '.docx,.md,.markdown,.html,.htm,.txt'

export default function AdminLegal() {
  const [params, setParams] = useSearchParams()
  const slug = params.get('page') || 'terms'
  const [pages, setPages] = useState(null)
  const [doc, setDoc] = useState(null)
  const [form, setForm] = useState({ title: '', markdown: '', changeNote: '', source: '' })
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState('')
  const [preview, setPreview] = useState('')
  const [viewing, setViewing] = useState(null)
  const importRef = useRef(null)
  const pdfRef = useRef(null)

  const loadList = useCallback(() => adminLegalApi.list().then(setPages).catch(e => toast.error(e.message)), [])
  const loadDoc = useCallback(async s => {
    try {
      const d = await adminLegalApi.get(s)
      setDoc(d)
      setForm({ title: d.editing.title || d.name, markdown: d.editing.markdown || '', changeNote: d.hasDraft ? (d.editing.changeNote || '') : '', source: '' })
      setDirty(false)
      setViewing(null)
    } catch (e) { toast.error(e.message) }
  }, [])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => { setDoc(null); loadDoc(slug) }, [slug, loadDoc])

  // Live preview, rendered and sanitized by the server exactly as the public page will be.
  useEffect(() => {
    if (!doc) return
    const t = setTimeout(() => {
      adminLegalApi.preview(slug, form.markdown).then(r => setPreview(r.html)).catch(() => {})
    }, 400)
    return () => clearTimeout(t)
  }, [form.markdown, slug, doc])

  // Warn before leaving the browser tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const change = (k, v) => { setForm(f => ({ ...f, [k]: v })); setDirty(true) }

  async function choosePage(s) {
    if (s === slug) return
    if (dirty && !(await confirmDialog({ title: 'Discard unsaved changes?', message: 'Your edits to this page have not been saved.', confirmText: 'Discard changes' }))) return
    setParams({ page: s })
  }

  async function run(label, fn, okMsg) {
    setBusy(label)
    try {
      const r = await fn()
      if (okMsg) toast.success(okMsg)
      return r ?? true
    } catch (e) {
      toast.error(e.errors?.[0]?.message || e.message)
      return null
    } finally { setBusy('') }
  }

  async function saveDraft(quiet) {
    if (form.title.trim().length < 2) { toast.error('Please enter a page title.'); return null }
    const ok = await run('save', () => adminLegalApi.saveDraft(slug, {
      title: form.title.trim(), markdown: form.markdown, changeNote: form.changeNote.trim(), ...(form.source ? { source: form.source } : {}),
    }), quiet ? null : 'Draft saved. It is not public until you publish it.')
    if (ok) { await loadDoc(slug); loadList() }
    return ok
  }

  async function publish() {
    if (!form.markdown.trim()) { toast.error('The page is empty.'); return }
    const name = doc?.name || 'this page'
    if (!(await confirmDialog({
      title: `Publish ${name}?`,
      message: `This version replaces the public ${name} straight away.${slug === 'terms' || slug === 'refund' ? ' Agencies will be asked to agree to the new version at their next checkout.' : ''}`,
      confirmText: 'Publish',
    }))) return
    if (dirty || !doc?.hasDraft) { if (!(await saveDraft(true))) return }
    const ok = await run('publish', () => adminLegalApi.publish(slug), `${name} published.`)
    if (ok) { await loadDoc(slug); loadList() }
  }

  async function discard() {
    if (!doc?.hasDraft) { await loadDoc(slug); return }
    if (!(await confirmDialog({ title: 'Discard this draft?', message: 'The draft will be deleted. The published page does not change.', confirmText: 'Discard draft' }))) return
    const ok = await run('discard', () => adminLegalApi.discard(slug), 'Draft discarded.')
    if (ok) { await loadDoc(slug); loadList() }
  }

  async function importFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (form.markdown.trim() && !(await confirmDialog({ title: 'Replace the editor content?', message: `The text in the editor will be replaced with the content of “${file.name}”. Nothing is saved until you save the draft.`, confirmText: 'Replace' }))) return
    const r = await run('import', () => adminLegalApi.importFile(slug, file))
    if (r?.markdown !== undefined) {
      setForm(f => ({ ...f, markdown: r.markdown, source: r.source, changeNote: f.changeNote || `Imported from ${file.name}`.slice(0, 300) }))
      setDirty(true)
      toast.success('File imported. Check the preview, then save the draft.')
    }
  }

  async function attachPdf(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if ((dirty || !doc?.hasDraft) && !(await saveDraft(true))) return
    const ok = await run('pdf', () => adminLegalApi.attachPdf(slug, file), 'PDF attached to the draft.')
    if (ok) { await loadDoc(slug); loadList() }
  }

  async function removePdf() {
    if (!(await confirmDialog({ title: 'Remove the PDF?', message: 'The download link will be removed from this draft. The published page keeps its PDF until you publish.', confirmText: 'Remove PDF' }))) return
    const ok = await run('pdf', () => adminLegalApi.removePdf(slug), 'PDF removed from the draft.')
    if (ok) { await loadDoc(slug); loadList() }
  }

  async function view(v) {
    if (viewing?._id === v._id) { setViewing(null); return }
    const r = await run('view', () => adminLegalApi.version(slug, v._id))
    if (r?._id) setViewing(r)
  }

  async function restore(v) {
    if (!(await confirmDialog({
      title: `Restore version ${v.version}?`,
      message: `Version ${v.version} is copied into the draft${doc?.hasDraft ? ', replacing the current draft' : ''}. You can review it before publishing.`,
      confirmText: 'Restore to draft',
    }))) return
    const ok = await run('restore', () => adminLegalApi.restore(slug, v._id), `Version ${v.version} copied into the draft.`)
    if (ok) { await loadDoc(slug); loadList() }
  }

  const editing = doc?.editing
  const isDraft = doc?.hasDraft
  const pdf = isDraft ? editing : null

  return (
    <AdminPageShell title="Legal Pages">
      <section className="atq" aria-label="Legal pages">
        <div className="abl-head">
          <div>
            <h2 className="atq-title">Legal pages</h2>
            <p className="atq-sub">Edit the public legal pages. Changes are saved as a draft and only go live when you publish them. Earlier versions are kept.</p>
          </div>
        </div>
        <div className="alg-pages" role="tablist" aria-label="Choose a page">
          {(pages || []).map(p => (
            <button key={p.slug} type="button" role="tab" aria-selected={p.slug === slug}
              className={`alg-page${p.slug === slug ? ' is-active' : ''}`} onClick={() => choosePage(p.slug)}>
              <span className="alg-page__name">{p.name}</span>
              <span className="alg-page__meta">
                {p.published ? `Published v${p.published.version}` : 'Not published'}
                {p.draft ? ' · draft pending' : ''}
              </span>
            </button>
          ))}
          {!pages && <p className="atq-empty">Loading…</p>}
        </div>
      </section>

      {!doc ? <section className="atq"><p className="atq-empty">Loading…</p></section> : (
        <>
          <section className="atq" aria-label={`Edit ${doc.name}`}>
            <div className="abl-head">
              <div>
                <h2 className="atq-title">{doc.name}</h2>
                <p className="atq-sub">
                  {isDraft ? `Editing draft v${editing.version}. ` : doc.published ? `Editing the published version (v${doc.published.version}). Saving creates a new draft. ` : 'This page has no content yet. '}
                  {doc.published && <>Public page: <Link to={doc.path} target="_blank" rel="noopener noreferrer">{doc.path}</Link></>}
                </p>
              </div>
              <span className={`abl-pill abl-pill--${dirty ? 'off' : 'on'}`} aria-live="polite">{dirty ? 'Unsaved changes' : isDraft ? 'Draft saved' : 'Up to date'}</span>
            </div>

            <div className="alg-fields">
              <label className="abl-field">
                <span className="abl-field__label">Page title</span>
                <input className="abl-input abl-input--wide" value={form.title} maxLength={150} onChange={e => change('title', e.target.value)} />
              </label>
              <label className="abl-field">
                <span className="abl-field__label">Change note (optional)</span>
                <input className="abl-input abl-input--wide" value={form.changeNote} maxLength={300} placeholder="e.g. Updated cancellation section" onChange={e => change('changeNote', e.target.value)} />
                <span className="abl-field__hint">Shown in the version history. Not public.</span>
              </label>
            </div>

            <div className="alg-toolbar">
              <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => importRef.current?.click()}>
                {busy === 'import' ? 'Importing…' : 'Import file'}
              </button>
              <input ref={importRef} type="file" accept={IMPORT_TYPES} hidden onChange={importFile} aria-label="Import a file" />
              <span className="alg-hint">Word (.docx), Markdown, HTML or plain text, up to 5 MB. Formatting: <code>## Heading</code>, <code>**bold**</code>, <code>- list item</code>, <code>[link](https://…)</code>.</span>
            </div>

            <div className="alg-editor">
              <label className="alg-pane">
                <span className="alg-pane__label">Content (Markdown)</span>
                <textarea className="alg-textarea" value={form.markdown} spellCheck onChange={e => change('markdown', e.target.value)} aria-label="Page content in Markdown" />
              </label>
              <div className="alg-pane">
                <span className="alg-pane__label">Preview</span>
                <div className="alg-preview legal__rendered" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(preview || '<p><em>Nothing to preview yet.</em></p>') }} />
              </div>
            </div>

            <div className="alg-pdf">
              <span className="abl-field__label">Downloadable PDF (optional)</span>
              {pdf?.pdfUrl ? (
                <span className="alg-pdf__row">
                  <a href={pdf.pdfUrl} target="_blank" rel="noopener noreferrer">{pdf.pdfName || 'PDF'}</a>
                  <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={removePdf}>Remove</button>
                  <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => pdfRef.current?.click()}>Replace</button>
                </span>
              ) : (
                <span className="alg-pdf__row">
                  {!isDraft && doc.published?.pdfUrl && <span className="alg-hint">The published version has a PDF. It carries over when you save a draft.</span>}
                  <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => pdfRef.current?.click()}>{busy === 'pdf' ? 'Uploading…' : 'Attach PDF'}</button>
                  <span className="alg-hint">Up to 10 MB. Visitors see a download link at the top of the page.</span>
                </span>
              )}
              <input ref={pdfRef} type="file" accept="application/pdf,.pdf" hidden onChange={attachPdf} aria-label="Attach a PDF" />
            </div>

            <div className="alg-actions">
              <button type="button" className="btn btn-blue" disabled={!!busy || (!dirty && isDraft)} onClick={() => saveDraft(false)}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>
              <button type="button" className="btn btn-green" disabled={!!busy || (!dirty && !isDraft)} onClick={publish}>{busy === 'publish' ? 'Publishing…' : 'Publish'}</button>
              <button type="button" className="btn btn-blue-outline" disabled={!!busy || (!dirty && !isDraft)} onClick={discard}>{isDraft ? 'Discard draft' : 'Undo changes'}</button>
            </div>
          </section>

          <section className="atq" aria-label="Version history">
            <h2 className="atq-title">Version history</h2>
            {!doc.history.length ? <p className="atq-empty">No versions yet.</p> : (
              <div className="abl-table-wrap">
                <table className="abl-table">
                  <thead><tr><th>Version</th><th>Status</th><th>Date</th><th>Note</th><th></th></tr></thead>
                  <tbody>
                    {doc.history.map(v => (
                      <tr key={v._id}>
                        <td><strong>v{v.version}</strong><span className="abl-sub">{v.title}</span></td>
                        <td><span className={`abl-pill abl-pill--${v.status === 'published' ? 'on' : 'off'}`}>{STATUS[v.status] || v.status}</span></td>
                        <td>{fmt(v.publishedAt || v.updatedAt)}</td>
                        <td>{v.changeNote || '—'}{v.pdfUrl ? <span className="abl-sub">PDF attached</span> : null}</td>
                        <td>
                          <div className="abl-actions">
                            <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => view(v)} aria-expanded={viewing?._id === v._id}>{viewing?._id === v._id ? 'Hide' : 'View'}</button>
                            {v.status !== 'draft' && <button type="button" className="btn btn-sm btn-blue-outline" disabled={!!busy} onClick={() => restore(v)}>Restore</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {viewing && (
              <div className="alg-viewer">
                <div className="alg-viewer__head">
                  <strong>v{viewing.version} · {viewing.title}</strong>
                  <button type="button" className="btn btn-sm btn-blue-outline" onClick={() => setViewing(null)}>Close</button>
                </div>
                <div className="legal__rendered" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(viewing.html) }} />
              </div>
            )}
          </section>
        </>
      )}
    </AdminPageShell>
  )
}
