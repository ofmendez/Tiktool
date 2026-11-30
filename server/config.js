import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { getDomain } from 'tldts'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function required(env, name) {
  const value = env[name]?.trim()
  if (!value) throw new Error(`Missing required server setting: ${name}`)
  return value
}

function canonicalHttpsOrigin(env, name) {
  let url
  try {
    url = new URL(required(env, name))
  } catch {
    throw new Error(`${name} must be a canonical HTTPS origin without a path, query, or fragment.`)
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${name} must be a canonical HTTPS origin without a path, query, or fragment.`)
  }
  return url
}

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate)
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  )
}

function pathsOverlap(first, second) {
  return isWithin(first, second) || isWithin(second, first)
}

function createPrivateDirectory(value, name) {
  const resolved = path.resolve(projectRoot, value)
  fs.mkdirSync(resolved, { recursive: true, mode: 0o700 })
  const realPath = fs.realpathSync(resolved)
  if (!fs.statSync(realPath).isDirectory()) throw new Error(`${name} must be a directory.`)
  fs.chmodSync(realPath, 0o700)
  return realPath
}

export function loadConfig(env = process.env) {
  const videoRootSetting = required(env, 'LOCAL_VIDEO_ROOT')
  const videoRoot = fs.realpathSync(path.resolve(projectRoot, videoRootSetting))
  if (!fs.statSync(videoRoot).isDirectory())
    throw new Error('LOCAL_VIDEO_ROOT must be a directory.')

  const ownerPassword = required(env, 'APP_OWNER_PASSWORD')
  const publicAppUrl = canonicalHttpsOrigin(env, 'PUBLIC_APP_URL')
  const publicShareUrl = canonicalHttpsOrigin(env, 'PUBLIC_SHARE_URL')
  const libraryDomain = getDomain(publicAppUrl.hostname, { allowPrivateDomains: true })
  const shareDomain = getDomain(publicShareUrl.hostname, { allowPrivateDomains: true })
  if (!libraryDomain || !shareDomain || libraryDomain === shareDomain) {
    throw new Error('PUBLIC_APP_URL and PUBLIC_SHARE_URL must use distinct registrable domains.')
  }

  const dataDirectory = createPrivateDirectory(required(env, 'APP_DATA_DIR'), 'APP_DATA_DIR')
  const hlsCacheDirectory = createPrivateDirectory(required(env, 'HLS_CACHE_DIR'), 'HLS_CACHE_DIR')
  const forbiddenDirectories = ['public', 'dist'].map((directory) =>
    path.resolve(projectRoot, directory),
  )

  for (const directory of [dataDirectory, hlsCacheDirectory]) {
    if (pathsOverlap(videoRoot, directory)) {
      throw new Error('APP_DATA_DIR and HLS_CACHE_DIR must be outside LOCAL_VIDEO_ROOT.')
    }
    if (forbiddenDirectories.some((forbidden) => isWithin(forbidden, directory))) {
      throw new Error('APP_DATA_DIR and HLS_CACHE_DIR must be outside public and dist directories.')
    }
  }
  if (pathsOverlap(dataDirectory, hlsCacheDirectory)) {
    throw new Error('APP_DATA_DIR and HLS_CACHE_DIR must be separate directories.')
  }

  const ffmpegPath = required(env, 'FFMPEG_PATH')
  const ffmpegCheck = spawnSync(ffmpegPath, ['-hide_banner', '-version'], {
    encoding: 'utf8',
    stdio: 'ignore',
  })
  if (ffmpegCheck.error || ffmpegCheck.status !== 0) {
    throw new Error('FFMPEG_PATH must point to an executable FFmpeg binary.')
  }
  const encoderCheck = spawnSync(ffmpegPath, ['-hide_banner', '-encoders'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  if (
    encoderCheck.error ||
    encoderCheck.status !== 0 ||
    !/\blibx264\b/.test(encoderCheck.stdout || '') ||
    !/\baac\b/.test(encoderCheck.stdout || '')
  ) {
    throw new Error('FFMPEG_PATH must include the libx264 and AAC encoders.')
  }

  const port = Number(env.API_PORT || 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be a valid TCP port.')
  }
  const hlsMaxBytes = Number(env.HLS_CACHE_MAX_BYTES || 5 * 1024 * 1024 * 1024)
  if (!Number.isSafeInteger(hlsMaxBytes) || hlsMaxBytes < 1024 * 1024) {
    throw new Error('HLS_CACHE_MAX_BYTES must be at least 1 MiB.')
  }
  const hlsMaxJobs = Number(env.HLS_MAX_JOBS || 2)
  if (!Number.isInteger(hlsMaxJobs) || hlsMaxJobs < 1 || hlsMaxJobs > 8) {
    throw new Error('HLS_MAX_JOBS must be an integer between 1 and 8.')
  }

  return Object.freeze({
    videoRoot,
    ownerPassword,
    publicOrigin: publicAppUrl.origin,
    publicShareOrigin: publicShareUrl.origin,
    dataDirectory,
    databasePath: path.join(dataDirectory, 'shares.sqlite'),
    hlsCacheDirectory,
    ffmpegPath,
    host: env.API_HOST?.trim() || '127.0.0.1',
    port,
    hlsMaxBytes,
    hlsMaxJobs,
  })
}
