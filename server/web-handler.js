import fs from 'node:fs/promises'
import path from 'node:path'

const BODY_LIMIT = 16 * 1024
const HOP_BY_HOP_HEADERS = [
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]
const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ts': 'video/mp2t',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate)
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  )
}

function jsonResponse(status, error) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}

function isProxyPath(pathname) {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/s' ||
    pathname.startsWith('/s/')
  )
}

async function limitedBody(request) {
  if (!request.body) return new Uint8Array()

  const reader = request.body.getReader()
  const chunks = []
  let size = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > BODY_LIMIT) {
      await reader.cancel()
      throw new Error('Request body too large.')
    }
    chunks.push(value)
  }

  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

async function proxyRequest(request, requestUrl, apiOrigin) {
  const upstreamUrl = new URL(`${requestUrl.pathname}${requestUrl.search}`, apiOrigin)
  const headers = new Headers(request.headers)
  for (const header of HOP_BY_HOP_HEADERS) headers.delete(header)

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = await limitedBody(request)
  }

  return fetch(upstreamUrl, init)
}

export function createWebHandler({ distDirectory, apiTarget = 'http://127.0.0.1:3001' }) {
  const staticRoot = path.resolve(distDirectory)
  const apiUrl = new URL(apiTarget)
  if (
    !['http:', 'https:'].includes(apiUrl.protocol) ||
    apiUrl.username ||
    apiUrl.password ||
    apiUrl.pathname !== '/' ||
    apiUrl.search ||
    apiUrl.hash
  ) {
    throw new Error('API_TARGET must be an HTTP(S) origin without a path.')
  }

  return async function handleWebRequest(request) {
    const requestUrl = new URL(request.url)

    if (isProxyPath(requestUrl.pathname)) {
      try {
        return await proxyRequest(request, requestUrl, apiUrl.origin)
      } catch (error) {
        if (error.message === 'Request body too large.') {
          return jsonResponse(413, error.message)
        }
        return jsonResponse(503, 'The local API is temporarily unavailable.')
      }
    }

    if (
      requestUrl.pathname === '/@fs' ||
      requestUrl.pathname.startsWith('/@fs/') ||
      requestUrl.pathname.startsWith('/@vite/') ||
      requestUrl.pathname.startsWith('/@react-refresh')
    ) {
      return jsonResponse(404, 'Not found.')
    }

    if (!['GET', 'HEAD'].includes(request.method)) {
      return jsonResponse(405, 'Method not allowed.')
    }

    let decodedPath
    try {
      decodedPath = decodeURIComponent(requestUrl.pathname)
    } catch {
      return jsonResponse(404, 'Not found.')
    }
    if (decodedPath.includes('\\') || decodedPath.includes('\0')) {
      return jsonResponse(404, 'Not found.')
    }

    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.slice(1)
    let candidate = path.resolve(staticRoot, relativePath)
    if (!isInside(staticRoot, candidate)) return jsonResponse(404, 'Not found.')

    let file
    try {
      candidate = await fs.realpath(candidate)
      if (!isInside(staticRoot, candidate)) return jsonResponse(404, 'Not found.')
      const stats = await fs.stat(candidate)
      if (!stats.isFile()) throw new Error('Not a file.')
      file = await fs.readFile(candidate)
    } catch {
      if (!request.headers.get('accept')?.includes('text/html')) {
        return jsonResponse(404, 'Not found.')
      }
      try {
        const indexPath = await fs.realpath(path.join(staticRoot, 'index.html'))
        if (!isInside(staticRoot, indexPath)) return jsonResponse(404, 'Not found.')
        file = await fs.readFile(indexPath)
        candidate = indexPath
      } catch {
        return jsonResponse(503, 'The production build is unavailable. Run bun run build first.')
      }
    }

    const extension = path.extname(candidate).toLowerCase()
    const isHashedAsset = requestUrl.pathname.startsWith('/assets/')
    const headers = {
      'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-store',
      'Content-Type': CONTENT_TYPES[extension] || 'application/octet-stream',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    }
    return new Response(request.method === 'HEAD' ? null : file, { headers })
  }
}
