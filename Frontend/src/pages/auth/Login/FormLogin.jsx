import { Link } from 'react-router-dom';
import { Coffee } from 'lucide-react';
import { useLoginForm } from './useLoginForm';

const FormLogin = () => {
    const { username, setUsername, password, setPassword, error, handleSubmit } = useLoginForm();
    return <main className="apple-ui apple-login-page"><section className="apple-card apple-login-card">
        <div className="apple-login-mark"><Coffee size={32} /></div>
        <h1>Bienvenido de nuevo</h1><p className="apple-muted">El Café de la Comadre</p>
        {error && <p className="apple-alert danger" role="alert">{error}</p>}
        <form onSubmit={handleSubmit} className="apple-stack">
            <label>Usuario<input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="Ingresa tu usuario" required /></label>
            <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Ingresa tu contraseña" required /></label>
            <button className="apple-button" type="submit">Iniciar sesión</button>
        </form>
        <Link className="apple-public-link" to="/menu">Ver Menú Público →</Link>
    </section></main>;
};
export default FormLogin;
