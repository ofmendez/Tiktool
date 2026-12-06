const SHARE_ACTIONS = {
  copy: (shareId) => ({
    url: `/api/shares/${shareId}/link`,
    init: { method: 'POST', credentials: 'same-origin', cache: 'no-store' },
    fallback: 'Unable to copy this link.',
  }),
  replace: (shareId) => ({
    url: `/api/shares/${shareId}/replace`,
    init: {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: true }),
    },
    fallback: 'Unable to replace this link.',
  }),
  revoke: (shareId) => ({
    url: `/api/shares/${shareId}`,
    init: { method: 'DELETE', credentials: 'same-origin', cache: 'no-store' },
    fallback: 'Unable to revoke this link.',
  }),
}

export async function requestShareCreation(videoId, fetcher = globalThis.fetch) {
  const response = await fetcher('/api/shares', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ videoId }),
  })

  if (!response.ok) {
    let message = 'Unable to create a share link.'
    try {
      const body = await response.json()
      if (typeof body.error === 'string') message = body.error
    } catch {
      // Use the creation-specific fallback when the response isn't JSON.
    }
    throw new Error(message)
  }

  return response.json()
}

export async function requestShareAction(shareId, action, fetcher = globalThis.fetch) {
  const createRequest = SHARE_ACTIONS[action]
  if (!createRequest) throw new Error('Unsupported share action.')
  const request = createRequest(shareId)
  const response = await fetcher(request.url, request.init)
  if (!response.ok) {
    let message = request.fallback
    try {
      const body = await response.json()
      if (typeof body.error === 'string') message = body.error
    } catch {
      // Use the action-specific fallback when the response isn't JSON.
    }
    throw new Error(message)
  }
  return response.json()
}
