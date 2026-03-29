import { Component } from 'react'
import { ErrorView } from './States'

/**
 * ErrorBoundary (Chaos Engineering)
 *
 * Implementa el patrón "Circuit Breaker" a nivel de UI.
 * Si un componente falla catastróficamente, este escudo evita que la app
 * entera se apague, permitiendo al usuario seguir navegando.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    // Aquí se enviaría el error a un servicio de telemetría (Sentry, etc)
    console.error('[ChaosEngineering] Error capturado en el borde:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-12">
          <ErrorView
            message="Ops! Algo salió mal en esta sección de la biblioteca."
            retry={() => this.setState({ hasError: false })}
          />
        </div>
      )
    }

    return this.props.children
  }
}
