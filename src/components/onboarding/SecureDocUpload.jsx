import { useState } from 'react'
import { FiUploadCloud, FiFileText, FiTrash2, FiRefreshCw } from 'react-icons/fi'
import { uploadApi } from '../../lib/api'
import './SecureDocUpload.css'

export const DOC_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
const MAX_MB = 10
const EXT_OK = /\.(pdf|jpe?g|png)$/i

/* Uploads a sensitive document the moment it is chosen (private storage) and reports progress.
   value: { key, token, filename, previewUrl } | null. onChange(value | null).
   onBusyChange(bool) lets the parent disable "Continue" while an upload is running. */
export default function SecureDocUpload({ value, onChange, onBusyChange, label = 'Upload document', hint, existingName, onViewExisting }) {
  const [progress, setProgress] = useState(null) // null = idle, 0–100 = uploading
  const [error, setError] = useState('')
  const busy = progress !== null

  const setBusy = b => onBusyChange?.(b)

  async function handleFile(e) {
    const input = e.target
    const file = input.files?.[0]
    input.value = '' // allow choosing the same file again
    if (!file) return
    // Quick client checks for a friendly message; the server re-checks the real file contents.
    if (!EXT_OK.test(file.name)) { setError('Unsupported file. Upload a PDF, JPG or PNG.'); return }
    if (file.size > MAX_MB * 1024 * 1024) { setError(`File is too large. Maximum size is ${MAX_MB}MB.`); return }
    setError('')
    setProgress(0)
    setBusy(true)
    try {
      const res = await uploadApi.secureDocument(file, setProgress)
      onChange({ key: res.key, token: res.token, filename: res.filename || file.name, previewUrl: res.previewUrl })
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.')
    } finally {
      setProgress(null)
      setBusy(false)
    }
  }

  const fileInput = <input type="file" accept={DOC_ACCEPT} onChange={handleFile} disabled={busy} hidden />

  return (
    <div className="sdu">
      {busy ? (
        <div className="sdu-progress" role="status" aria-live="polite">
          <span className="sdu-progress__label">Uploading… {progress}%</span>
          <span className="sdu-progress__bar"><span style={{ width: `${progress}%` }} /></span>
        </div>
      ) : value ? (
        <div className="sdu-file">
          <FiFileText className="sdu-file__icon" aria-hidden="true" />
          {value.previewUrl
            ? <a className="sdu-file__name" href={value.previewUrl} target="_blank" rel="noopener noreferrer">{value.filename}</a>
            : <span className="sdu-file__name">{value.filename}</span>}
          <span className="sdu-file__ok">✓ Saved</span>
          <label className="sdu-icon-btn" title="Replace file" aria-label="Replace file"><FiRefreshCw />{fileInput}</label>
          <button type="button" className="sdu-icon-btn sdu-icon-btn--danger" onClick={() => onChange(null)} aria-label="Remove file"><FiTrash2 /></button>
        </div>
      ) : existingName ? (
        <div className="sdu-file">
          <FiFileText className="sdu-file__icon" aria-hidden="true" />
          {onViewExisting
            ? <button type="button" className="sdu-file__name sdu-link" onClick={onViewExisting}>{existingName}</button>
            : <span className="sdu-file__name">{existingName}</span>}
          <label className="sdu-icon-btn" title="Replace file" aria-label="Replace file"><FiRefreshCw />{fileInput}</label>
          <button type="button" className="sdu-icon-btn sdu-icon-btn--danger" onClick={() => onChange('')} aria-label="Remove file"><FiTrash2 /></button>
        </div>
      ) : (
        <label className="sdu-drop">
          <FiUploadCloud className="sdu-drop__icon" aria-hidden="true" />
          <span className="sdu-drop__text">{label}</span>
          <span className="sdu-drop__hint">{hint || `PDF, JPG or PNG, up to ${MAX_MB}MB. Saved as soon as you choose it.`}</span>
          {fileInput}
        </label>
      )}
      {error && <p className="sdu-error" role="alert">{error}</p>}
    </div>
  )
}
