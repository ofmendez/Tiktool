import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import test from 'node:test'
import { ownerLogin, withApplication } from '../support/application.js'

test('private HLS playback returns its first segment before packaging finishes', async () => {
  await withApplication(async (runtime) => {
    const { baseUrl, videoLibrary, videoPath } = runtime
    const video = videoLibrary.list()[0]
    fs.writeFileSync(videoPath, Buffer.from('slow packaging source'))
    const ownerCookie = await ownerLogin(baseUrl)

    const startedAt = Date.now()
    const firstManifestResponse = await fetch(
      `${baseUrl}/api/private/playback/manifest.m3u8?video=${video.id}`,
      { headers: { Cookie: ownerCookie } },
    )
    const firstManifest = await firstManifestResponse.text()

    assert.equal(firstManifestResponse.status, 200)
    assert.ok(Date.now() - startedAt < 1000, 'manifest should not wait for the full package')
    assert.match(firstManifest, /#EXT-X-PLAYLIST-TYPE:EVENT/)
    assert.doesNotMatch(firstManifest, /#EXT-X-ENDLIST/)

    const segmentUrl = firstManifest
      .split('\n')
      .find((line) => line.startsWith('/api/private/playback/segments/'))
    assert.ok(segmentUrl)
    const segmentResponse = await fetch(`${baseUrl}${segmentUrl}`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(segmentResponse.status, 200)
    assert.equal(await segmentResponse.text(), 'test transport stream')

    await new Promise((resolve) => setTimeout(resolve, 1600))
    const completedManifestResponse = await fetch(
      `${baseUrl}/api/private/playback/manifest.m3u8?video=${video.id}`,
      { headers: { Cookie: ownerCookie } },
    )
    const completedManifest = await completedManifestResponse.text()
    assert.equal(completedManifestResponse.status, 200)
    assert.match(completedManifest, /#EXT-X-ENDLIST/)
    assert.match(completedManifest, /\/api\/private\/playback\/segments\/[a-f0-9]{48}\//)
  })
})
