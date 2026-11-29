import { spawn } from 'node:child_process'
import process from 'node:process'

const children = []
let shuttingDown = false

function start(command, args) {
  const child = spawn(command, args, { stdio: 'inherit' })
  children.push(child)
  child.on('error', (error) => {
    console.error(`Unable to start ${args.at(-1)}: ${error.message}`)
    shutdown(1)
  })
  child.on('exit', (code) => {
    if (!shuttingDown) shutdown(code ?? 1)
  })
  return child
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM')
  }
  process.exitCode = exitCode
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

start(process.execPath, ['--env-file-if-exists=.env', 'server/index.js'])
start(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1'])
