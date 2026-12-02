import { useCallback, useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { FiLock, FiStar, FiClock, FiCheckCircle, FiXCircle, FiAward, FiArrowLeft, FiBookOpen, FiExternalLink, FiCopy, FiRotateCcw, FiPlay, FiHelpCircle } from 'react-icons/fi'
import trainingApi from '../../lib/trainingApi'
import { toast } from '../feedback/feedback'
import './training.css'

/* Professional dashboard → Training (rebuilt in Phase 5b).
   List of published lessons → read the lesson → answer the questions → result with explanations.
   Passing issues a certificate. Premium lessons stay locked without Premium training (Phase 3b).
   onOpenMembership opens the Membership tab from a locked lesson. */
export const CATEGORY_LABELS = { professionalism: 'Professionalism', safety: 'Safety', communication: 'Communication', ethics: 'Ethics', skills: 'Skills', compliance: 'Compliance' }
const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
const fmtDate = d => (d ? new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '')
const idOf = v => String(v?._id || v || '')

export default function TrainingTab({ onOpenMembership } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [view, setView] = useState({ name: 'list' })
  const top = useRef(null)
  const load = useCallback(async () => {
    setError('')
    try {
      const [lessons, progress, certificates] = await Promise.all([trainingApi.getLessons(), trainingApi.getProgress(), trainingApi.getCertificates()])
      setData({ lessons: lessons || [], progress: progress || [], certificates: certificates || [] })
    } catch (e) { setError(e.message || 'Training could not be loaded.') }
  }, [])
  useEffect(() => { load() }, [load])
  const go = v => { setView(v); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })) }

  async function open(lesson) {
    try {
      const [full] = await Promise.all([trainingApi.getLesson(lesson._id), trainingApi.startLesson(lesson._id)])
      go({ name: 'lesson', lesson: full, startedAt: Date.now() })
      load()
    } catch (e) { toast.error(e.message || 'The lesson could not be opened.') }
  }

  if (error) return <div className="trn" ref={top}><div className="trn-alert" role="alert">{error} <button type="button" className="btn btn-blue-outline btn-sm" onClick={load}>Try again</button></div></div>
  if (!data) return <div className="trn" ref={top}><div className="trn-skel" aria-busy="true" aria-label="Loading training" /></div>

  const progressOf = id => data.progress.find(p => idOf(p.lessonId) === String(id)) || { status: 'not_started' }
  const certOf = id => data.certificates.find(c => idOf(c.lessonId) === String(id))

  if (view.name === 'lesson') return <div className="trn" ref={top}><Lesson lesson={view.lesson} onBack={() => go({ name: 'list' })} onQuiz={() => go({ ...view, name: 'quiz' })} /></div>
  if (view.name === 'quiz') return (
    <div className="trn" ref={top}>
      <Quiz lesson={view.lesson} onBack={() => go({ ...view, name: 'lesson' })} onSubmit={async answers => {
        const minutes = Math.round((Date.now() - view.startedAt) / 60000)
        const result = await trainingApi.submitAssessment(view.lesson._id, answers, minutes)
        go({ ...view, name: 'result', result, answers }); load()
      }} />
    </div>
  )
  if (view.name === 'result') return <div className="trn" ref={top}><Result lesson={view.lesson} result={view.result} onRetry={() => go({ ...view, name: 'quiz', startedAt: Date.now() })} onBack={() => go({ name: 'list' })} onCertificates={() => go({ name: 'certificates' })} /></div>
  if (view.name === 'certificates') return (
    <div className="trn" ref={top}>
      <button type="button" className="trn-back" onClick={() => go({ name: 'list' })}><FiArrowLeft aria-hidden="true" /> Back to lessons</button>
      <h2 className="cgd-section-title">My certificates</h2>
      <p className="cgd-section-sub">Each certificate has a number employers can use to check it.</p>
      {data.certificates.length ? <div className="trn-certs">{data.certificates.map(c => <Certificate key={c._id} c={c} />)}</div>
        : <div className="cgd-empty">No certificates yet. Pass a lesson's questions to earn one.</div>}
    </div>
  )

  const done = data.lessons.filter(l => progressOf(l._id).status === 'completed').length
  return (
    <div className="trn" ref={top}>
      <h2 className="cgd-section-title">Training</h2>
      <p className="cgd-section-sub">Short lessons on the Care Integrity Standards. Pass the questions at the end of a lesson to earn a certificate.</p>
      <div className="trn-stats">
        <div className="trn-stat"><span className="trn-stat__v">{done}/{data.lessons.length}</span><span className="trn-stat__l">Lessons completed</span></div>
        <button type="button" className="trn-stat trn-stat--btn" onClick={() => go({ name: 'certificates' })}><span className="trn-stat__v">{data.certificates.length}</span><span className="trn-stat__l">Certificates <span aria-hidden="true">›</span></span></button>
        <div className="trn-stat"><span className="trn-stat__v">{data.lessons.length ? Math.round((done / data.lessons.length) * 100) : 0}%</span><span className="trn-stat__l">Progress</span></div>
      </div>
      {data.lessons.length === 0 ? <div className="cgd-empty">No lessons are available yet. New lessons will appear here.</div> : (
        <ul className="trn-list">
          {data.lessons.map(l => {
            const p = progressOf(l._id), cert = certOf(l._id)
            const status = p.status === 'completed' ? ['Completed', 'accepted'] : p.status === 'failed' ? ['Not passed yet', 'declined'] : p.status === 'in_progress' ? ['In progress', 'pending'] : null
            return (
              <li key={l._id} className="trn-card">
                <div className="trn-card__body">
                  <div className="trn-meta">
                    <span className="trn-chip">{CATEGORY_LABELS[l.category] || l.category}</span>
                    <span><FiClock aria-hidden="true" /> {l.duration} min</span>
                    {!l.locked && <span><FiHelpCircle aria-hidden="true" /> {l.assessment?.questions?.length || 0} questions</span>}
                    {l.difficulty && <span>{LEVEL[l.difficulty] || l.difficulty}</span>}
                    {l.premium && <span className="trn-chip trn-chip--gold"><FiStar aria-hidden="true" /> Premium</span>}
                  </div>
                  <h3 className="trn-card__title">{l.title}</h3>
                  <p className="trn-card__desc">{l.description}</p>
                  {(status || cert) && (
                    <div className="trn-meta">
                      {status && <span className={`cgd-badge cgd-badge--${status[1]}`}>{status[0]}</span>}
                      {typeof p.bestScore === 'number' && <span>Best score {p.bestScore}%</span>}
                      {cert && <span className="trn-certified"><FiAward aria-hidden="true" /> Certified</span>}
                    </div>
                  )}
                </div>
                <div className="trn-card__side">
                  {l.locked ? (
                    <>
                      {onOpenMembership ? <button type="button" className="btn btn-blue-outline btn-sm" onClick={onOpenMembership}><FiLock aria-hidden="true" /> Unlock with a package</button>
                        : <span className="trn-locked"><FiLock aria-hidden="true" /> Premium lesson</span>}
                      <span className="trn-hint">Included in packages with Premium training.</span>
                    </>
                  ) : (
                    <button type="button" className={`btn btn-sm ${p.status === 'completed' ? 'btn-blue-outline' : 'btn-green'}`} onClick={() => open(l)}>
                      {p.status === 'completed' ? <><FiBookOpen aria-hidden="true" /> Review</> : p.status === 'not_started' ? <><FiPlay aria-hidden="true" /> Start</> : <><FiPlay aria-hidden="true" /> Continue</>}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Lesson({ lesson, onBack, onQuiz }) {
  const n = lesson.assessment?.questions?.length || 0
  return (
    <article className="trn-lesson">
      <button type="button" className="trn-back" onClick={onBack}><FiArrowLeft aria-hidden="true" /> Back to lessons</button>
      <div className="trn-meta">
        <span className="trn-chip">{CATEGORY_LABELS[lesson.category] || lesson.category}</span>
        <span><FiClock aria-hidden="true" /> {lesson.duration} min</span>
        {lesson.premium && <span className="trn-chip trn-chip--gold"><FiStar aria-hidden="true" /> Premium</span>}
      </div>
      <h2 className="trn-lesson__title">{lesson.title}</h2>
      <p className="cgd-section-sub">{lesson.description}</p>
      {lesson.videoUrl && <p><a className="trn-link" href={lesson.videoUrl} target="_blank" rel="noopener noreferrer"><FiExternalLink aria-hidden="true" /> Watch the video</a></p>}
      <div className="trn-content"><ReactMarkdown>{lesson.content || ''}</ReactMarkdown></div>
      {lesson.resources?.length > 0 && (
        <div className="trn-resources">
          <h3>Further reading</h3>
          <ul>{lesson.resources.map((r, i) => <li key={i}><a className="trn-link" href={r.url} target="_blank" rel="noopener noreferrer">{r.title} <FiExternalLink aria-hidden="true" /></a></li>)}</ul>
        </div>
      )}
      <div className="trn-actions">
        {n > 0 ? <button type="button" className="btn btn-green" onClick={onQuiz}>Answer the {n} question{n === 1 ? '' : 's'}</button> : <span className="trn-hint">This lesson has no questions yet.</span>}
        <span className="trn-hint">You need {lesson.assessment?.passingScore ?? 80}% to pass. You can try again as often as you like.</span>
      </div>
    </article>
  )
}

function Quiz({ lesson, onBack, onSubmit }) {
  const qs = lesson.assessment?.questions || []
  const [picked, setPicked] = useState({})
  const [busy, setBusy] = useState(false)
  const left = qs.length - Object.keys(picked).length
  async function submit(e) {
    e.preventDefault()
    if (left) { toast.error(`Answer every question first (${left} left).`); return }
    setBusy(true)
    try { await onSubmit(qs.map((_, i) => ({ questionIndex: i, selectedAnswer: picked[i] }))) } catch (err) { toast.error(err.message || 'Your answers could not be sent.'); setBusy(false) }
  }
  return (
    <form className="trn-quiz" onSubmit={submit}>
      <button type="button" className="trn-back" onClick={onBack}><FiArrowLeft aria-hidden="true" /> Back to the lesson</button>
      <h2 className="trn-lesson__title">{lesson.title}: questions</h2>
      <p className="cgd-section-sub">Choose one answer for each question. You need {lesson.assessment?.passingScore ?? 80}% to pass.</p>
      {qs.map((q, i) => (
        <fieldset key={i} className="trn-q">
          <legend><span className="trn-q__n">{i + 1}</span>{q.question}</legend>
          {q.options.map((o, j) => (
            <label key={j} className={`trn-opt${picked[i] === j ? ' is-on' : ''}`}>
              <input type="radio" name={`q${i}`} checked={picked[i] === j} onChange={() => setPicked(p => ({ ...p, [i]: j }))} />
              <span>{o}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="trn-actions">
        <button type="submit" className="btn btn-green" disabled={busy}>{busy ? 'Checking…' : 'Submit answers'}</button>
        <span className="trn-hint">{left ? `${left} question${left === 1 ? '' : 's'} left` : 'All questions answered'}</span>
      </div>
    </form>
  )
}

function Result({ lesson, result, onRetry, onBack, onCertificates }) {
  const qs = lesson.assessment?.questions || []
  return (
    <div className="trn-result">
      <div className={`trn-score ${result.passed ? 'is-pass' : 'is-fail'}`} role="status">
        {result.passed ? <FiCheckCircle aria-hidden="true" /> : <FiXCircle aria-hidden="true" />}
        <div>
          <strong>{result.passed ? 'You passed' : 'Not passed yet'}: {result.score}%</strong>
          <span>{result.passed ? 'Your certificate is in My certificates.' : `You need ${result.passingScore}%. Read the lesson again and have another try.`} Attempt {result.attemptNumber}.</span>
        </div>
      </div>
      <ol className="trn-review">
        {(result.results || []).map(r => {
          const q = qs[r.questionIndex]; if (!q) return null
          return (
            <li key={r.questionIndex} className={r.isCorrect ? 'is-right' : 'is-wrong'}>
              <strong>{q.question}</strong>
              <span>Your answer: {q.options[r.selectedAnswer] ?? '—'} {r.isCorrect ? <FiCheckCircle aria-label="correct" /> : <FiXCircle aria-label="wrong" />}</span>
              {!r.isCorrect && <span>Correct answer: {q.options[r.correctAnswer]}</span>}
              {r.explanation && <span className="trn-hint">{r.explanation}</span>}
            </li>
          )
        })}
      </ol>
      <div className="trn-actions">
        {result.passed ? <button type="button" className="btn btn-green" onClick={onCertificates}><FiAward aria-hidden="true" /> My certificates</button>
          : <button type="button" className="btn btn-green" onClick={onRetry}><FiRotateCcw aria-hidden="true" /> Try again</button>}
        <button type="button" className="btn btn-blue-outline" onClick={onBack}>Back to lessons</button>
      </div>
    </div>
  )
}

function Certificate({ c }) {
  const copy = () => Promise.resolve(navigator.clipboard?.writeText(c.certificateNumber)).then(() => toast.success('Certificate number copied.')).catch(() => toast.error(`Could not copy. The number is ${c.certificateNumber}.`))
  return (
    <div className="trn-cert">
      <div className="trn-cert__head"><FiAward aria-hidden="true" /><span>{CATEGORY_LABELS[c.category] || c.category}</span></div>
      <h3>{c.title}</h3>
      <dl>
        <dt>Certificate number</dt><dd className="trn-mono">{c.certificateNumber}</dd>
        <dt>Score</dt><dd>{c.score}%</dd>
        <dt>Issued</dt><dd>{fmtDate(c.issuedAt)}</dd>
      </dl>
      <button type="button" className="btn btn-blue-outline btn-sm" onClick={copy}><FiCopy aria-hidden="true" /> Copy number</button>
    </div>
  )
}
