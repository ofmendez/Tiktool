import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { spawn } from 'child_process'

// === CONFIGURACIÓN ===
// Debe coincidir con `LOCAL_VIDEOS_PATH` de tu vite.config.js
const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'
const THUMBNAILS_DIR = path.join(LOCAL_VIDEOS_PATH, '.thumbnails')

if (!fs.existsSync(THUMBNAILS_DIR)) {
  fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })
}

function scanDir(currentPath, videoList = []) {
  if (!fs.existsSync(currentPath)) return videoList

  const files = fs.readdirSync(currentPath)
  for (const file of files) {
    const absolutePath = path.join(currentPath, file)
    const stat = fs.statSync(absolutePath)

    // Ignorar la propia carpeta de almacenamiento de miniaturas
    if (stat.isDirectory() && file !== '.thumbnails') {
      scanDir(absolutePath, videoList)
    } else if (file.match(/\.(mp4|webm|mkv|avi|mov)$/i)) {
      const relativePath = path.relative(LOCAL_VIDEOS_PATH, absolutePath).replace(/\\/g, '/')
      const hash = crypto.createHash('md5').update(relativePath).digest('hex')
      videoList.push({ absolutePath, hash })
    }
  }
  return videoList
}

const videos = scanDir(LOCAL_VIDEOS_PATH)
console.log(`\n🔍 Escaneados ${videos.length} videos. Generando previsualizaciones WEBP...`)

async function processVideo(video) {
  const thumbPath = path.join(THUMBNAILS_DIR, `${video.hash}.webp`)

  if (fs.existsSync(thumbPath)) {
    // console.log(`⏩ [Skipped] La miniatura ya existía para: ${path.basename(video.absolutePath)}`)
    return
  }

  return new Promise((resolve) => {
    // Configura FFmpeg para tomar un PNG en el min 00:00:01 y convertirlo a WebP ligero
    const ffmpeg = spawn('ffmpeg', [
      '-i',
      video.absolutePath,
      '-ss',
      '00:00:01',
      '-vframes',
      '1',
      '-vf',
      'scale=854:-1', // Resolución 480p de ancho
      '-c:v',
      'libwebp',
      '-quality',
      '80',
      '-y',
      thumbPath,
    ])

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ [OK] Generado thumbnail para: ${path.basename(video.absolutePath)}`)
      } else {
        console.error(
          `❌ [ERROR] Falló FFmpeg procesando: ${path.basename(video.absolutePath)}. Revise que FFmpeg esté instalado en Linux.`,
        )
      }
      resolve()
    })
  })
}

async function run() {
  for (const v of videos) {
    await processVideo(v)
  }
  console.log(
    '\n✨ ¡Finalizado con éxito! La aplicación Vite ahora consumirá estas miniaturas instantáneamente.',
  )
}

run()
