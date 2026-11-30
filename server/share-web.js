import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createShareWebHandler } from './web-handler.js'
import { loadWebConfig } from './web-config.js'

const bun = globalThis.Bun
if (!bun) {
  throw new Error('The production share web server must be started with Bun.')
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDirectory = path.join(projectRoot, 'dist')
const config = loadWebConfig()
if (
  !fs.existsSync(path.join(distDirectory, 'share.html')) ||
  !fs.existsSync(path.join(distDirectory, '.vite', 'manifest.json'))
) {
  throw new Error('Public-player build not found. Run `bun run build` before starting the service.')
}

const server = bun.serve({
  hostname: config.shareWebHost,
  port: config.shareWebPort,
  maxRequestBodySize: 16 * 1024,
  fetch: createShareWebHandler({
    distDirectory,
    apiTarget: config.apiTarget,
  }),
})

console.log(`LocalStream share-only web server listening on ${server.hostname}:${server.port}`)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.stop(true)
    process.exitCode = 0
  })
}
