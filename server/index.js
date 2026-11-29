import { createServer } from 'node:http'
import process from 'node:process'
import { createApplication } from './app.js'
import { loadConfig } from './config.js'
import { HlsCache } from './hls-cache.js'
import { ShareRepository } from './repository.js'
import { VideoLibrary } from './videos.js'

const config = loadConfig()
const repository = new ShareRepository(config.databasePath)
const videoLibrary = new VideoLibrary(config.videoRoot)
const hlsCache = new HlsCache({
  directory: config.hlsCacheDirectory,
  ffmpegPath: config.ffmpegPath,
  maxBytes: config.hlsMaxBytes,
  maxJobs: config.hlsMaxJobs,
})
const application = createApplication({ config, repository, videoLibrary, hlsCache })

const server = createServer(application)

server.listen(config.port, config.host, () => {
  console.log(`LocalStream API listening on ${config.host}:${config.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      hlsCache.close()
      repository.close()
      process.exit(0)
    })
  })
}
