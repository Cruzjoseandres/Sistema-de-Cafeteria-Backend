import { Component } from 'react';

export default class ErrorBoundary extends Component {
    state = { hasError: false };

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error('Error al mostrar la aplicación:', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <main className="apple-ui apple-page apple-empty">
                    <h1>No se pudo cargar la aplicación</h1>
                    <button className="apple-button" onClick={() => window.location.reload()}>
                        Recargar página
                    </button>
                </main>
            );
        }

        return this.props.children;
    }
}
