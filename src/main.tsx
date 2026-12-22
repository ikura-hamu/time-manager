/// <reference types="vite/client" />
import './style.css'
import { createRoot } from 'react-dom/client'
import { App } from './client/App'

createRoot(document.getElementById('root')!).render(<App />)
