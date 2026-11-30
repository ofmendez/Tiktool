import { isIP } from 'node:net'
import process from 'node:process'

function parsePort(value, name, fallback) {
  const port = Number(value || fallback)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a valid TCP port.`)
  }
  return port
}

function parseHost(value, name, fallback) {
  const host = value?.trim() || fallback
  const isDnsName =
    host.length <= 253 &&
    host.split('.').every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))
  const isIpAddress = isIP(host) !== 0
  const looksLikeIpv4 = /^\d+(?:\.\d+){3}$/.test(host)
  if (!host || (!isIpAddress && (!isDnsName || looksLikeIpv4))) {
    throw new Error(`${name} must be a valid bind hostname or IP address.`)
  }
  return host
}

function validateApiTarget(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('API_TARGET must be an HTTP(S) origin without a path.')
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('API_TARGET must be an HTTP(S) origin without a path.')
  }
  return url.origin
}

export function loadWebConfig(env = process.env) {
  const webHost = parseHost(env.WEB_HOST, 'WEB_HOST', '127.0.0.1')
  const shareWebHost = parseHost(env.SHARE_WEB_HOST, 'SHARE_WEB_HOST', '127.0.0.1')
  const apiHost = parseHost(env.API_HOST, 'API_HOST', '127.0.0.1')
  const webPort = parsePort(env.WEB_PORT, 'WEB_PORT', 8080)
  const shareWebPort = parsePort(env.SHARE_WEB_PORT, 'SHARE_WEB_PORT', 8081)
  const apiPort = parsePort(env.API_PORT, 'API_PORT', 3001)
  if (new Set([webPort, shareWebPort, apiPort]).size !== 3) {
    throw new Error('WEB_PORT, SHARE_WEB_PORT, and API_PORT must be distinct.')
  }
  const apiHostForUrl = apiHost.includes(':') ? `[${apiHost}]` : apiHost
  const apiTarget = validateApiTarget(
    env.API_TARGET?.trim() || `http://${apiHostForUrl}:${apiPort}`,
  )
  const apiTargetUrl = new URL(apiTarget)
  const apiTargetPort = Number(apiTargetUrl.port || (apiTargetUrl.protocol === 'https:' ? 443 : 80))
  if (apiTargetPort === webPort || apiTargetPort === shareWebPort) {
    throw new Error('API_TARGET must not use a production web listener port.')
  }

  return Object.freeze({
    webHost,
    webPort,
    shareWebHost,
    shareWebPort,
    apiTarget,
  })
}
