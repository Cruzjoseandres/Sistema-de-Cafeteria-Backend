import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css'
import './styles/apple-cafe.css'
import { Toaster } from 'sonner'
import { registerSW } from 'virtual:pwa-register'

registerSW({
  onNeedRefresh() {
    console.log('Update available, needs refresh');
  },
  onOfflineReady() {
    console.log('App ready to work offline');
  },
})

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <Toaster position="top-center" richColors closeButton offset={80} />
    </ErrorBoundary>
  </StrictMode>
);
