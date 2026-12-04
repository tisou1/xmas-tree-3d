import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cloudflare({ viteEnvironment: { name: 'worker' } })],
  server: {
    // 浏览器 Console / WebGL 报错直接转发到终端，三维项目排障必备
    forwardConsole: true,
  },
})
