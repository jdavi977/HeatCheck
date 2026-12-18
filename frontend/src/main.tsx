import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router';
// Global styles load before App so page styles (imported by each page) come after them.
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import App from './App.tsx'
import { AuthProvider } from './auth/authprovider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
