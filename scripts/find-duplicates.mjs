import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import process from 'process'

function loadEnv(filePath) {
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

const LOCAL_VIDEOS_PATH = process.env.VITE_LOCAL_VIDEOS_PATH
// const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'

// 1. Escanear todos los archivos y obtener su metadata crítica
function scanDir(currentPath, videoList = []) {
  if (!fs.existsSync(currentPath)) return videoList

  const files = fs.readdirSync(currentPath)
  for (const file of files) {
    const absolutePath = path.join(currentPath, file)
    const stat = fs.statSync(absolutePath)

    // Ignoramos la carpeta de miniaturas
    if (stat.isDirectory() && file !== '.thumbnails') {
      scanDir(absolutePath, videoList)
    } else if (file.match(/\.(mp4|webm|mkv|avi|mov)$/i)) {
      videoList.push({
        path: absolutePath,
        name: file,
        // Limpiamos el nombre para la heurística (solo letras minúsculas y números)
        // Ejemplo: "Mi_Video_De_Boda_2024.mp4" -> "mivideodeboda2024"
        nameWithoutExt: path
          .parse(file)
          .name.toLowerCase()
          .replace(/[^a-z0-9]/g, ''),
        size: stat.size, // Tamaño físico exacto en bytes
      })
    }
  }
  return videoList
}

console.log('🔍 Escaneando archivos de video locales para análisis estructural...')
const videos = scanDir(LOCAL_VIDEOS_PATH)

// ==========================================
// REPORTE 1: DUPLICADOS EXACTOS (Ultra-rápido O(N))
// ==========================================
// Agrupamos en un mapa por tamaño en Bytes.
// La colisión matemática de que 2 videos distintos pesen exactamente igual es mínima.
const sizeMap = new Map()
videos.forEach((v) => {
  if (!sizeMap.has(v.size)) sizeMap.set(v.size, [])
  sizeMap.get(v.size).push(v)
})

// Extraemos solo los que tengan 2 o más archivos con el mismo tamaño
const exactDuplicatesRaw = Array.from(sizeMap.values()).filter((group) => group.length > 1)

const exactDuplicates = exactDuplicatesRaw.map((group) => {
  // Generamos el Hash que pediste usando el tamaño en Bytes como identificador único del clon
  const groupHash = crypto.createHash('md5').update(group[0].size.toString()).digest('hex')
  return {
    groupId: groupHash,
    sizeBytes: group[0].size,
    sizeMB: (group[0].size / 1024 / 1024).toFixed(2) + ' MB',
    files: group.map((f) => f.path),
  }
})

// ==========================================
// REPORTE 2: POSIBLES RECORTES/CLIPS (Heurística semántica)
// ==========================================
// Identifica si un archivo contiene el nombre de otro.
// Ejemplo: "entrevista_completa.mp4" y "entrevista_completa_clip_final.mp4".
function findPossibleRelations(videosList) {
  const relations = []
  const checked = new Set()

  // Ordenamos de mayor a menor tamaño (sumimos que el padre/original pesa más)
  const sorted = [...videosList].sort((a, b) => b.size - a.size)

  for (let i = 0; i < sorted.length; i++) {
    const original = sorted[i]
    // Ignoramos nombres basura muy cortos para evitar falsos positivos ("vid", "a1")
    if (original.nameWithoutExt.length < 5) continue

    const matches = []

    for (let j = i + 1; j < sorted.length; j++) {
      const candidate = sorted[j]

      // Heurística de inclusión cruzada (Substring Matching puro)
      if (
        candidate.nameWithoutExt.includes(original.nameWithoutExt) ||
        original.nameWithoutExt.includes(candidate.nameWithoutExt)
      ) {
        // Excluimos duplicados exactos (ya están en el reporte 1)
        if (original.size !== candidate.size) {
          matches.push(candidate)
          checked.add(candidate.path)
        }
      }
    }

    if (matches.length > 0 && !checked.has(original.path)) {
      relations.push({
        probableOriginal: original.path,
        originalSizeMB: (original.size / 1024 / 1024).toFixed(2),
        possibleClips: matches.map((m) => m.path),
      })
      checked.add(original.path)
    }
  }

  return relations
}

const possibleClips = findPossibleRelations(videos)

// ==========================================
// ENSAMBLAR REPORTE FINAL Y EXPORTAR
// ==========================================
const report = {
  metadata: {
    scannedFiles: videos.length,
    exactDuplicatesCount: exactDuplicates.length,
    possibleClipsCount: possibleClips.length,
    timestamp: new Date().toISOString(),
  },
  exactDuplicates: exactDuplicates,
  possibleClips: possibleClips,
}

// Guardamos estáticamente en la raíz para que la App Web del futuro pueda consumirlo
const reportPath = path.join(process.cwd(), 'duplicates-report.json')
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))

// Imprimir super-resumen
console.log(`\n✅ REPORTE GENERADO CON ÉXITO: ${reportPath}`)
console.log(`📊 ARCHIVOS ANALIZADOS: ${report.metadata.scannedFiles}`)
console.log(`🚨 GRUPOS DUPLICADOS IDÉNTICOS: ${report.metadata.exactDuplicatesCount}`)
console.log(`⚠️  VIDEOS CON POSIBLES RECORTES: ${report.metadata.possibleClipsCount}\n`)

/**
 * EXPORTACIÓN PARA FUTURA API
 * En el futuro, cuando quieras conectar esto a la Interfaz Gráfica,
 * la ruta de API en `vite.config.js` solo tendrá que importar esta función.
 */
export function getReportObj() {
  return report
}
