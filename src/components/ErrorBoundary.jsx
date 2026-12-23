import { Component } from 'react'

/** Shows a way out instead of a blank page if a screen crashes. */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError () {
    return { failed: true }
  }

  render () {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="dh-page py-16 text-center">
        <h1 className="dh-h1">Something went wrong</h1>
        <p className="mt-3 text-muted">This page couldn't be shown. Reload it to try again.</p>
        <button type="button" onClick={() => window.location.reload()} className="dh-btn-primary mt-6">Reload</button>
      </div>
    )
  }
}
