import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useRegisterForm } from './useRegisterForm';
export default function FormRegister() {
    const { email, setEmail, fullName, setFullName, password, setPassword, error, success, handleSubmit } = useRegisterForm();
    return <main className="apple-ui apple-login-page"><section className="apple-card apple-login-card"><h1>Registro</h1>{error && <p role="alert" className="apple-alert danger">{error}</p>}{success && <p role="status" className="apple-alert success">{success}</p>}
        <form className="apple-stack" onSubmit={handleSubmit}><label>Nombre Completo<input value={fullName} onChange={e => setFullName(e.target.value)} required autoComplete="name" /></label><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" /></label><button className="apple-button">Registrarse</button></form><Link className="apple-public-link" to="/login">Inicia sesión aquí <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" /></Link>
    </section></main>;
}
