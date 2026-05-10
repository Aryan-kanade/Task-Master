import { Component } from 'react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught:', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div style={{
        position: 'fixed', inset: 0, display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: '#faf8f4', flexDirection: 'column', gap: 16, padding: 32,
      }}>
        <div style={{ fontSize: 48 }}>⚠️</div>
        <h2 style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic',
          fontSize: 22, color: '#2c2416', margin: 0 }}>
          Something went wrong
        </h2>
        <p style={{ fontSize: 13, color: '#8b7355', maxWidth: 400,
          textAlign: 'center', lineHeight: 1.6, margin: 0 }}>
          {this.state.error?.message || 'An unexpected error occurred.'}
        </p>
        <button
          onClick={() => this.setState({ hasError: false, error: null })}
          style={{ padding: '10px 24px', borderRadius: 100, fontSize: 13,
            fontWeight: 700, background: '#8b6f47', color: '#fff',
            border: 'none', cursor: 'pointer' }}>
          Try Again
        </button>
        <button
          onClick={() => window.location.reload()}
          style={{ padding: '8px 20px', borderRadius: 100, fontSize: 12,
            fontWeight: 600, background: 'transparent', color: '#8b7355',
            border: '1px solid #d4c4a8', cursor: 'pointer' }}>
          Reload App
        </button>
      </div>
    )
  }
}
