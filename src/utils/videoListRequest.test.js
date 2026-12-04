import assert from 'node:assert/strict'
import test from 'node:test'
import { getVideoListRequest } from './videoListRequest.js'

test('the video inventory request is reused for repeated hook effects', () => {
  const requestRef = { current: null }
  let fetchCount = 0
  const response = Promise.resolve([])
  const fetchList = () => {
    fetchCount += 1
    return response
  }

  assert.equal(getVideoListRequest(requestRef, 'local', fetchList), response)
  assert.equal(getVideoListRequest(requestRef, 'local', fetchList), response)
  assert.equal(fetchCount, 1)
})

test('changing video source starts a new inventory request', () => {
  const requestRef = { current: null }
  let fetchCount = 0
  const fetchList = () => {
    fetchCount += 1
    return Promise.resolve([])
  }

  getVideoListRequest(requestRef, 'local', fetchList)
  getVideoListRequest(requestRef, 'network', fetchList)

  assert.equal(fetchCount, 2)
})
