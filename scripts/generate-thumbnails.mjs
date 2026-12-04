import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { spawn, spawnSync } from 'child_process'

const process = { env: {} }

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return

  const content = fs.readFileSync(filePath, 'utf-8')

  for (const line of content.split('\n')) {
    const trimmed = line.trim()

    if (!trimmed || trimmed.startsWith('#')) continue

    const eqIndex = trimmed.indexOf('=')
    if (eqIndex === -1) continue

    const key = trimmed.slice(0, eqIndex).trim()
    const value = trimmed.slice(eqIndex + 1).trim()

    process.env[key] = value
  }
}

loadEnv(new URL('../.env', import.meta.url))

// ============================================================
// CONFIGURACIÓN
// ============================================================

// Debe coincidir con LOCAL_VIDEOS_PATH de tu vite.config.js
const LOCAL_VIDEOS_PATH = process.env.LOCAL_VIDEO_ROOT

// FFmpeg executable.
// Puedes cambiarlo al migrar, por ejemplo:
// THUMBNAIL_FFMPEG=/opt/ffmpeg-webp/bin/ffmpeg
const FFMPEG_BIN = process.env.THUMBNAIL_FFMPEG || process.env.FFMPEG_PATH || 'ffmpeg'

// Formato de salida:
//   webp  -> requiere FFmpeg compilado con libwebp
//   jpg   -> funciona con tu FFmpeg actual
//
// Recomendado actualmente en Rocky 9:
// THUMBNAIL_FORMAT=jpg
//
// En una máquina con WebP:
// THUMBNAIL_FORMAT=webp
const THUMBNAIL_FORMAT = (process.env.THUMBNAIL_FORMAT || 'jpg').toLowerCase()

// Encoder de FFmpeg.
// Para WebP: libwebp
// Para JPEG: mjpeg
const THUMBNAIL_ENCODER =
  process.env.THUMBNAIL_ENCODER || (THUMBNAIL_FORMAT === 'webp' ? 'libwebp' : 'mjpeg')

// Ancho máximo de la miniatura.
// 640px es suficiente para thumbnails web y reduce bastante el peso.
const THUMBNAIL_WIDTH = Number(process.env.THUMBNAIL_WIDTH || 640)

// Calidad:
// WebP: 0-100
// JPEG: 2-31 en FFmpeg (menor = mejor calidad)
// Los valores siguientes están pensados para thumbnails web.
const WEBP_QUALITY = Number(process.env.THUMBNAIL_WEBP_QUALITY || 72)

const JPEG_QUALITY = Number(process.env.THUMBNAIL_JPEG_QUALITY || 5)

// Limitar los procesos simultáneos evita saturar la máquina.
// Puede ajustarse en .env con THUMBNAIL_CONCURRENCY.
const DEFAULT_THUMBNAIL_CONCURRENCY = Math.max(1, Math.min(4, os.availableParallelism()))
const THUMBNAIL_CONCURRENCY = Number(
  process.env.THUMBNAIL_CONCURRENCY || DEFAULT_THUMBNAIL_CONCURRENCY,
)

const THUMBNAILS_DIR = path.join(LOCAL_VIDEOS_PATH, '.thumbnails')

const VIDEO_EXTENSIONS = /\.(mp4|webm|mkv|avi|mov|m4v)$/i

const THUMBNAIL_EXTENSION = THUMBNAIL_FORMAT === 'webp' ? 'webp' : 'jpg'

// ============================================================
// VALIDACIÓN
// ============================================================

if (!LOCAL_VIDEOS_PATH) {
  console.error('❌ LOCAL_VIDEO_ROOT no está definido.')
  process.exit(1)
}

if (!fs.existsSync(LOCAL_VIDEOS_PATH)) {
  console.error(`❌ La ruta de videos no existe: ${LOCAL_VIDEOS_PATH}`)
  process.exit(1)
}

if (!['webp', 'jpg', 'jpeg'].includes(THUMBNAIL_FORMAT)) {
  console.error(`❌ Formato de miniatura no soportado: ${THUMBNAIL_FORMAT}`)
  console.error('   Valores permitidos: webp, jpg')
  process.exit(1)
}

if (!Number.isFinite(THUMBNAIL_WIDTH) || THUMBNAIL_WIDTH <= 0) {
  console.error('❌ THUMBNAIL_WIDTH debe ser un número positivo.')
  process.exit(1)
}

if (!Number.isSafeInteger(THUMBNAIL_CONCURRENCY) || THUMBNAIL_CONCURRENCY <= 0) {
  console.error('❌ THUMBNAIL_CONCURRENCY debe ser un entero positivo.')
  process.exit(1)
}

fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })

// ============================================================
// FFmpeg
// ============================================================

function checkFfmpeg() {
  const result = spawnSync(FFMPEG_BIN, ['-hide_banner', '-version'], {
    stdio: 'pipe',
    encoding: 'utf8',
  })

  if (result.error) {
    console.error(`❌ No se pudo ejecutar FFmpeg: ${FFMPEG_BIN}`)
    console.error(`   ${result.error.message}`)
    process.exit(1)
  }

  if (result.status !== 0) {
    console.error(`❌ FFmpeg terminó con código ${result.status}.`)
    process.exit(1)
  }

  return result.stdout || ''
}

function checkWebpEncoder() {
  if (THUMBNAIL_FORMAT !== 'webp') {
    return true
  }

  const result = spawnSync(FFMPEG_BIN, ['-hide_banner', '-encoders'], {
    stdio: 'pipe',
    encoding: 'utf8',
  })

  if (result.error || result.status !== 0) {
    return false
  }

  return /\blibwebp\b/.test(result.stdout || '')
}

checkFfmpeg()

if (THUMBNAIL_FORMAT === 'webp' && !checkWebpEncoder()) {
  console.error('\n❌ WebP fue solicitado pero este FFmpeg no tiene el encoder libwebp.')
  console.error(`   FFmpeg: ${FFMPEG_BIN}`)
  console.error('')
  console.error('   En esta máquina puedes usar:')
  console.error('   THUMBNAIL_FORMAT=jpg')
  console.error('')
  console.error('   En una máquina con FFmpeg + libwebp:')
  console.error('   THUMBNAIL_FORMAT=webp')
  console.error('')

  process.exit(1)
}

// ============================================================
// SCAN
// ============================================================

function scanDir(currentPath, videoList = []) {
  if (!fs.existsSync(currentPath)) {
    return videoList
  }

  const files = fs.readdirSync(currentPath)

  for (const file of files) {
    const absolutePath = path.join(currentPath, file)
    const stat = fs.statSync(absolutePath)

    // Ignorar la carpeta de miniaturas.
    if (stat.isDirectory() && file !== '.thumbnails') {
      scanDir(absolutePath, videoList)
      continue
    }

    if (stat.isFile() && VIDEO_EXTENSIONS.test(file)) {
      const relativePath = path.relative(LOCAL_VIDEOS_PATH, absolutePath).replace(/\\/g, '/')

      const hash = crypto.createHash('md5').update(relativePath).digest('hex')

      videoList.push({
        absolutePath,
        hash,
      })
    }
  }

  return videoList
}

const videos = scanDir(LOCAL_VIDEOS_PATH)

console.log('')
console.log(`🔍 Videos encontrados: ${videos.length}`)
console.log(`📁 Directorio: ${LOCAL_VIDEOS_PATH}`)
console.log(`🖼️  Formato: ${THUMBNAIL_FORMAT.toUpperCase()}`)
console.log(`📐 Ancho máximo: ${THUMBNAIL_WIDTH}px`)
console.log(`⚙️  Encoder: ${THUMBNAIL_ENCODER}`)
console.log(`⚡ Procesos simultáneos: ${THUMBNAIL_CONCURRENCY}`)
console.log(`🔧 FFmpeg: ${FFMPEG_BIN}`)
console.log('')

// ============================================================
// PROCESS VIDEO
// ============================================================

async function processVideo(video) {
  const thumbPath = path.join(THUMBNAILS_DIR, `${video.hash}.${THUMBNAIL_EXTENSION}`)

  const videoName = path.basename(video.absolutePath)

  // No regenerar thumbnails existentes.
  if (fs.existsSync(thumbPath)) {
    console.log(`⏭️  [SKIP] ${videoName}`)
    return
  }

  return new Promise((resolve) => {
    let ffmpegError = ''
    let timedOut = false
    let ffmpeg

    const timeout = setTimeout(() => {
      timedOut = true

      if (ffmpeg) {
        ffmpeg.kill('SIGKILL')
      }

      console.error(`❌ [TIMEOUT] ${videoName}`)

      try {
        if (fs.existsSync(thumbPath)) {
          fs.unlinkSync(thumbPath)
        }
      } catch {}

      resolve()
    }, 30000)

    const args = [
      '-hide_banner',
      '-loglevel',
      'error',

      // Buscar un frame aproximadamente al segundo 1.
      '-ss',
      '00:00:01',

      '-i',
      video.absolutePath,

      // Una sola imagen.
      '-frames:v',
      '1',

      // Mantener proporción.
      '-vf',
      `scale=${THUMBNAIL_WIDTH}:-2`,

      '-c:v',
      THUMBNAIL_ENCODER,
    ]

    if (THUMBNAIL_FORMAT === 'webp') {
      args.push('-quality', String(WEBP_QUALITY))
    } else {
      args.push('-q:v', String(JPEG_QUALITY))
    }

    args.push('-y', thumbPath)

    ffmpeg = spawn(FFMPEG_BIN, args)

    ffmpeg.stderr.on('data', (data) => {
      ffmpegError += data.toString()
    })

    ffmpeg.on('error', (error) => {
      if (!timedOut) {
        clearTimeout(timeout)
      }

      console.error(`❌ [SPAWN ERROR] ${videoName}: ${error.message}`)

      if (error.code === 'ENOENT') {
        console.error(`   FFmpeg no encontrado: ${FFMPEG_BIN}`)
      }

      try {
        if (fs.existsSync(thumbPath)) {
          fs.unlinkSync(thumbPath)
        }
      } catch {}

      resolve()
    })

    ffmpeg.on('close', (code) => {
      if (!timedOut) {
        clearTimeout(timeout)
      }

      if (timedOut) {
        return
      }

      if (code === 0) {
        let size = 0

        try {
          size = fs.statSync(thumbPath).size
        } catch {}

        const sizeKb = (size / 1024).toFixed(1)

        console.log(`✅ [OK] ${videoName} → ${sizeKb} KB`)
      } else {
        console.error(`❌ [ERROR] ${videoName} (exit code: ${code})`)

        const errorLines = ffmpegError
          .split('\n')
          .filter((line) => line.trim())
          .slice(-3)

        for (const line of errorLines) {
          console.error(`   ${line}`)
        }

        try {
          if (fs.existsSync(thumbPath)) {
            fs.unlinkSync(thumbPath)
          }
        } catch {}
      }

      resolve()
    })
  })
}

// ============================================================
// RUN
// ============================================================

async function run() {
  console.log('🚀 Generando miniaturas...')
  console.log('')

  let nextVideoIndex = 0
  let hasProcessingError = false
  let processingError

  const workerCount = Math.min(videos.length, THUMBNAIL_CONCURRENCY)
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextVideoIndex < videos.length && !hasProcessingError) {
      const video = videos[nextVideoIndex]
      nextVideoIndex += 1

      try {
        await processVideo(video)
      } catch (error) {
        // Esperar a que terminen los trabajos ya iniciados antes de propagar
        // errores inesperados, para no dejar procesos FFmpeg en ejecución.
        hasProcessingError = true
        processingError = error
      }
    }
  })

  await Promise.all(workers)

  if (hasProcessingError) {
    throw processingError
  }

  console.log('')
  console.log('✨ ¡Finalizado! Las miniaturas están listas para la aplicación.')
}

run().catch((error) => {
  console.error('❌ Error inesperado:', error)
  process.exit(1)
})
