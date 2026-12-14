import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Coffee, UserRound, Lock, Eye, EyeOff, ChevronRight } from 'lucide-react';
import { useLoginForm } from './useLoginForm';

const FormLogin = () => {
    const { username, setUsername, password, setPassword, error, handleSubmit } = useLoginForm();
    const [showPassword, setShowPassword] = useState(false);
    return <main className="apple-ui apple-login-page"><section className="apple-card apple-login-card">
        <div className="apple-login-mark"><Coffee size={32} /></div>
        <h1>Iniciar sesión</h1><p className="apple-muted">Bienvenido a El Café de la Comadre.</p>
        {error && <p className="apple-alert danger" role="alert">{error}</p>}
        <form onSubmit={handleSubmit} className="apple-stack">
            <div className="apple-field"><label htmlFor="login-username">Usuario</label><div className="apple-login-input"><UserRound size={19} aria-hidden="true" /><input id="login-username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="Ingresa tu usuario" required /></div></div>
            <div className="apple-field"><label htmlFor="login-password">Contraseña</label><div className="apple-login-input"><Lock size={19} aria-hidden="true" /><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Ingresa tu contraseña" required /><button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} aria-controls="login-password" onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div>
            <button className="apple-button" type="submit">Iniciar sesión</button>
        </form>
        <Link className="apple-public-link" to="/menu">Ver Menú Público <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" /></Link>
    </section></main>;
};
export default FormLogin;
