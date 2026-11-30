import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createWebHandler } from './web-handler.js'
import { loadWebConfig } from './web-config.js'

const bun = globalThis.Bun
if (!bun) {
  throw new Error('The production web server must be started with Bun.')
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDirectory = path.join(projectRoot, 'dist')
const config = loadWebConfig()
if (!fs.existsSync(path.join(distDirectory, 'index.html'))) {
  throw new Error('Production build not found. Run `bun run build` before starting the service.')
}

const server = bun.serve({
  hostname: config.webHost,
  port: config.webPort,
  maxRequestBodySize: 16 * 1024,
  fetch: createWebHandler({
    distDirectory,
    apiTarget: config.apiTarget,
  }),
})

console.log(`LocalStream production web server listening on ${server.hostname}:${server.port}`)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.stop(true)
    process.exitCode = 0
  })
}
