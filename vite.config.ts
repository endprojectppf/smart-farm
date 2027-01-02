import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// การตั้งค่า Vite พร้อม Tailwind CSS และ PWA
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      selfDestroying: true,
      registerType: 'autoUpdate',
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
      },
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'ผู้ช่วยประจำสวน (Smart Farm Assistant)',
        short_name: 'ผู้ช่วยสวน',
        description: 'เว็บแอปผู้ช่วยประจำสวนสำหรับเกษตรกรและผู้สนใจทำสวน',
        theme_color: '#15803d',
        background_color: '#fafaf7',
        display: 'standalone',
        lang: 'th',
        start_url: '/',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
})
