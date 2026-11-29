import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createWebHandler } from './web-handler.js'

const bun = globalThis.Bun
if (!bun) {
  throw new Error('The production web server must be started with Bun.')
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDirectory = path.join(projectRoot, 'dist')
if (!fs.existsSync(path.join(distDirectory, 'index.html'))) {
  throw new Error('Production build not found. Run `bun run build` before starting the service.')
}

const hostname = process.env.WEB_HOST?.trim() || '127.0.0.1'
const port = Number(process.env.WEB_PORT || 8080)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('WEB_PORT must be a valid TCP port.')
}

const server = bun.serve({
  hostname,
  port,
  maxRequestBodySize: 16 * 1024,
  fetch: createWebHandler({
    distDirectory,
    apiTarget: process.env.API_TARGET || 'http://127.0.0.1:3001',
  }),
})

console.log(`LocalStream production web server listening on ${server.hostname}:${server.port}`)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.stop(true)
    process.exitCode = 0
  })
}
