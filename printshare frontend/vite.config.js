import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
// https://vite.dev/config/
export default defineConfig({
  server: { port: 3000, strictPort: true },
  plugins: [react(),
    tailwindcss()
  ],
})

