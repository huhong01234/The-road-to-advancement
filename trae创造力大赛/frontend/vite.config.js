import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 开发代理 /api → 本地 Node 服务（Express 3000）
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist'
  }
});
