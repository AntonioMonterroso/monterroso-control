import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/',
  plugins: [react()],
  // La lógica de mensualidades y el envío de notificaciones se comparten con la función de Supabase.
  server: { fs: { allow: ['.', '../supabase/functions/_shared'] } },
  test: { environment: 'node' },
})
