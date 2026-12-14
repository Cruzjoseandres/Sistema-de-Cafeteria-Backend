import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export default function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();
    return <button type="button" className="apple-install-pill apple-theme-toggle" onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro'} aria-pressed={theme === 'dark'}>
        {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>;
}
