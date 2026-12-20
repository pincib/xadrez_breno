import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// A API da NVIDIA não libera CORS para o navegador, então passamos por um proxy local.
// shortcut: o proxy só existe no `vite dev`/`vite preview`; no deploy, criar uma função serverless em /api/nvidia.
const nvidiaProxy = {
  '/api/nvidia': {
    target: 'https://integrate.api.nvidia.com',
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api\/nvidia/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: nvidiaProxy },
  preview: { proxy: nvidiaProxy },
})
