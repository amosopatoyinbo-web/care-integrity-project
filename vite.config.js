import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    __WEB_COMMIT__: JSON.stringify((process.env.RAILWAY_GIT_COMMIT_SHA || '').slice(0, 7)),
    __WEB_BUILT_AT__: JSON.stringify(new Date().toISOString())
  }
})
