import { Component, type ReactNode } from 'react'

/**
 * If a screen ever breaks, show a plain message instead of a blank page, and let the officer clear a saved draft
 * that may be the cause (their settings and the register are left alone).
 */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  private reset = () => {
    try { localStorage.removeItem('ta.draft') } catch { /* storage blocked: nothing to clear */ }
    if (this.props.onReset) this.props.onReset()
    else window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app">
        <div role="alert" className="error-box">
          <p><strong>Something went wrong.</strong> The details you were typing may be the cause.</p>
          <p>Your settings and the register are safe. You can clear the saved draft and start again.</p>
          <button type="button" className="primary" onClick={this.reset}>Clear the saved draft and start again</button>
        </div>
      </div>
    )
  }
}
