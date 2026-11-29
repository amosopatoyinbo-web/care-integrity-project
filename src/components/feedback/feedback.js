/* App-wide toasts and dialogs, replacing the browser's alert / confirm / prompt.
   Callable from anywhere (components or plain helpers); <FeedbackRoot /> renders them.

     toast.success('Saved')            toast.error('Could not save')
     if (!(await confirmDialog({ title, message, confirmText, danger }))) return
     const text = await promptDialog({ title, message, label, required })  // null when cancelled
*/
let state = { toasts: [], dialog: null }
const listeners = new Set()
let nextId = 1
const emit = () => listeners.forEach(fn => fn(state))
export function subscribe(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn) }

export function dismissToast(id) {
  state = { ...state, toasts: state.toasts.filter(t => t.id !== id) }
  emit()
}
function show(type, message, { duration } = {}) {
  const id = nextId++
  const ms = duration ?? (type === 'error' ? 7000 : 4500)
  state = { ...state, toasts: [...state.toasts.slice(-3), { id, type, message: String(message || '') }] }
  emit()
  if (ms > 0) setTimeout(() => dismissToast(id), ms)
  return id
}
export const toast = {
  success: (m, o) => show('success', m, o),
  error:   (m, o) => show('error', m, o),
  info:    (m, o) => show('info', m, o),
}

// One dialog at a time; a new one cancels any still open.
function openDialog(opts) {
  return new Promise(resolve => {
    if (state.dialog) state.dialog.resolve(state.dialog.kind === 'prompt' ? null : false)
    const dialog = { ...opts, id: nextId++, resolve: value => {
      if (state.dialog?.id === dialog.id) { state = { ...state, dialog: null }; emit() }
      resolve(value)
    } }
    state = { ...state, dialog }
    emit()
  })
}
const norm = o => (typeof o === 'string' ? { message: o } : o || {})
/* Resolves true (confirmed) or false (cancelled). */
export function confirmDialog(opts) {
  return openDialog({ kind: 'confirm', title: 'Please confirm', confirmText: 'Confirm', cancelText: 'Cancel', ...norm(opts) })
}
/* Resolves the trimmed text, or null when cancelled. */
export function promptDialog(opts) {
  return openDialog({ kind: 'prompt', title: 'Add a note', confirmText: 'Submit', cancelText: 'Cancel', defaultValue: '', ...norm(opts) })
}
