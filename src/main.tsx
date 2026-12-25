/// <reference types="vite/client" />
import { OAuthPage } from './client/auth/OAuthPage'
import './style.css'
import { createRoot } from 'react-dom/client'
import { App } from './client/App'

createRoot(document.getElementById('root')!).render(
  ['/mcp-login', '/mcp-consent'].includes(location.pathname) ? (
    <OAuthPage login={location.pathname === '/mcp-login'} />
  ) : (
    <App />
  ),
)
