import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createServer } from 'node:http'
import test from 'node:test'
import { createWebHandler } from './web-handler.js'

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
