import { Component } from 'react'

/* Catches a crash anywhere inside the registration pages so a new user sees a message and a way
   forward instead of a blank screen. Styles are inline so no global CSS is touched. */
export default class OnboardingErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('[Onboarding] Page crashed:', error, info?.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" style={{ maxWidth: 480, margin: '80px auto', padding: 32, background: '#fff', borderRadius: 16, textAlign: 'center', fontFamily: 'inherit', boxShadow: '0 8px 30px rgba(0,0,0,0.15)' }}>
        <h2 style={{ margin: '0 0 12px', color: '#0d3b66' }}>Something went wrong</h2>
        <p style={{ margin: '0 0 20px', color: '#444' }}>
          We could not load this page. Please reload and try again. If it keeps happening, contact support.
        </p>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: '10px 24px', border: 0, borderRadius: 999, background: '#2db08f', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
          Reload page
        </button>
      </div>
    )
  }
}
