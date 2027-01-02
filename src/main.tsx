import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/index.css'

// ล้าง Service Worker และ Workbox cache เก่าเพื่อไม่ให้หน้าเว็บค้างเวอร์ชันเดิมหลัง Deploy
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then(async (regs) => {
      const hadController = Boolean(navigator.serviceWorker.controller)
      const removed = await Promise.all(regs.map((r) => r.unregister()))
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(
          keys
            .filter((k) => k.includes('workbox') || k.includes('precache'))
            .map((k) => caches.delete(k)),
        )
      }
      if (hadController && removed.some(Boolean) && !sessionStorage.getItem('sf_sw_purged')) {
        sessionStorage.setItem('sf_sw_purged', '1')
        window.location.reload()
      }
    })
    .catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
