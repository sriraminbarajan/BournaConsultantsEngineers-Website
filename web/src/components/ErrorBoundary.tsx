import { Component, type ReactNode } from 'react'

/** Catches an error in its children (including a failed code download) and shows `fallback` instead. */
export class ErrorBoundary extends Component<
  { children: ReactNode; onError?: () => void; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError?.()
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
