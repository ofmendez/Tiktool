import crypto from 'node:crypto'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createOwnerSessions } from './auth.js'
import { readJson, sendJson, setSecurityHeaders } from './http.js'
import { createPlaybackSessions } from './playback-sessions.js'

function isAllowedMutationOrigin(request, config, { allowShareOrigin = false } = {}) {
  const origin = request.headers.origin
  if (!origin || origin === 'null') return false

  if (origin === config.publicOrigin) return true
  if (allowShareOrigin && origin === config.publicShareOrigin) return true

  try {
    const parsed = new URL(origin)
    const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
    return (
      process.env.NODE_ENV !== 'production' &&
      parsed.protocol === 'http:' &&
      localHosts.has(parsed.hostname)
    )
  } catch {
    return false
  }
}

function sendPrivateFile(response, filePath) {
  const contentType = {
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
  }[path.extname(filePath).toLowerCase()]

  if (!contentType) {
    sendJson(response, 404, { error: 'Not found.' })
    return
  }

  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': fs.statSync(filePath).size,
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  })
  const stream = fs.createReadStream(filePath)
  stream.on('error', () => response.destroy())
  stream.pipe(response)
}

function sendMediaFile(response, filePath) {
  if (!filePath) {
    sendJson(response, 404, { error: 'Media segment not found.' })
    return
  }
  const stats = fs.statSync(filePath)
  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': stats.size,
    'Content-Type': 'video/mp2t',
    'X-Content-Type-Options': 'nosniff',
  })
  const stream = fs.createReadStream(filePath)
  stream.on('error', () => response.destroy())
  stream.pipe(response)
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
  if (!match || (!match[1] && !match[2]) || size === 0) return false

  let start
  let end
  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return false
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return false
    if (start >= size || start > end) return false
    end = Math.min(end, size - 1)
  }

  return { start, end }
}

function sendVideoFile(request, response, filePath) {
  const contentType = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
  }[path.extname(filePath).toLowerCase()]

  if (!contentType) {
    sendJson(response, 404, { error: 'Video stream not found.' })
    return
  }

  const stats = fs.statSync(filePath)
  const range = parseByteRange(request.headers.range, stats.size)
  if (range === false) {
    response.writeHead(416, {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, no-store',
      'Content-Range': `bytes */${stats.size}`,
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
    })
    response.end()
    return
  }

  const statusCode = range ? 206 : 200
  const start = range?.start ?? 0
  const end = range?.end ?? Math.max(0, stats.size - 1)
  response.writeHead(statusCode, {
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
    'Content-Length': range ? end - start + 1 : stats.size,
    'Content-Type': contentType,
    ...(range ? { 'Content-Range': `bytes ${start}-${end}/${stats.size}` } : {}),
    'X-Content-Type-Options': 'nosniff',
  })

  if (request.method === 'HEAD' || stats.size === 0) {
    response.end()
    return
  }

  const stream = fs.createReadStream(filePath, range ? { start, end } : undefined)
  stream.on('error', () => response.destroy())
  response.on('close', () => {
    if (!response.writableEnded) stream.destroy()
  })
  stream.pipe(response)
}

async function sendManifest(response, hlsCache, video, visibility) {
  const job = await hlsCache.ensure(video)
  const playlistPath = hlsCache.getPlaylistPath(job.id)
  if (!playlistPath) throw new Error('Manifest unavailable.')

  const playlist = await fs.promises.readFile(playlistPath, 'utf8')
  const prefix =
    visibility === 'public'
      ? `/api/public/playback/segments/${job.id}/`
      : `/api/private/playback/segments/${job.id}/`
  const lines = playlist.split(/\r?\n/).map((line) => {
    if (line.startsWith('#') || !line.trim()) return line
    if (!/^seg-\d{5,}\.ts$/.test(line)) throw new Error('Unexpected HLS segment.')
    return `${prefix}${line}`
  })
  const output = `${lines.join('\n')}\n`

  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': Buffer.byteLength(output),
    'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(output)
  return job
}

function sendPlaybackFailure(response, state = 'playback_error') {
  sendJson(response, 503, {
    error: 'Playback is temporarily unavailable. Try again later.',
    state,
  })
}

export function createApplication({ config, repository, videoLibrary, hlsCache }) {
  const ownerSessions = createOwnerSessions(config.ownerPassword)
  const playbackSessions = createPlaybackSessions()

  function getPlaybackContext(request) {
    const session = playbackSessions.get(request)
    if (!session) return { state: 'invalid' }
    const share = repository.findShare(session.shareId)
    if (!share || share.revokedAt) return { state: 'revoked' }
    return { state: 'active', share }
  }

  return async function handleRequest(request, response) {
    setSecurityHeaders(response)

    try {
      const requestUrl = new URL(request.url || '/', 'http://localhost')

      if (request.method === 'POST' && requestUrl.pathname === '/api/auth/login') {
        if (!isAllowedMutationOrigin(request, config)) {
          sendJson(response, 403, { error: 'Request origin is not allowed.' })
          return
        }
        const body = await readJson(request)
        const session = ownerSessions.login(body.password)
        if (!session) {
          sendJson(response, 401, { error: 'Invalid credentials.' })
          return
        }

        sendJson(
          response,
          200,
          { authenticated: true, expiresAt: session.expiresAt },
          { 'Set-Cookie': session.setCookie },
        )
        return
      }

      if (request.method === 'GET' && requestUrl.pathname === '/api/auth/session') {
        const authenticated = ownerSessions.isAuthenticated(request)
        sendJson(response, authenticated ? 200 : 401, { authenticated })
        return
      }

      if (request.method === 'POST' && requestUrl.pathname === '/api/auth/logout') {
        if (!isAllowedMutationOrigin(request, config)) {
          sendJson(response, 403, { error: 'Request origin is not allowed.' })
          return
        }
        const setCookie = ownerSessions.logout(request)
        sendJson(response, 200, { authenticated: false }, { 'Set-Cookie': setCookie })
        return
      }

      const publicShareMatch = requestUrl.pathname.match(/^\/s\/([^/]+)\/?$/)
      if (request.method === 'GET' && publicShareMatch) {
        const token = publicShareMatch[1]
        const isWellFormed = /^[A-Za-z0-9_-]{43}$/.test(token)
        const share = isWellFormed
          ? repository.findByTokenDigest(crypto.createHash('sha256').update(token).digest('hex'))
          : null

        if (!share) {
          response.writeHead(303, {
            'Cache-Control': 'no-store',
            Location: '/watch?state=invalid',
            'Referrer-Policy': 'no-referrer',
            'Set-Cookie': playbackSessions.clearCookie(),
            'X-Robots-Tag': 'noindex',
          })
          response.end()
          return
        }
        if (share.revokedAt) {
          response.writeHead(303, {
            'Cache-Control': 'no-store',
            Location: '/watch?state=revoked',
            'Referrer-Policy': 'no-referrer',
            'Set-Cookie': playbackSessions.clearCookie(),
            'X-Robots-Tag': 'noindex',
          })
          response.end()
          return
        }

        repository.recordEvent(share.id, 'link_opened', new Date().toISOString())
        const playbackSession = playbackSessions.issue(share.id)
        response.writeHead(303, {
          'Cache-Control': 'no-store',
          Location: '/watch',
          'Referrer-Policy': 'no-referrer',
          'Set-Cookie': playbackSession.setCookie,
          'X-Robots-Tag': 'noindex',
        })
        response.end()
        return
      }

      if (requestUrl.pathname.startsWith('/api/public/playback/')) {
        const context = getPlaybackContext(request)
        if (context.state !== 'active') {
          sendJson(response, context.state === 'revoked' ? 410 : 401, {
            error:
              context.state === 'revoked'
                ? 'This share is no longer available.'
                : 'Playback session required.',
            state: context.state,
          })
          return
        }

        if (request.method === 'GET' && requestUrl.pathname === '/api/public/playback/session') {
          const video = videoLibrary.resolveVideoRef(context.share.videoId)
          if (!video) {
            sendPlaybackFailure(response, 'offline')
            return
          }
          sendJson(response, 200, { available: true })
          return
        }
        if (request.method === 'POST' && requestUrl.pathname === '/api/public/playback/start') {
          if (!isAllowedMutationOrigin(request, config, { allowShareOrigin: true })) {
            sendJson(response, 403, { error: 'Request origin is not allowed.' })
            return
          }
          repository.recordEvent(context.share.id, 'playback_started', new Date().toISOString())
          sendJson(response, 200, { recorded: true })
          return
        }

        if (
          request.method === 'GET' &&
          requestUrl.pathname === '/api/public/playback/manifest.m3u8'
        ) {
          const video = videoLibrary.resolveVideoRef(context.share.videoId)
          if (!video) {
            sendPlaybackFailure(response, 'offline')
            return
          }
          try {
            await sendManifest(response, hlsCache, video, 'public')
          } catch {
            if (!response.headersSent) sendPlaybackFailure(response)
            else response.destroy()
          }
          return
        }

        const publicSegmentMatch = requestUrl.pathname.match(
          /^\/api\/public\/playback\/segments\/([a-f0-9]{48})\/(seg-\d{5,}\.ts)$/,
        )
        if (request.method === 'GET' && publicSegmentMatch) {
          const [jobId, segmentName] = publicSegmentMatch.slice(1)
          if (!hlsCache.belongsToVideo(jobId, context.share.videoId)) {
            sendJson(response, 404, { error: 'Media segment not found.' })
            return
          }
          sendMediaFile(response, hlsCache.getSegmentPath(jobId, segmentName))
          return
        }
      }

      const isVideoRequest =
        requestUrl.pathname === '/api/videos' || requestUrl.pathname.startsWith('/api/videos/')
      const isPrivatePlaybackRequest = requestUrl.pathname.startsWith('/api/private/playback')
      const isShareManagementRequest =
        requestUrl.pathname === '/api/shares' || requestUrl.pathname.startsWith('/api/shares/')

      if (isVideoRequest || isPrivatePlaybackRequest || isShareManagementRequest) {
        if (!ownerSessions.isAuthenticated(request)) {
          sendJson(response, 401, { error: 'Authentication required.' })
          return
        }
      }
      if (
        (isShareManagementRequest || isPrivatePlaybackRequest) &&
        !['GET', 'HEAD'].includes(request.method) &&
        !isAllowedMutationOrigin(request, config)
      ) {
        sendJson(response, 403, { error: 'Request origin is not allowed.' })
        return
      }

      if (request.method === 'GET' && requestUrl.pathname === '/api/videos') {
        const videos = videoLibrary.list().map((video) => ({
          id: video.id,
          name: video.name,
          folderPath:
            path.posix.dirname(video.relativePath) === '.'
              ? ''
              : path.posix.dirname(video.relativePath),
          size: video.size,
          mtime: video.mtime,
          thumbnailUrl: `/api/videos/${video.id}/thumbnail`,
          playbackUrl: `/api/private/playback/manifest.m3u8?video=${video.id}`,
          directPlaybackUrl: /\.(mp4|webm)$/i.test(video.name)
            ? `/api/private/playback/stream/${video.id}`
            : null,
        }))
        sendJson(response, 200, videos)
        return
      }

      if (request.method === 'GET' && requestUrl.pathname === '/api/shares') {
        const shares = repository.listShares().map((share) => {
          const video = videoLibrary.resolveVideoRef(share.videoId)
          return {
            id: share.id,
            videoId: share.videoId,
            videoName: video?.name || 'Unavailable video',
            status: share.revokedAt ? 'revoked' : 'active',
            createdAt: share.createdAt,
            revokedAt: share.revokedAt,
            events: repository.listEvents(share.id).map((event) => ({
              type: event.eventType,
              occurredAt: event.occurredAt,
            })),
          }
        })
        sendJson(response, 200, shares)
        return
      }

      if (request.method === 'POST' && requestUrl.pathname === '/api/shares') {
        const body = await readJson(request)
        const video = videoLibrary.resolveVideoRef(body.videoId)
        if (!video) {
          sendJson(response, 404, { error: 'Video unavailable.' })
          return
        }

        const rawToken = crypto.randomBytes(32).toString('base64url')
        const share = repository.createShare({
          id: crypto.randomUUID(),
          videoId: video.id,
          tokenDigest: crypto.createHash('sha256').update(rawToken).digest('hex'),
          createdAt: new Date().toISOString(),
        })
        sendJson(response, 201, {
          share: {
            id: share.id,
            videoId: share.videoId,
            videoName: video.name,
            status: 'active',
            createdAt: share.createdAt,
            revokedAt: null,
          },
          url: `${config.publicShareOrigin}/s/${rawToken}`,
        })
        return
      }

      const shareIdMatch = requestUrl.pathname.match(/^\/api\/shares\/([0-9a-f-]{36})$/i)
      if (request.method === 'DELETE' && shareIdMatch) {
        const revokedShare = repository.revokeShare(shareIdMatch[1], new Date().toISOString())
        if (!revokedShare) {
          const share = repository.findShare(shareIdMatch[1])
          sendJson(response, share ? 409 : 404, {
            error: share ? 'Share is already revoked.' : 'Share not found.',
          })
          return
        }

        sendJson(response, 200, {
          id: revokedShare.id,
          status: 'revoked',
          revokedAt: revokedShare.revokedAt,
        })
        return
      }

      const thumbnailMatch = requestUrl.pathname.match(/^\/api\/videos\/([a-f0-9]{64})\/thumbnail$/)
      if (request.method === 'GET' && thumbnailMatch) {
        const thumbnailPath = videoLibrary.resolveThumbnailByRef(thumbnailMatch[1])
        if (!thumbnailPath) {
          sendJson(response, 404, { error: 'Thumbnail unavailable.' })
          return
        }
        sendPrivateFile(response, thumbnailPath)
        return
      }

      const directStreamMatch = requestUrl.pathname.match(
        /^\/api\/private\/playback\/stream\/([a-f0-9]{64})$/,
      )
      if (['GET', 'HEAD'].includes(request.method) && directStreamMatch) {
        const video = videoLibrary.resolveVideoRef(directStreamMatch[1])
        if (!video) {
          sendJson(response, 404, { error: 'Video unavailable.' })
          return
        }
        sendVideoFile(request, response, video.filePath)
        return
      }

      if (
        request.method === 'GET' &&
        requestUrl.pathname === '/api/private/playback/manifest.m3u8'
      ) {
        const video = videoLibrary.resolveVideoRef(requestUrl.searchParams.get('video'))
        if (!video) {
          sendJson(response, 404, { error: 'Video unavailable.' })
          return
        }
        try {
          await sendManifest(response, hlsCache, video, 'private')
        } catch {
          if (!response.headersSent) sendPlaybackFailure(response)
          else response.destroy()
        }
        return
      }

      const privateSegmentMatch = requestUrl.pathname.match(
        /^\/api\/private\/playback\/segments\/([a-f0-9]{48})\/(seg-\d{5,}\.ts)$/,
      )
      if (request.method === 'GET' && privateSegmentMatch) {
        const [, jobId, segmentName] = privateSegmentMatch
        sendMediaFile(response, hlsCache.getSegmentPath(jobId, segmentName))
        return
      }

      sendJson(response, 404, { error: 'Not found.' })
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.statusCode ? error.message : 'Request could not be completed.',
      })
    }
  }
}
