import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Lets you open the dev server from your phone through `tailscale serve` (*.ts.net).
  server: { allowedHosts: ['.ts.net'] },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
})
