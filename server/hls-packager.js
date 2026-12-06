import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {
  directorySize,
  HLS_PLAYLIST_FILENAME,
  HLS_SEGMENT_FILENAME_PATTERN,
  HLS_SEGMENT_NAME,
} from './hls-cache-utils.js'

const FIRST_SEGMENT_POLL_MS = 50
const SIZE_CHECK_INTERVAL_MS = 1000
const PACKAGING_TIMEOUT_MS = 60 * 60 * 1000

export class HlsPackager {
  constructor({ ffmpegPath, jobBudget }) {
    this.ffmpegPath = ffmpegPath
    this.jobBudget = jobBudget
    this.children = new Set()
  }

  run(sourcePath, outputDirectory, onFirstSegmentReady) {
    const playlistPath = path.join(outputDirectory, HLS_PLAYLIST_FILENAME)
    const segmentPattern = path.join(outputDirectory, HLS_SEGMENT_FILENAME_PATTERN)
    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      '-i',
      sourcePath,
      '-map',
      '0:v:0?',
      '-map',
      '0:a:0?',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-force_key_frames',
      'expr:gte(t,n_forced*2)',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-f',
      'hls',
      '-hls_time',
      '2',
      '-hls_playlist_type',
      'event',
      '-hls_flags',
      'temp_file',
      '-hls_segment_filename',
      segmentPattern,
      playlistPath,
    ]

    return new Promise((resolve, reject) => {
      const startedAt = Date.now()
      let settled = false
      let firstSegmentReady = false
      let timedOut = false
      let overLimit = false
      const checkFirstSegment = () => {
        if (firstSegmentReady) return
        let playlist
        try {
          playlist = fs.readFileSync(playlistPath, 'utf8')
        } catch {
          return
        }

        for (const line of playlist.split(/\r?\n/)) {
          if (!HLS_SEGMENT_NAME.test(line)) continue
          try {
            const segmentStats = fs.statSync(path.join(outputDirectory, line))
            if (!segmentStats.isFile() || segmentStats.size === 0) continue
            firstSegmentReady = true
            onFirstSegmentReady({ firstSegmentMs: Math.max(0, Date.now() - startedAt) })
            return
          } catch {
            // The segment may still be moving into place; check again shortly.
          }
        }
      }
      const child = spawn(this.ffmpegPath, args, { stdio: ['ignore', 'ignore', 'ignore'] })
      this.children.add(child)

      const finish = (error) => {
        if (settled) return
        settled = true
        clearInterval(firstSegmentCheck)
        clearInterval(sizeCheck)
        clearTimeout(timeout)
        this.children.delete(child)
        if (error) reject(error)
        else resolve()
      }

      const firstSegmentCheck = setInterval(checkFirstSegment, FIRST_SEGMENT_POLL_MS)
      const sizeCheck = setInterval(() => {
        if (directorySize(outputDirectory) > this.jobBudget) {
          overLimit = true
          child.kill('SIGKILL')
        }
      }, SIZE_CHECK_INTERVAL_MS)
      const timeout = setTimeout(() => {
        timedOut = true
        child.kill('SIGKILL')
      }, PACKAGING_TIMEOUT_MS)
      sizeCheck.unref()
      timeout.unref()
      firstSegmentCheck.unref()

      child.on('error', () => finish(new Error('Unable to package this video for playback.')))
      child.on('close', (code) => {
        checkFirstSegment()
        if (overLimit) finish(new Error('Video exceeds the configured HLS cache limit.'))
        else if (timedOut) finish(new Error('Video packaging timed out.'))
        else if (code !== 0) finish(new Error('Unable to package this video for playback.'))
        else if (!firstSegmentReady) finish(new Error('FFmpeg did not produce a playable segment.'))
        else finish()
      })
    })
  }

  close() {
    for (const child of this.children) child.kill('SIGTERM')
  }
}
