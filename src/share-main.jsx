import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { PublicWatchPage } from '@/pages/PublicWatchPage'
import '@/index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <PublicWatchPage />
    </BrowserRouter>
  </StrictMode>,
)
