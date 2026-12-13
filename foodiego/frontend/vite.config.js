import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  preview: {
    allowedHosts: [
      'courageous-clarity-production-995ebcaf.up.railway.app'
    ]
  }
})
  