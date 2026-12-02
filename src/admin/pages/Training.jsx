import { useCallback, useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { FiPlus, FiBookOpen, FiUsers, FiAward, FiEye, FiEyeOff, FiTrash2, FiSave, FiFilter, FiX, FiStar, FiRotateCcw, FiSlash, FiArrowUp, FiArrowDown } from 'react-icons/fi'
import { adminTrainingApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, Tabs, DataTable, Pager, Pill, Modal, Alert, SearchBox, FilterPill, Switch, fmtDate, fmtDateTime, num } from '../ui'
import { CATEGORY_LABELS } from '../../components/training/TrainingTab'
import '../../components/training/training.css'

/* Admin → Training Lessons (Phase 5b): write, preview, publish or hide lessons; follow each professional's
   progress; revoke or restore certificates. New lessons start hidden until published. */
const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
const PROGRESS = { in_progress: ['In progress', 'pending'], completed: ['Completed', 'active'], failed: ['Not passed yet', 'inactive'] }
const CERT = { active: ['Active', 'active'], revoked: ['Revoked', 'inactive'], expired: ['Expired', 'soft'] }
const BLANK_Q = () => ({ question: '', options: ['', ''], correctAnswer: 0, explanation: '' })
const BLANK = { title: '', description: '', category: 'professionalism', difficulty: 'beginner', duration: '15', order: '0', content: '', videoUrl: '', resources: [], premium: false, passingScore: '80', questions: [BLANK_Q()] }

export default function Training() {
  const [tab, setTab] = useState('lessons')
  const [data, setData] = useState(null)
  const [edit, setEdit] = useState(null) // 'new' or lesson id
  const load = useCallback(() => adminTrainingApi.lessons().then(setData).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const t = data?.totals
  return (
    <>
      <PageHeader title="Training Lessons" subtitle="Lessons professionals take in their dashboard. Passing a lesson's questions issues a certificate." crumbs={[{ label: 'Content' }, { label: 'Training Lessons' }]}
        actions={<button type="button" className="ad-btn ad-btn--primary" onClick={() => setEdit('new')}><FiPlus aria-hidden="true" />New lesson</button>} />
      <RequirePerm perm="content.training">
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          <Kpi icon={FiBookOpen} color="blue" label="Lessons" value={t ? `${num(t.published)} published` : '—'} sub={t ? `${num(t.lessons)} in total` : ' '} />
          <Kpi icon={FiUsers} color="green" label="Professionals learning" value={t ? num(t.learners) : '—'} sub="started at least one lesson" />
          <Kpi icon={FiAward} color="purple" label="Certificates" value={t ? num(t.certificates) : '—'} sub="active" />
        </div>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: 'lessons', label: 'Lessons', icon: FiBookOpen }, { key: 'progress', label: 'Progress', icon: FiUsers }, { key: 'certificates', label: 'Certificates', icon: FiAward }]} />
        <div style={{ marginTop: 16 }}>
          {tab === 'lessons' && <Lessons data={data} onOpen={setEdit} onChanged={load} />}
          {tab === 'progress' && <Progress lessons={data?.lessons || []} />}
          {tab === 'certificates' && <Certificates onChanged={load} />}
        </div>
      </RequirePerm>
      {edit && <Editor id={edit} onClose={() => setEdit(null)} onSaved={load} />}
    </>
  )
}

function Lessons({ data, onOpen, onChanged }) {
  async function toggle(l) {
    const on = !l.isActive
    if (!(await confirmDialog({ title: on ? `Publish "${l.title}"?` : `Hide "${l.title}"?`, message: on ? 'Professionals see the lesson in their Training tab straight away.' : 'Professionals no longer see the lesson. Progress and certificates already earned are kept.', confirmText: on ? 'Publish' : 'Hide' }))) return
    try { await adminTrainingApi.visibility(l._id, on); toast.success(on ? 'Lesson published.' : 'Lesson hidden.'); onChanged() } catch (e) { toast.error(e.message) }
  }
  return (
    <Card flush>
      <DataTable rows={data?.lessons || []} loading={!data} rowKey={l => l._id} onRowClick={l => onOpen(l._id)} empty="No lessons yet. Click New lesson to write the first one."
        columns={[
          { key: 'title', label: 'Lesson', main: true, render: l => <><strong>{l.title}{l.premium && <FiStar aria-label="Premium" style={{ marginLeft: 6, verticalAlign: -2, color: 'var(--ad-gold)' }} />}</strong><span className="ad-sub">{CATEGORY_LABELS[l.category] || l.category} · {l.duration} min · order {l.order}</span></> },
          { key: 'isActive', label: 'Status', render: l => <Pill status={l.isActive ? 'active' : 'soft'}>{l.isActive ? 'Published' : 'Hidden'}</Pill> },
          { key: 'questions', label: 'Questions', render: l => <span className="ad-sub">{l.questions} · pass {l.passingScore}%</span> },
          { key: 'stats', label: 'Started · completed', render: l => <span className="ad-sub">{num(l.stats.started)} · {num(l.stats.completed)}{l.stats.started ? ` (${Math.round((l.stats.completed / l.stats.started) * 100)}%)` : ''}</span> },
          { key: 'avg', label: 'Average best score', render: l => <span className="ad-sub">{l.stats.averageBestScore === null ? '—' : `${l.stats.averageBestScore}%`}</span> },
          { key: 'certs', label: 'Certificates', render: l => <span className="ad-sub">{num(l.stats.certificates)}</span> },
          { key: 'act', label: '', render: l => <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={e => { e.stopPropagation(); toggle(l) }}>{l.isActive ? <><FiEyeOff aria-hidden="true" />Hide</> : <><FiEye aria-hidden="true" />Publish</>}</button> },
        ]} />
    </Card>
  )
}

/* ── Editor ── */
function toForm(l) {
  return { title: l.title || '', description: l.description || '', category: l.category || 'professionalism', difficulty: l.difficulty || 'beginner', duration: String(l.duration ?? 15), order: String(l.order ?? 0), content: l.content || '', videoUrl: l.videoUrl || '', resources: (l.resources || []).map(r => ({ title: r.title || '', url: r.url || '' })), premium: !!l.premium, passingScore: String(l.assessment?.passingScore ?? 80), questions: (l.assessment?.questions || []).map(q => ({ question: q.question || '', options: [...(q.options || [])], correctAnswer: q.correctAnswer ?? 0, explanation: q.explanation || '' })) }
}
function check(f) {
  const e = []
  if (f.title.trim().length < 3) e.push('Give the lesson a title (at least 3 characters).')
  if (f.description.trim().length < 3) e.push('Add a short description.')
  const d = Number(f.duration); if (!Number.isInteger(d) || d < 1 || d > 600) e.push('Duration must be 1 to 600 minutes.')
  const o = Number(f.order); if (!Number.isInteger(o) || o < 0 || o > 9999) e.push('Order must be a whole number from 0.')
  if (f.content.trim().length < 10) e.push('Write the lesson content.')
  if (f.videoUrl.trim() && !/^https:\/\//i.test(f.videoUrl.trim())) e.push('The video link must start with https://')
  f.resources.forEach((r, i) => { if (!r.title.trim() || !/^https:\/\//i.test(r.url.trim())) e.push(`Further reading ${i + 1}: add a title and a link starting with https://`) })
  const p = Number(f.passingScore); if (!Number.isInteger(p) || p < 1 || p > 100) e.push('The pass mark must be 1 to 100%.')
  if (!f.questions.length) e.push('Add at least one question.')
  f.questions.forEach((q, i) => {
    if (q.question.trim().length < 3) e.push(`Question ${i + 1}: write the question.`)
    if (q.options.length < 2 || q.options.some(x => !x.trim())) e.push(`Question ${i + 1}: every answer needs text (at least 2 answers).`)
    if (q.correctAnswer >= q.options.length) e.push(`Question ${i + 1}: choose the correct answer.`)
  })
  return e
}
const toBody = f => ({ title: f.title.trim(), description: f.description.trim(), category: f.category, difficulty: f.difficulty, duration: Number(f.duration), order: Number(f.order), content: f.content, videoUrl: f.videoUrl.trim(), resources: f.resources.map(r => ({ title: r.title.trim(), url: r.url.trim() })), premium: f.premium, assessment: { passingScore: Number(f.passingScore), questions: f.questions.map(q => ({ question: q.question.trim(), options: q.options.map(x => x.trim()), correctAnswer: q.correctAnswer, explanation: q.explanation.trim() })) } })

function Editor({ id, onClose, onSaved }) {
  const isNew = id === 'new'
  const [lesson, setLesson] = useState(isNew ? {} : null)
  const [f, setF] = useState(isNew ? BLANK : null)
  const [orig, setOrig] = useState(isNew ? JSON.stringify(BLANK) : '')
  const [tab, setTab] = useState('details')
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  useEffect(() => { if (!isNew) adminTrainingApi.lesson(id).then(l => { setLesson(l); const v = toForm(l); setF(v); setOrig(JSON.stringify(v)) }).catch(e => { toast.error(e.message); onClose() }) }, [id, isNew]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = f && JSON.stringify(f) !== orig
  const set = patch => setF(x => ({ ...x, ...patch }))
  const setQ = (i, patch) => setF(x => ({ ...x, questions: x.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }))
  const moveQ = (i, d) => setF(x => { const qs = [...x.questions]; const [q] = qs.splice(i, 1); qs.splice(i + d, 0, q); return { ...x, questions: qs } })
  const errors = f ? check(f) : []
  const used = (lesson?.stats?.started || 0) > 0
  async function close() { if (!dirty || (await confirmDialog({ title: 'Discard your changes?', message: 'The changes to this lesson are not saved.', confirmText: 'Discard', danger: true }))) onClose() }
  async function save() {
    setTried(true)
    if (errors.length) { toast.error(errors[0]); return }
    if (used && lesson.assessment?.questions?.length !== f.questions.length && !(await confirmDialog({ title: 'Change the questions?', message: 'Professionals have already answered this lesson. Earlier attempts and certificates are kept, but their answers were given to the old questions.', confirmText: 'Save anyway' }))) return
    setBusy(true)
    try {
      const r = isNew ? await adminTrainingApi.create(toBody(f)) : await adminTrainingApi.update(id, toBody(f))
      toast.success(isNew ? 'Lesson created. It stays hidden until you publish it.' : 'Lesson saved.')
      onSaved(); setOrig(JSON.stringify(f)); onClose(r)
    } catch (e) { toast.error(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  async function remove() {
    if (!(await confirmDialog({ title: `Delete "${lesson.title}"?`, message: 'The lesson is removed for good. Nobody has started it yet.', confirmText: 'Delete lesson', danger: true }))) return
    try { await adminTrainingApi.remove(id); toast.success('Lesson deleted.'); onSaved(); onClose() } catch (e) { toast.error(e.message) }
  }
  return (
    <Modal size="xl" title={isNew ? 'New lesson' : f ? `Edit: ${f.title || 'lesson'}` : 'Lesson'} subtitle={isNew ? 'New lessons start hidden. Publish from the list when ready.' : lesson ? `${lesson.isActive ? 'Published' : 'Hidden'} · last saved ${fmtDateTime(lesson.updatedAt)}` : ''} onClose={close}
      footer={f && <>
        {!isNew && !used && <button type="button" className="ad-btn ad-btn--ghost" onClick={remove} style={{ marginRight: 'auto', color: 'var(--ad-red)' }}><FiTrash2 aria-hidden="true" />Delete</button>}
        <button type="button" className="ad-btn ad-btn--outline" onClick={close}>Cancel</button>
        <button type="button" className="ad-btn ad-btn--primary" disabled={busy || (!isNew && !dirty)} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : isNew ? 'Create lesson' : 'Save lesson'}</button>
      </>}>
      {!f ? <div className="ad-skel" style={{ height: 360 }} /> : (
        <>
          <div style={{ margin: '-8px -22px 16px' }}>
            <Tabs value={tab} onChange={setTab} tabs={[{ key: 'details', label: 'Details' }, { key: 'content', label: 'Content' }, { key: 'questions', label: `Questions (${f.questions.length})` }, { key: 'preview', label: 'Preview' }]} />
          </div>
          {tried && errors.length > 0 && <div style={{ marginBottom: 14 }}><Alert kind="warning"><strong>Please fix:</strong><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{errors.slice(0, 6).map(x => <li key={x}>{x}</li>)}</ul></Alert></div>}
          {tab === 'details' && (
            <>
              <div className="ad-field"><label className="ad-label" htmlFor="tl-t">Title</label><input id="tl-t" className="ad-input" maxLength={150} value={f.title} onChange={e => set({ title: e.target.value })} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="tl-d">Short description</label><textarea id="tl-d" className="ad-textarea" rows={2} maxLength={600} value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Shown on the lesson card." /></div>
              <div className="ad-form-row">
                <div className="ad-field"><label className="ad-label" htmlFor="tl-c">Category</label><select id="tl-c" className="ad-select" value={f.category} onChange={e => set({ category: e.target.value })}>{Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                <div className="ad-field"><label className="ad-label" htmlFor="tl-l">Level</label><select id="tl-l" className="ad-select" value={f.difficulty} onChange={e => set({ difficulty: e.target.value })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              </div>
              <div className="ad-form-row">
                <div className="ad-field"><label className="ad-label" htmlFor="tl-m">Duration (minutes)</label><input id="tl-m" type="number" min={1} max={600} className="ad-input" value={f.duration} onChange={e => set({ duration: e.target.value })} /></div>
                <div className="ad-field"><label className="ad-label" htmlFor="tl-o">Order</label><input id="tl-o" type="number" min={0} className="ad-input" value={f.order} onChange={e => set({ order: e.target.value })} /><span className="ad-hint">Lessons are listed by category, then by this number.</span></div>
              </div>
              <div className="ad-field" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Switch on={f.premium} onChange={v => set({ premium: v })} label="Premium lesson" />
                <span>Premium lesson <span className="ad-sub">Only professionals whose package includes Premium training can open it.</span></span>
              </div>
            </>
          )}
          {tab === 'content' && (
            <>
              <div className="ad-field"><label className="ad-label" htmlFor="tl-x">Lesson content</label>
                <textarea id="tl-x" className="ad-textarea" rows={16} maxLength={60000} value={f.content} onChange={e => set({ content: e.target.value })} style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.85rem' }} placeholder={'## Heading\n\nA paragraph of text.\n\n- A point\n- Another point\n\n**Bold** and *italic* text, [a link](https://example.com).'} />
                <span className="ad-hint">Formatting: ## for a heading, - for a list, **bold**, *italic*, [text](https://link). Check it on the Preview tab.</span></div>
              <div className="ad-field"><label className="ad-label" htmlFor="tl-v">Video link (optional)</label><input id="tl-v" className="ad-input" maxLength={500} value={f.videoUrl} onChange={e => set({ videoUrl: e.target.value })} placeholder="https://" /></div>
              <div className="ad-field"><span className="ad-label">Further reading (optional)</span>
                {f.resources.map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    <input className="ad-input" style={{ flex: '1 1 160px' }} aria-label={`Link ${i + 1} title`} placeholder="Title" value={r.title} maxLength={150} onChange={e => set({ resources: f.resources.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                    <input className="ad-input" style={{ flex: '2 1 220px' }} aria-label={`Link ${i + 1} address`} placeholder="https://" value={r.url} maxLength={500} onChange={e => set({ resources: f.resources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                    <button type="button" className="ad-btn ad-btn--icon" aria-label={`Remove link ${i + 1}`} onClick={() => set({ resources: f.resources.filter((_, j) => j !== i) })}><FiX /></button>
                  </div>
                ))}
                {f.resources.length < 20 && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ resources: [...f.resources, { title: '', url: '' }] })}><FiPlus aria-hidden="true" />Add a link</button>}
              </div>
            </>
          )}
          {tab === 'questions' && (
            <>
              <div className="ad-field" style={{ maxWidth: 240 }}><label className="ad-label" htmlFor="tl-p">Pass mark (%)</label><input id="tl-p" type="number" min={1} max={100} className="ad-input" value={f.passingScore} onChange={e => set({ passingScore: e.target.value })} /></div>
              {used && <div style={{ marginBottom: 12 }}><Alert kind="info">Professionals have already answered this lesson. Fixing wording is fine; adding, removing or reordering questions does not change earlier results.</Alert></div>}
              {f.questions.map((q, i) => (
                <fieldset key={i} className="ad-card" style={{ padding: 14, marginBottom: 12, border: '1px solid var(--ad-border)' }}>
                  <legend className="ad-label" style={{ padding: '0 6px' }}>Question {i + 1}</legend>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <textarea className="ad-textarea" rows={2} aria-label={`Question ${i + 1}`} maxLength={500} value={q.question} onChange={e => setQ(i, { question: e.target.value })} style={{ minHeight: 60 }} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <button type="button" className="ad-btn ad-btn--icon" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => moveQ(i, -1)}><FiArrowUp /></button>
                      <button type="button" className="ad-btn ad-btn--icon" aria-label={`Move question ${i + 1} down`} disabled={i === f.questions.length - 1} onClick={() => moveQ(i, 1)}><FiArrowDown /></button>
                    </span>
                  </div>
                  <span className="ad-hint" style={{ display: 'block', margin: '8px 0 4px' }}>Answers: select the correct one.</span>
                  {q.options.map((o, j) => (
                    <div key={j} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <input type="radio" name={`tl-q${i}`} checked={q.correctAnswer === j} onChange={() => setQ(i, { correctAnswer: j })} aria-label={`Answer ${j + 1} is correct`} style={{ width: 18, height: 18, accentColor: 'var(--ad-green)' }} />
                      <input className="ad-input" aria-label={`Question ${i + 1} answer ${j + 1}`} maxLength={300} value={o} onChange={e => setQ(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} />
                      <button type="button" className="ad-btn ad-btn--icon" aria-label={`Remove answer ${j + 1}`} disabled={q.options.length <= 2} onClick={() => setQ(i, { options: q.options.filter((_, k) => k !== j), correctAnswer: q.correctAnswer === j ? 0 : q.correctAnswer > j ? q.correctAnswer - 1 : q.correctAnswer })}><FiX /></button>
                    </div>
                  ))}
                  {q.options.length < 6 && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setQ(i, { options: [...q.options, ''] })}><FiPlus aria-hidden="true" />Add an answer</button>}
                  <div className="ad-field" style={{ marginTop: 8 }}><label className="ad-label" htmlFor={`tl-e${i}`}>Explanation (optional)</label><input id={`tl-e${i}`} className="ad-input" maxLength={1000} value={q.explanation} onChange={e => setQ(i, { explanation: e.target.value })} placeholder="Shown after the professional answers." /></div>
                  <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" style={{ color: 'var(--ad-red)' }} disabled={f.questions.length <= 1} onClick={() => set({ questions: f.questions.filter((_, k) => k !== i) })}><FiTrash2 aria-hidden="true" />Remove question</button>
                </fieldset>
              ))}
              {f.questions.length < 50 && <button type="button" className="ad-btn ad-btn--outline" onClick={() => set({ questions: [...f.questions, BLANK_Q()] })}><FiPlus aria-hidden="true" />Add a question</button>}
            </>
          )}
          {tab === 'preview' && (
            <div className="trn">
              <p className="ad-hint" style={{ margin: 0 }}>This is how professionals see the lesson.</p>
              <article className="trn-lesson">
                <div className="trn-meta"><span className="trn-chip">{CATEGORY_LABELS[f.category]}</span><span>{f.duration} min</span>{f.premium && <span className="trn-chip trn-chip--gold"><FiStar aria-hidden="true" /> Premium</span>}</div>
                <h2 className="trn-lesson__title">{f.title || 'Lesson title'}</h2>
                <p className="cgd-section-sub" style={{ margin: 0 }}>{f.description}</p>
                <div className="trn-content"><ReactMarkdown>{f.content || '*No content yet.*'}</ReactMarkdown></div>
                <div className="trn-actions"><span className="trn-hint">{f.questions.length} question{f.questions.length === 1 ? '' : 's'} · pass mark {f.passingScore}%</span></div>
              </article>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

/* ── Progress ── */
function Progress({ lessons }) {
  const [q, setQ] = useState({ q: '', lessonId: '', status: '', page: 1 })
  const [data, setData] = useState(null)
  useEffect(() => { setData(null); adminTrainingApi.progress(q).then(setData).catch(e => toast.error(e.message)) }, [q])
  const set = patch => setQ(x => ({ ...x, ...patch, page: 1 }))
  return (
    <Card flush>
      <div className="ad-filters">
        <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search name or email" />
        <FilterPill icon={FiBookOpen} label="Lesson" value={q.lessonId} options={[{ value: '', label: 'All lessons' }, ...lessons.map(l => ({ value: l._id, label: l.title }))]} onChange={v => set({ lessonId: v })} />
        <FilterPill icon={FiFilter} label="Status" value={q.status} options={[{ value: '', label: 'Any status' }, ...Object.entries(PROGRESS).map(([value, [label]]) => ({ value, label }))]} onChange={v => set({ status: v })} />
        {(q.q || q.lessonId || q.status) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', lessonId: '', status: '' })}><FiX aria-hidden="true" />Clear</button>}
      </div>
      <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} empty="No progress yet."
        columns={[
          { key: 'name', label: 'Professional', main: true, render: r => <><strong>{r.name || r.email || 'Deleted account'}</strong><span className="ad-sub">{r.email}</span></> },
          { key: 'lesson', label: 'Lesson', render: r => r.lesson },
          { key: 'status', label: 'Status', render: r => <Pill status={(PROGRESS[r.status] || [])[1] || 'soft'}>{(PROGRESS[r.status] || [r.status])[0]}</Pill> },
          { key: 'score', label: 'Best · last score', render: r => <span className="ad-sub">{r.bestScore === null ? '—' : `${r.bestScore}%`} · {r.lastScore === null ? '—' : `${r.lastScore}%`}</span> },
          { key: 'attempts', label: 'Attempts', render: r => <span className="ad-sub">{r.attempts} · {r.timeSpent} min</span> },
          { key: 'updatedAt', label: 'Last activity', render: r => <span className="ad-sub">{fmtDateTime(r.updatedAt)}</span> },
        ]} />
      {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
    </Card>
  )
}

/* ── Certificates ── */
function Certificates({ onChanged }) {
  const [q, setQ] = useState({ q: '', status: '', page: 1 })
  const [data, setData] = useState(null)
  const [revoke, setRevoke] = useState(null)
  const load = useCallback(() => { setData(null); adminTrainingApi.certificates(q).then(setData).catch(e => toast.error(e.message)) }, [q])
  useEffect(() => { load() }, [load])
  const set = patch => setQ(x => ({ ...x, ...patch, page: 1 }))
  async function restore(c) {
    if (!(await confirmDialog({ title: `Restore certificate ${c.number}?`, message: `${c.name || c.email} sees the certificate again and it shows as active when checked.`, confirmText: 'Restore' }))) return
    try { await adminTrainingApi.restore(c._id); toast.success('Certificate restored.'); load(); onChanged() } catch (e) { toast.error(e.message) }
  }
  return (
    <Card flush>
      <div className="ad-filters">
        <SearchBox value={q.q} onChange={v => set({ q: v })} placeholder="Search name, email or certificate number" />
        <FilterPill icon={FiFilter} label="Status" value={q.status} options={[{ value: '', label: 'Any status' }, ...Object.entries(CERT).map(([value, [label]]) => ({ value, label }))]} onChange={v => set({ status: v })} />
        {(q.q || q.status) && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => set({ q: '', status: '' })}><FiX aria-hidden="true" />Clear</button>}
      </div>
      <DataTable rows={data?.data || []} loading={!data} rowKey={r => r._id} empty="No certificates yet."
        columns={[
          { key: 'name', label: 'Professional', main: true, render: r => <><strong>{r.name || r.email || 'Deleted account'}</strong><span className="ad-sub">{r.email}</span></> },
          { key: 'title', label: 'Lesson', render: r => <>{r.title}<span className="ad-sub ad-mono">{r.number}</span></> },
          { key: 'score', label: 'Score', render: r => `${r.score}%` },
          { key: 'issuedAt', label: 'Issued', render: r => fmtDate(r.issuedAt) },
          { key: 'status', label: 'Status', render: r => <><Pill status={(CERT[r.status] || [])[1] || 'soft'}>{(CERT[r.status] || [r.status])[0]}</Pill>{r.revokedReason && <span className="ad-sub">{r.revokedReason}</span>}</> },
          { key: 'act', label: '', render: r => (r.status === 'revoked'
            ? <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => restore(r)}><FiRotateCcw aria-hidden="true" />Restore</button>
            : <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" style={{ color: 'var(--ad-red)' }} onClick={() => setRevoke(r)}><FiSlash aria-hidden="true" />Revoke</button>) },
        ]} />
      {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={p => setQ(x => ({ ...x, page: p }))} />}
      {revoke && <RevokeModal c={revoke} onClose={() => setRevoke(null)} onDone={() => { setRevoke(null); load(); onChanged() }} />}
    </Card>
  )
}
function RevokeModal({ c, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    if (reason.trim().length < 3) { toast.error('Give a reason.'); return }
    setBusy(true)
    try { await adminTrainingApi.revoke(c._id, reason.trim()); toast.success('Certificate revoked.'); onDone() } catch (e) { toast.error(e.message); setBusy(false) }
  }
  return (
    <Modal title={`Revoke certificate ${c.number}?`} subtitle={`${c.title} · ${c.name || c.email}`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--danger" disabled={busy} onClick={go}><FiSlash aria-hidden="true" />{busy ? 'Revoking…' : 'Revoke certificate'}</button></>}>
      <p style={{ marginTop: 0 }}>The professional no longer sees the certificate, and anyone checking its number sees it as revoked. Passing the lesson again does not issue a new one; you can restore it later.</p>
      <div className="ad-field"><label className="ad-label" htmlFor="rv-r">Reason (kept in the Audit Log)</label><textarea id="rv-r" className="ad-textarea" rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>
      <Alert kind="info">Revoking does not change the professional's lesson progress.</Alert>
    </Modal>
  )
}
