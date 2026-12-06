import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import test from 'node:test'
import {
  cookieFrom,
  createFixture,
  ownerLogin,
  PUBLIC_ORIGIN,
  removeFixture,
  startApplication,
} from '../support/application.js'

const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg'
const encoderCheck = spawnSync(ffmpegPath, ['-hide_banner', '-encoders'], { encoding: 'utf8' })
const skipReason =
  encoderCheck.error || encoderCheck.status !== 0
    ? `Real-media playback test skipped: FFmpeg is unavailable (${encoderCheck.error?.code || 'not executable'}).`
    : !/\blibx264\b/.test(encoderCheck.stdout || '') || !/\baac\b/.test(encoderCheck.stdout || '')
      ? 'Real-media playback test skipped: FFmpeg must include libx264 and AAC.'
      : false

test(
  'generated real media produces a decodable authorized first HLS segment',
  { skip: skipReason },
  async () => {
    const fixture = createFixture()
    fixture.env.FFMPEG_PATH = ffmpegPath
    let runtime
    try {
      const sourcePath = path.join(fixture.videoRoot, 'real-media-fixture.mp4')
      const generated = spawnSync(
        ffmpegPath,
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-f',
          'lavfi',
          '-i',
          'testsrc2=size=160x90:rate=24',
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:sample_rate=44100',
          '-t',
          '3',
          '-threads',
          '1',
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '64k',
          '-movflags',
          '+faststart',
          sourcePath,
        ],
        { encoding: 'utf8' },
      )
      assert.equal(generated.status, 0, generated.stderr)

      runtime = await startApplication(fixture)
      const video = runtime.videoLibrary.list().find((entry) => entry.filePath === sourcePath)
      assert.ok(video)
      const ownerCookie = await ownerLogin(runtime.baseUrl)
      const shareResponse = await fetch(`${runtime.baseUrl}/api/shares`, {
        method: 'POST',
        headers: {
          Cookie: ownerCookie,
          Origin: PUBLIC_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videoId: video.id }),
      })
      assert.equal(shareResponse.status, 201)
      const share = await shareResponse.json()
      const token = new URL(share.url).pathname.slice('/s/'.length)
      const redemption = await fetch(`${runtime.baseUrl}/s/${token}`, { redirect: 'manual' })
      assert.equal(redemption.status, 303)
      const playbackCookie = cookieFrom(redemption)

      const session = await fetch(`${runtime.baseUrl}/api/public/playback/session`, {
        headers: { Cookie: playbackCookie },
      })
      assert.equal(session.status, 200)
      const manifestResponse = await fetch(`${runtime.baseUrl}/api/public/playback/manifest.m3u8`, {
        headers: { Cookie: playbackCookie },
      })
      assert.equal(manifestResponse.status, 200)
      const manifest = await manifestResponse.text()
      const segmentPath = manifest
        .split('\n')
        .find((line) => line.startsWith('/api/public/playback/segments/'))
      assert.ok(segmentPath)

      const segmentResponse = await fetch(`${runtime.baseUrl}${segmentPath}`, {
        headers: { Cookie: playbackCookie },
      })
      assert.equal(segmentResponse.status, 200)
      const segment = Buffer.from(await segmentResponse.arrayBuffer())
      assert.ok(segment.length > 0)
      const segmentFile = path.join(fixture.root, 'first-segment.ts')
      fs.writeFileSync(segmentFile, segment)
      const decode = spawnSync(
        ffmpegPath,
        ['-hide_banner', '-loglevel', 'error', '-i', segmentFile, '-f', 'null', '-'],
        { encoding: 'utf8' },
      )
      assert.equal(decode.status, 0, decode.stderr)
    } finally {
      if (runtime) await runtime.close()
      removeFixture(fixture)
    }
  },
)
