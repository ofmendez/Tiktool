import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import process from 'node:process'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.API_TARGET || 'http://127.0.0.1:3001'
  const mainHtml = fileURLToPath(new URL('./index.html', import.meta.url))
  const shareHtml = fileURLToPath(new URL('./share.html', import.meta.url))

  return {
    plugins: [tailwindcss(), react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      allowedHosts: ['vid.ofabian.dev'],
      proxy: {
        '^/api(?:/|$)': {
          target: apiTarget,
          changeOrigin: false,
        },
        '^/s(?:/|$)': {
          target: apiTarget,
          changeOrigin: false,
        },
      },
    },
    build: {
      target: 'esnext',
      manifest: true,
      rolldownOptions: {
        input: {
          main: mainHtml,
          share: shareHtml,
        },
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-hls',
                test: /node_modules\/hls\.js/,
                priority: 20,
              },
              {
                name: 'vendor-react',
                test: /react/,
                priority: 10,
              },
              {
                name: 'vendor',
                test: /node_modules/,
                priority: 1,
              },
            ],
          },
        },
      },
    },
  }
})
