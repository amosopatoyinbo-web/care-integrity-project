import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FiX, FiCheckCircle, FiAlertCircle, FiInfo } from 'react-icons/fi'
import { subscribe, dismissToast } from './feedback'
import './Feedback.css'

const ICONS = { success: FiCheckCircle, error: FiAlertCircle, info: FiInfo }

function Dialog({ dialog }) {
  const { kind, title, message, label, placeholder, required, maxLength = 1000, confirmText, cancelText, danger } = dialog
  const [value, setValue] = useState(dialog.defaultValue || '')
  const [error, setError] = useState('')
  const boxRef = useRef(null)
  const returnFocus = useRef(document.activeElement)
  const cancel = () => dialog.resolve(kind === 'prompt' ? null : false)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    boxRef.current?.querySelector(kind === 'prompt' ? 'textarea' : '.fb-dialog__confirm')?.focus()
    const ret = returnFocus.current
    return () => { document.body.style.overflow = prev; ret?.focus?.() }
  }, [kind])
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') { e.stopPropagation(); cancel() }
      if (e.key === 'Tab' && boxRef.current) { // keep focus inside the dialog
        const f = [...boxRef.current.querySelectorAll('button, textarea')].filter(el => !el.disabled)
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const submit = e => {
    e.preventDefault()
    if (kind !== 'prompt') return dialog.resolve(true)
    const v = value.trim()
    if (required && !v) { setError('Please fill this in.'); return }
    dialog.resolve(v)
  }

  return (
    <div className="fb-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-dialog-title" aria-describedby={message ? 'fb-dialog-msg' : undefined}>
      <div className="fb-dialog__backdrop" onClick={cancel} />
      <form className="fb-dialog__box" ref={boxRef} onSubmit={submit} noValidate>
        <button type="button" className="fb-dialog__x" aria-label="Close" onClick={cancel}><FiX /></button>
        <h2 id="fb-dialog-title" className="fb-dialog__title">{title}</h2>
        {message && <p id="fb-dialog-msg" className="fb-dialog__msg">{message}</p>}
        {kind === 'prompt' && (
          <label className="fb-dialog__field">
            {label && <span className="fb-dialog__label">{label}{required && <span className="fb-req" aria-hidden="true"> *</span>}</span>}
            <textarea className="fb-dialog__input" value={value} placeholder={placeholder} maxLength={maxLength} rows={3}
              aria-invalid={!!error} onChange={e => { setValue(e.target.value); setError('') }} />
            {error && <span className="fb-dialog__error" role="alert">{error}</span>}
          </label>
        )}
        <div className="fb-dialog__actions">
          <button type="button" className="btn btn-outline" onClick={cancel}>{cancelText}</button>
          <button type="submit" className={`btn fb-dialog__confirm ${danger ? 'fb-btn-danger' : 'btn-green'}`}>{confirmText}</button>
        </div>
      </form>
    </div>
  )
}

/* Mount once (main.jsx). Renders toasts and the active dialog in a portal. */
export default function FeedbackRoot() {
  const [s, setS] = useState({ toasts: [], dialog: null })
  useEffect(() => subscribe(setS), [])
  return createPortal(
    <>
      <div className="fb-toasts" aria-live="polite" aria-relevant="additions">
        {s.toasts.map(t => {
          const Icon = ICONS[t.type] || FiInfo
          return (
            <div key={t.id} className={`fb-toast fb-toast--${t.type}`} role={t.type === 'error' ? 'alert' : 'status'}>
              <Icon className="fb-toast__icon" aria-hidden="true" />
              <span className="fb-toast__msg">{t.message}</span>
              <button type="button" className="fb-toast__x" aria-label="Dismiss" onClick={() => dismissToast(t.id)}><FiX /></button>
            </div>
          )
        })}
      </div>
      {s.dialog && <Dialog key={s.dialog.id} dialog={s.dialog} />}
    </>,
    document.body,
  )
}
