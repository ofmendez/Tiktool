import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createServer } from 'node:http'
import test from 'node:test'
import { createShareWebHandler, createWebHandler } from '../../web-handler.js'
import { loadWebConfig } from '../../web-config.js'

async function withDist(callback) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktool-web-test-'))
  const distDirectory = path.join(root, 'dist')
  fs.mkdirSync(path.join(distDirectory, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(distDirectory, 'index.html'), '<!doctype html><div id="app"></div>')
  fs.writeFileSync(path.join(distDirectory, 'assets', 'app.js'), 'globalThis.appReady = true')

  try {
    await callback({ root, distDirectory })
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

async function withShareDist(callback) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktool-share-web-test-'))
  const distDirectory = path.join(root, 'dist')
  fs.mkdirSync(path.join(distDirectory, 'assets'), { recursive: true })
  fs.mkdirSync(path.join(distDirectory, '.vite'), { recursive: true })
  fs.writeFileSync(
    path.join(distDirectory, 'index.html'),
    '<!doctype html><title>Owner library and login</title>',
  )
  fs.writeFileSync(
    path.join(distDirectory, 'share.html'),
    '<!doctype html><title>Public player</title><script type="module" src="/assets/player.js"></script>',
  )
  fs.writeFileSync(path.join(distDirectory, 'assets', 'player.js'), 'globalThis.playerReady = true')
  fs.writeFileSync(path.join(distDirectory, 'assets', 'shared.js'), 'globalThis.sharedReady = true')
  fs.writeFileSync(path.join(distDirectory, 'assets', 'hls.js'), 'globalThis.hlsReady = true')
  fs.writeFileSync(path.join(distDirectory, 'assets', 'unlisted.js'), 'globalThis.ownerUi = true')
  fs.writeFileSync(
    path.join(distDirectory, '.vite', 'manifest.json'),
    JSON.stringify({
      'share.html': {
        file: 'assets/player.js',
        src: 'share.html',
        isEntry: true,
        imports: ['_shared.js'],
      },
      '_shared.js': {
        file: 'assets/shared.js',
        dynamicImports: ['_hls.js'],
      },
      '_hls.js': { file: 'assets/hls.js' },
      'index.html': {
        file: 'assets/owner.js',
        src: 'index.html',
        isEntry: true,
      },
    }),
  )

  try {
    await callback({ root, distDirectory })
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return `http://127.0.0.1:${server.address().port}`
}

async function close(server) {
  await new Promise((resolve) => server.close(resolve))
}

test('serves the built SPA safely without proxying Vite source paths', async () => {
  await withDist(async ({ root, distDirectory }) => {
    const outsideFile = path.join(root, 'private.txt')
    fs.writeFileSync(outsideFile, 'must not be served')
    fs.symlinkSync(outsideFile, path.join(distDirectory, 'linked-secret.txt'))
    const handle = createWebHandler({ distDirectory, apiTarget: 'http://127.0.0.1:1' })

    const asset = await handle(new Request('https://videos.example.test/assets/app.js'))
    assert.equal(asset.status, 200)
    assert.equal(asset.headers.get('content-type'), 'text/javascript; charset=utf-8')
    assert.match(asset.headers.get('cache-control'), /immutable/)
    assert.match(await asset.text(), /appReady/)

    const spaRoute = await handle(
      new Request('https://videos.example.test/watch?state=invalid', {
        headers: { Accept: 'text/html' },
      }),
    )
    assert.equal(spaRoute.status, 200)
    assert.match(await spaRoute.text(), /id="app"/)

    for (const pathname of ['/src/main.jsx', '/@fs/etc/passwd', '/linked-secret.txt']) {
      const response = await handle(new Request(`https://videos.example.test${pathname}`))
      assert.equal(response.status, 404, `${pathname} must not be served or proxied`)
      assert.doesNotMatch(await response.text(), /must not be served/)
    }
  })
})

test('proxies only API and share routes and preserves upstream cookies and redirects', async () => {
  await withDist(async ({ distDirectory }) => {
    const requests = []
    const apiServer = createServer(async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      requests.push({
        url: request.url,
        method: request.method,
        origin: request.headers.origin,
        cookie: request.headers.cookie,
        body: Buffer.concat(chunks).toString(),
      })
      const headers = {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': '__Host-tiktool_owner=session; Path=/; HttpOnly; Secure; SameSite=Strict',
        'X-Upstream': 'node-api',
      }
      if (request.url.startsWith('/s/')) headers.Location = '/watch?state=invalid'
      response.writeHead(request.url.startsWith('/s/') ? 303 : 200, headers)
      response.end(JSON.stringify({ proxied: request.url }))
    })
    const apiOrigin = await listen(apiServer)

    try {
      const handle = createWebHandler({ distDirectory, apiTarget: apiOrigin })
      const login = await handle(
        new Request('https://videos.example.test/api/auth/login?source=web', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://videos.example.test',
            Cookie: 'existing=session',
          },
          body: JSON.stringify({ password: 'not-logged' }),
        }),
      )
      assert.equal(login.status, 200)
      assert.equal(login.headers.get('x-upstream'), 'node-api')
      assert.match(login.headers.get('set-cookie'), /__Host-tiktool_owner=session/)
      assert.equal(requests[0].body, JSON.stringify({ password: 'not-logged' }))
      assert.equal(requests[0].origin, 'https://videos.example.test')
      assert.equal(requests[0].cookie, 'existing=session')

      const redemption = await handle(new Request('https://videos.example.test/s/opaque-token'))
      assert.equal(redemption.status, 303)
      assert.equal(redemption.headers.get('location'), '/watch?state=invalid')
      assert.equal(requests[1].url, '/s/opaque-token')
    } finally {
      await close(apiServer)
    }
  })
})

test('limits proxied request bodies and rejects API targets with paths', async () => {
  await withDist(async ({ distDirectory }) => {
    assert.throws(
      () => createWebHandler({ distDirectory, apiTarget: 'http://127.0.0.1:3001/api' }),
      /API_TARGET must be an HTTP\(S\) origin/,
    )

    const handle = createWebHandler({
      distDirectory,
      apiTarget: 'http://127.0.0.1:1',
    })
    const oversized = await handle(
      new Request('https://videos.example.test/api/auth/login', {
        method: 'POST',
        body: 'x'.repeat(16 * 1024 + 1),
      }),
    )
    assert.equal(oversized.status, 413)
  })
})

test('share-only web config validates isolated production listener addresses', () => {
  assert.deepEqual(
    loadWebConfig({
      API_HOST: '127.0.0.1',
      API_PORT: '3001',
      WEB_HOST: '127.0.0.1',
      WEB_PORT: '8080',
      SHARE_WEB_HOST: '127.0.0.1',
      SHARE_WEB_PORT: '8081',
    }),
    {
      webHost: '127.0.0.1',
      webPort: 8080,
      shareWebHost: '127.0.0.1',
      shareWebPort: 8081,
      apiTarget: 'http://127.0.0.1:3001',
    },
  )
  assert.throws(() => loadWebConfig({ SHARE_WEB_PORT: '0' }), /SHARE_WEB_PORT/)
  assert.throws(() => loadWebConfig({ SHARE_WEB_HOST: 'bad host' }), /SHARE_WEB_HOST/)
  assert.throws(() => loadWebConfig({ SHARE_WEB_HOST: '999.999.999.999' }), /SHARE_WEB_HOST/)
  assert.throws(() => loadWebConfig({ SHARE_WEB_PORT: '8080' }), /must be distinct/)
  assert.throws(
    () => loadWebConfig({ API_TARGET: 'http://127.0.0.1:3001/api' }),
    /API_TARGET must be an HTTP\(S\) origin/,
  )
  assert.throws(
    () => loadWebConfig({ API_TARGET: 'http://127.0.0.1:8081' }),
    /API_TARGET must not use a production web listener port/,
  )
})

test('share-only listener serves only the public player, its assets, and public API routes', async () => {
  await withShareDist(async ({ distDirectory }) => {
    const requests = []
    const apiServer = createServer(async (request, response) => {
      for await (const _chunk of request) {
        // Drain the body to allow the upstream response to complete.
      }
      requests.push({ method: request.method, url: request.url })
      if (request.url.startsWith('/s/')) {
        response.writeHead(303, { Location: '/watch' })
      } else {
        response.writeHead(200, { 'Content-Type': 'application/json' })
      }
      response.end('{}')
    })
    const apiOrigin = await listen(apiServer)

    try {
      const handle = createShareWebHandler({ distDirectory, apiTarget: apiOrigin })
      const player = await handle(
        new Request('https://share.example.test/watch?state=invalid', {
          headers: { Accept: 'text/html' },
        }),
      )
      assert.equal(player.status, 200)
      const playerHtml = await player.text()
      assert.match(playerHtml, /Public player/)
      assert.doesNotMatch(playerHtml, /Owner library and login/)
      assert.equal(player.headers.get('x-robots-tag'), 'noindex, nofollow')

      const privacy = await handle(
        new Request('https://share.example.test/privacy', {
          headers: { Accept: 'text/html' },
        }),
      )
      assert.equal(privacy.status, 200)
      assert.match(await privacy.text(), /Public player/)

      for (const assetPath of ['/assets/player.js', '/assets/shared.js', '/assets/hls.js']) {
        const asset = await handle(new Request(`https://share.example.test${assetPath}`))
        assert.equal(asset.status, 200, assetPath)
        assert.match(asset.headers.get('cache-control'), /immutable/)
      }

      const blockedRequests = [
        ['GET', '/'],
        ['GET', '/login'],
        ['GET', '/library'],
        ['GET', '/shares'],
        ['GET', '/watch/unknown'],
        ['GET', '/unknown'],
        ['GET', '/assets/unlisted.js'],
        ['GET', '/index.html'],
        ['GET', '/api/auth/session'],
        ['POST', '/api/auth/login'],
        ['POST', '/api/auth/logout'],
        ['GET', '/api/videos'],
        ['GET', '/api/shares'],
        ['POST', '/api/shares'],
        ['GET', '/api/private/playback/manifest.m3u8'],
        ['GET', '/api/public/playback/unknown'],
        ['GET', '/s/short/token'],
      ]
      for (const [method, pathname] of blockedRequests) {
        const response = await handle(
          new Request(`https://share.example.test${pathname}`, {
            method,
            ...(method === 'POST' ? { body: '{}' } : {}),
          }),
        )
        assert.equal(response.status, 404, `${method} ${pathname}`)
      }
      assert.equal(requests.length, 0, 'blocked routes must not be proxied')

      const token = 'a'.repeat(43)
      const permittedRequests = [
        ['GET', `/s/${token}`],
        ['GET', '/s/short-token'],
        ['GET', '/api/public/playback/session'],
        ['GET', '/api/public/playback/manifest.m3u8'],
        ['POST', '/api/public/playback/start'],
        ['GET', `/api/public/playback/segments/${'b'.repeat(48)}/seg-00000.ts`],
      ]
      for (const [method, pathname] of permittedRequests) {
        const response = await handle(
          new Request(`https://share.example.test${pathname}`, {
            method,
            ...(method === 'POST' ? { body: '{}' } : {}),
          }),
        )
        assert.equal(response.status, pathname.startsWith('/s/') ? 303 : 200)
      }
      assert.deepEqual(
        requests.map(({ method, url }) => [method, url]),
        permittedRequests,
      )
    } finally {
      await close(apiServer)
    }
  })
})
