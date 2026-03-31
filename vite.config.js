import { defineConfig, searchForWorkspaceRoot } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { fileURLToPath, URL } from 'node:url'
import crypto from 'node:crypto'
import process from 'node:process'

// === CONFIGURACIÓN DE TU CARPETA DE VIDEOS ===
// Cambia esto por la ruta absoluta de tu máquina donde tienes los videos.
const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'

/**
 * Vite Plugin personalizado: Crea un "backend" miniatura dentro del mismo
 * servidor de desarrollo de Vite (sin configurar Express ni Node por aparte).
 * Expone un endpoint GET http://localhost:5173/api/videos
 * que devuelve un JSON con todos los videos (.mp4, .mkv, etc) encontrados recursivamente.
 */
function localDirectoryScannerPlugin() {
  return {
    name: 'local-directory-scanner',
    configureServer(server) {
      server.middlewares.use('/api/videos', (req, res) => {
        const videoList = []

        // Función recursiva para escanear directorios
        function scanDir(currentPath) {
          if (!fs.existsSync(currentPath)) return

          const files = fs.readdirSync(currentPath)
          for (const file of files) {
            const absolutePath = path.join(currentPath, file)
            const stat = fs.statSync(absolutePath)

            if (stat.isDirectory()) {
              scanDir(absolutePath) // Busca en subcarpetas
            } else if (file.match(/\.(mp4|webm|mkv|avi|mov)$/i)) {
              // Convertimos la ruta absoluta en una ruta relativa a LOCAL_VIDEOS_PATH
              // para que el frontend pueda construir su url con `dataService.getLocalVideoUrl()`
              const relativePath = path
                .relative(LOCAL_VIDEOS_PATH, absolutePath)
                .replace(/\\/g, '/')
              const thumbnailHash = crypto.createHash('md5').update(relativePath).digest('hex')

              videoList.push({
                name: file,
                relativePath: relativePath,
                thumbnailHash: thumbnailHash,
              })
            }
          }
        }

        try {
          scanDir(LOCAL_VIDEOS_PATH)
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(videoList))
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: e.message }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    localDirectoryScannerPlugin(), // Inyectamos nuestro mini-backend en Vite
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), LOCAL_VIDEOS_PATH],
    },
  },
  build: {
    target: 'esnext',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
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

    //Deprecated in Vite 8
    // rollupOptions: {
    //   output: {
    //     manualChunks: {
    //       'vendor-react': ['react', 'react-dom', 'react-router'],
    //     }
    //   }
    // }
  },
})
