import { spawn } from 'node:child_process'
import process from 'node:process'

const children = []
let stopping = false

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM')
  }
  process.exitCode = exitCode
}

function start(command, args) {
  const child = spawn(command, args, {
    env: process.env,
    stdio: 'inherit',
  })
  children.push(child)
  child.on('error', (error) => {
    console.error(`Unable to start ${args.at(-1)}: ${error.message}`)
    stop(1)
  })
  child.on('exit', (code) => {
    if (!stopping) stop(code ?? 1)
  })
  return child
}

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

start('node', ['server/index.js'])
start(process.execPath, ['server/web.js'])
start(process.execPath, ['server/share-web.js'])
