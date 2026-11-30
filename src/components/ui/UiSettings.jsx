import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiEyeOff } from 'react-icons/fi'
import { uiSettingsApi } from '../../lib/api'
import { UI_BY_KEY } from '../../constants/uiComponents'
import './UiSettings.css'

/* Applies Admin → UI Settings on the website. Loads the list of hidden component keys, hides them with one
   style rule (never inside the admin area), and gates hidden pages. Fails open: if the settings cannot be
   loaded, everything is shown. */
const Ctx = createContext({ hidden: [], isOn: () => true })
export const useUi = () => useContext(Ctx)
const CACHE = 'cip_ui_hidden'

export function UiSettingsProvider({ children }) {
  const [hidden, setHidden] = useState(() => { try { return JSON.parse(localStorage.getItem(CACHE)) || [] } catch { return [] } })
  useEffect(() => {
    let live = true
    const load = () => uiSettingsApi.public().then(r => { if (!live) return; setHidden(r.hidden || []); localStorage.setItem(CACHE, JSON.stringify(r.hidden || [])) }).catch(() => {})
    load()
    const t = setInterval(load, 5 * 60 * 1000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => { live = false; clearInterval(t); window.removeEventListener('focus', onFocus) }
  }, [])
  useEffect(() => {
    const selectors = hidden.map(k => UI_BY_KEY[k]?.selector).filter(Boolean)
    let el = document.getElementById('cip-ui-hidden')
    if (!el) { el = document.createElement('style'); el.id = 'cip-ui-hidden'; document.head.appendChild(el) }
    el.textContent = selectors.length ? `${selectors.map(s => `body:not(.cip-admin) ${s}`).join(',\n')} { display: none !important; }` : ''
  }, [hidden])
  const value = useMemo(() => ({ hidden, isOn: key => !hidden.includes(key), refresh: h => setHidden(h) }), [hidden])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/* Route gate for pages that can be switched off. */
export function UiPage({ k, children }) {
  const { isOn } = useUi()
  if (isOn(k)) return children
  const item = UI_BY_KEY[k]
  return (
    <main className="ui-off">
      <div className="ui-off__card">
        <FiEyeOff aria-hidden="true" className="ui-off__icon" />
        <h1>{item?.message ? 'Registrations paused' : 'This page is not available'}</h1>
        <p>{item?.message || 'This page is not available right now. Please check back later.'}</p>
        <Link to="/" className="btn btn-blue">Go to the home page</Link>
      </div>
    </main>
  )
}
