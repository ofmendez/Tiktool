import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  createFixture,
  ownerLogin,
  PUBLIC_ORIGIN,
  removeFixture,
  startApplication,
  withApplication,
} from '../support/application.js'

async function postOwner(baseUrl, path, cookie, body = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: PUBLIC_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
}

test('owner can copy a recoverable link and explicitly replace a legacy link in place', async () => {
  await withApplication(async ({ baseUrl, repository, videoLibrary, config }) => {
    const ownerCookie = await ownerLogin(baseUrl)
    const video = videoLibrary.list()[0]
    const createdResponse = await postOwner(baseUrl, '/api/shares', ownerCookie, {
      videoId: video.id,
    })
    assert.equal(createdResponse.status, 201)
    const created = await createdResponse.json()
    const copiedResponse = await postOwner(
      baseUrl,
      `/api/shares/${created.share.id}/link`,
      ownerCookie,
    )
    assert.equal(copiedResponse.status, 200)
    assert.equal(copiedResponse.headers.get('cache-control'), 'no-store')
    assert.equal((await copiedResponse.json()).url, created.url)

    const legacyToken = crypto.randomBytes(32).toString('base64url')
    const legacyDigest = crypto.createHash('sha256').update(legacyToken).digest('hex')
    const legacyId = crypto.randomUUID()
    const legacyLabel = 'Link 09 · 2026-11-01 10:00'
    repository.database
      .prepare(
        `INSERT INTO shares (
           id, video_id, token_digest, created_at, label, label_sequence
         ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(legacyId, video.id, legacyDigest, '2026-11-01T10:00:00.000Z', legacyLabel, 9)
    repository.recordEvent(legacyId, 'link_opened', '2026-11-02T11:00:00.000Z')

    const unconfirmed = await postOwner(baseUrl, `/api/shares/${legacyId}/replace`, ownerCookie, {
      confirm: false,
    })
    assert.equal(unconfirmed.status, 400)
    assert.ok(repository.findByTokenDigest(legacyDigest))

    const replacedResponse = await postOwner(
      baseUrl,
      `/api/shares/${legacyId}/replace`,
      ownerCookie,
      { confirm: true },
    )
    assert.equal(replacedResponse.status, 200)
    assert.equal(replacedResponse.headers.get('cache-control'), 'no-store')
    const replaced = await replacedResponse.json()
    assert.equal(replaced.id, legacyId)
    assert.equal(replaced.label, legacyLabel)
    assert.notEqual(replaced.url, `${config.publicShareOrigin}/s/${legacyToken}`)

    const newToken = new URL(replaced.url).pathname.slice('/s/'.length)
    const newDigest = crypto.createHash('sha256').update(newToken).digest('hex')
    assert.equal(repository.findByTokenDigest(legacyDigest), undefined)
    assert.equal(repository.findByTokenDigest(newDigest).id, legacyId)
    assert.equal(repository.listEvents(legacyId).length, 1)
    assert.equal(repository.findShare(legacyId).label, legacyLabel)

    const oldLink = await fetch(`${baseUrl}/s/${legacyToken}`, { redirect: 'manual' })
    assert.equal(oldLink.headers.get('location'), '/watch?state=invalid')
    const ownerList = await fetch(`${baseUrl}/api/shares`, {
      headers: { Cookie: ownerCookie },
    })
    const ownerListText = await ownerList.text()
    assert.equal(ownerListText.includes(newToken), false)
    assert.equal(ownerListText.includes(legacyToken), false)

    const revokeResponse = await fetch(`${baseUrl}/api/shares/${legacyId}`, {
      method: 'DELETE',
      headers: { Cookie: ownerCookie, Origin: PUBLIC_ORIGIN },
    })
    assert.equal(revokeResponse.status, 200)
    assert.equal(
      (await postOwner(baseUrl, `/api/shares/${legacyId}/link`, ownerCookie)).status,
      409,
    )
    assert.equal(
      (
        await postOwner(baseUrl, `/api/shares/${legacyId}/replace`, ownerCookie, {
          confirm: true,
        })
      ).status,
      409,
    )
  })
})

test('copy and replacement fail closed without a key while legacy digest links still work', async () => {
  const fixture = createFixture()
  fixture.env.SHARE_TOKEN_ENCRYPTION_KEY = ''
  let runtime
  try {
    runtime = await startApplication(fixture)
    const ownerCookie = await ownerLogin(runtime.baseUrl)
    const video = runtime.videoLibrary.list()[0]
    const legacyToken = crypto.randomBytes(32).toString('base64url')
    const legacyId = crypto.randomUUID()
    runtime.repository.database
      .prepare(
        `INSERT INTO shares (id, video_id, token_digest, created_at, label, label_sequence)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        legacyId,
        video.id,
        crypto.createHash('sha256').update(legacyToken).digest('hex'),
        new Date().toISOString(),
        'Link 01 · legacy',
        1,
      )

    assert.equal(
      (await postOwner(runtime.baseUrl, `/api/shares/${legacyId}/link`, ownerCookie)).status,
      503,
    )
    assert.equal(
      (
        await postOwner(runtime.baseUrl, `/api/shares/${legacyId}/replace`, ownerCookie, {
          confirm: true,
        })
      ).status,
      503,
    )
    const publicLink = await fetch(`${runtime.baseUrl}/s/${legacyToken}`, { redirect: 'manual' })
    assert.equal(publicLink.status, 303)
    assert.equal(publicLink.headers.get('location'), '/watch')
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
})

test('share link operations retain owner session and mutation-origin protections', async () => {
  await withApplication(async ({ baseUrl }) => {
    const unauthenticated = await fetch(`${baseUrl}/api/shares/${crypto.randomUUID()}/link`, {
      method: 'POST',
      headers: { Origin: PUBLIC_ORIGIN },
    })
    assert.equal(unauthenticated.status, 401)

    const ownerCookie = await ownerLogin(baseUrl)
    const badOrigin = await fetch(`${baseUrl}/api/shares/${crypto.randomUUID()}/replace`, {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: 'https://attacker.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirm: true }),
    })
    assert.equal(badOrigin.status, 403)
  })
})
